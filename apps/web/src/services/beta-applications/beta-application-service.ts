import { createHash, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { desc, eq, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  betaApplications,
  digitalWorkerOwners,
  platformUsers
} from "../../db/schema";
import { createPasswordHash } from "../auth/password";
import { isProtectedRuntimeEnvironment } from "../readiness/production-gates";

export type BetaApplicationRole = "employer" | "owner" | "operator";
export type BetaApplicationStatus = "pending_review" | "approved" | "rejected";
export type BetaApplicationAction = "approve" | "reject";

export interface CreateBetaApplicationInput {
  name?: string;
  contact?: string;
  role?: string;
  scenario?: string;
  inviteCode?: string;
  password?: string;
  confirmPassword?: string;
}

export interface BetaApplicationAuditEntry {
  id: string;
  action: "submitted" | "owner_invite_verified" | "account_created" | BetaApplicationAction;
  operatorId?: string;
  note?: string;
  createdAt: string;
}

export interface BetaApplicationRecord {
  applicationId: string;
  name: string;
  contact: string;
  role: BetaApplicationRole;
  roleLabel: string;
  scenario: string;
  status: BetaApplicationStatus;
  accountUserId?: string;
  ownerId?: string;
  inviteCodeFingerprint?: string;
  submittedAt: string;
  updatedAt: string;
  auditTrail: BetaApplicationAuditEntry[];
}

export interface RegisteredPlatformUser {
  userId: string;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  passwordHash?: string | null;
  role: string;
  status: string;
}

export interface RegisteredOwner {
  ownerId: string;
  userId: string;
  displayName: string;
  source: string;
  approvalStatus: string;
}

export interface BetaApplicationListResult {
  items: BetaApplicationRecord[];
  stats: {
    total: number;
    pendingReview: number;
    approved: number;
    rejected: number;
  };
}

let betaApplicationsStore: BetaApplicationRecord[] = [];
let registeredUsers: RegisteredPlatformUser[] = [];
let registeredOwners: RegisteredOwner[] = [];
let betaStoreLoaded = false;
let betaDb: any;

export async function resetBetaApplicationStore(): Promise<void> {
  betaApplicationsStore = [];
  registeredUsers = [];
  registeredOwners = [];
  betaStoreLoaded = true;
  await rm(getFileStorePath(), { force: true });
}

export async function reloadBetaApplicationStoreForTest(): Promise<void> {
  betaApplicationsStore = [];
  registeredUsers = [];
  registeredOwners = [];
  betaStoreLoaded = false;
  await ensureFileStoreLoaded();
}

export async function createBetaApplication(input: CreateBetaApplicationInput): Promise<BetaApplicationRecord> {
  const name = input.name?.trim() ?? "";
  const contact = input.contact?.trim() ?? "";
  const role = normalizeRole(input.role);
  const scenario = input.scenario?.trim() ?? "";
  const password = input.password ?? "";
  const confirmPassword = input.confirmPassword ?? "";

  if (role === "operator") {
    throw new Error("平台运营账号由内部创建，不开放公开注册。");
  }

  if (!name || !contact || !role || scenario.length < 6) {
    throw new Error("请补充完整申请信息。");
  }

  if (!isValidPassword(password)) {
    throw new Error("密码至少 8 位，并包含字母和数字。");
  }

  if (password !== confirmPassword) {
    throw new Error("两次输入的密码不一致。");
  }

  if (role === "owner" && !isValidOwnerInviteCode(input.inviteCode)) {
    throw new Error("请填写有效的邀请码完成数字员工拥有者注册。");
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const accountUserId = `user-${role}-${randomUUID().slice(0, 12)}`;
  const ownerId = role === "owner" ? `owner-${randomUUID().slice(0, 12)}` : undefined;
  const inviteCodeFingerprint = role === "owner" ? fingerprintInviteCode(input.inviteCode ?? "") : undefined;
  const passwordHash = createPasswordHash(password);
  const auditTrail: BetaApplicationAuditEntry[] = [
    {
      id: createAuditId(),
      action: "submitted",
      createdAt: nowIso
    }
  ];
  if (role === "owner") {
    auditTrail.push({
      id: createAuditId(),
      action: "owner_invite_verified",
      createdAt: nowIso
    });
  }
  auditTrail.push({
    id: createAuditId(),
    action: "account_created",
    createdAt: nowIso
  });

  const application: BetaApplicationRecord = {
    applicationId: `BETA-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`,
    name,
    contact,
    role,
    roleLabel: getBetaRoleLabel(role),
    scenario,
    status: "approved",
    accountUserId,
    ownerId,
    inviteCodeFingerprint,
    submittedAt: nowIso,
    updatedAt: nowIso,
    auditTrail
  };

  await persistProvisionedRegistration(application, now, passwordHash);
  return application;
}

export function validateOwnerInviteCode(inviteCode: string | undefined): boolean {
  return isValidOwnerInviteCode(inviteCode);
}

export async function listBetaApplications(): Promise<BetaApplicationListResult> {
  const items = await loadApplications();
  return {
    items,
    stats: {
      total: items.length,
      pendingReview: items.filter((item) => item.status === "pending_review").length,
      approved: items.filter((item) => item.status === "approved").length,
      rejected: items.filter((item) => item.status === "rejected").length
    }
  };
}

export async function updateBetaApplicationStatus(
  applicationId: string,
  input: { action: BetaApplicationAction; operatorId: string; note?: string }
): Promise<BetaApplicationRecord> {
  if (input.action !== "approve" && input.action !== "reject") {
    throw new Error("不支持的审核操作。");
  }

  const current = await findApplication(applicationId);
  if (!current) throw new Error("内测申请不存在。");

  const now = new Date();
  const nowIso = now.toISOString();
  const next: BetaApplicationRecord = {
    ...current,
    status: input.action === "approve" ? "approved" : "rejected",
    updatedAt: nowIso,
    auditTrail: [
      ...current.auditTrail,
      {
        id: createAuditId(),
        action: input.action,
        operatorId: input.operatorId,
        note: input.note?.trim() || undefined,
        createdAt: nowIso
      }
    ]
  };

  if (input.action === "approve" && !next.accountUserId && next.role !== "operator") {
    const accountUserId = `user-${next.role}-${randomUUID().slice(0, 12)}`;
    next.accountUserId = accountUserId;
    if (next.role === "owner") next.ownerId = `owner-${randomUUID().slice(0, 12)}`;
    next.auditTrail.push({
      id: createAuditId(),
      action: "account_created",
      operatorId: input.operatorId,
      createdAt: nowIso
    });
  }

  await persistApplicationUpdate(next, now);
  return next;
}

export async function getRegisteredPlatformUserById(userId: string): Promise<RegisteredPlatformUser | null> {
  if (!userId) return null;
  if (process.env.DATABASE_URL) {
    const rows = await getBetaDb().select({
      userId: platformUsers.userId,
      displayName: platformUsers.displayName,
      phone: platformUsers.phone,
      email: platformUsers.email,
      passwordHash: platformUsers.passwordHash,
      role: platformUsers.role,
      status: platformUsers.status
    })
      .from(platformUsers)
      .where(eq(platformUsers.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  }
  await ensureFileStoreLoaded(true);
  return registeredUsers.find((user) => user.userId === userId) ?? null;
}

export async function getRegisteredPlatformUserByLoginIdentifier(identifier: string): Promise<RegisteredPlatformUser | null> {
  const value = identifier.trim();
  if (!value) return null;
  if (process.env.DATABASE_URL) {
    const rows = await getBetaDb().select({
      userId: platformUsers.userId,
      displayName: platformUsers.displayName,
      phone: platformUsers.phone,
      email: platformUsers.email,
      passwordHash: platformUsers.passwordHash,
      role: platformUsers.role,
      status: platformUsers.status
    })
      .from(platformUsers)
      .where(or(
        eq(platformUsers.userId, value),
        eq(platformUsers.email, value),
        eq(platformUsers.phone, value)
      ))
      .limit(1);
    return rows[0] ?? null;
  }
  await ensureFileStoreLoaded(true);
  const normalized = value.toLowerCase();
  return registeredUsers.find((user) =>
    user.userId.toLowerCase() === normalized ||
    user.email?.toLowerCase() === normalized ||
    user.phone === value
  ) ?? null;
}

export async function getRegisteredOwnerByUserId(userId: string): Promise<RegisteredOwner | null> {
  if (!userId) return null;
  if (process.env.DATABASE_URL) {
    const rows = await getBetaDb().select({
      ownerId: digitalWorkerOwners.ownerId,
      userId: digitalWorkerOwners.userId,
      displayName: digitalWorkerOwners.displayName,
      source: digitalWorkerOwners.source,
      approvalStatus: digitalWorkerOwners.approvalStatus
    })
      .from(digitalWorkerOwners)
      .where(eq(digitalWorkerOwners.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  }
  await ensureFileStoreLoaded(true);
  return registeredOwners.find((owner) => owner.userId === userId) ?? null;
}

async function persistProvisionedRegistration(application: BetaApplicationRecord, now: Date, passwordHash: string): Promise<void> {
  const user = createUserRecord(application, now, passwordHash);
  const owner = application.role === "owner" && application.ownerId ? createOwnerRecord(application, now) : null;

  if (process.env.DATABASE_URL) {
    await getBetaDb().insert(platformUsers).values(user);
    if (owner) await getBetaDb().insert(digitalWorkerOwners).values(owner);
    await getBetaDb().insert(betaApplications).values(toBetaApplicationInsert(application, now));
    return;
  }

  await ensureFileStoreLoaded(true);
  registeredUsers = [user, ...registeredUsers];
  if (owner) registeredOwners = [owner, ...registeredOwners];
  betaApplicationsStore = [application, ...betaApplicationsStore];
  await saveFileStore();
}

async function persistApplicationUpdate(application: BetaApplicationRecord, now: Date): Promise<void> {
  if (process.env.DATABASE_URL) {
    if (application.accountUserId) {
      const existing = await getRegisteredPlatformUserById(application.accountUserId);
      if (!existing && application.role !== "operator") {
        await getBetaDb().insert(platformUsers).values(createUserRecord(application, now));
      }
    }
    if (application.role === "owner" && application.accountUserId && application.ownerId) {
      const existingOwner = await getRegisteredOwnerByUserId(application.accountUserId);
      if (!existingOwner) {
        await getBetaDb().insert(digitalWorkerOwners).values(createOwnerRecord(application, now));
      }
    }
    await getBetaDb().update(betaApplications)
      .set({
        status: application.status,
        accountUserId: application.accountUserId,
        ownerId: application.ownerId,
        auditTrail: application.auditTrail,
        updatedAt: now
      })
      .where(eq(betaApplications.applicationId, application.applicationId));
    return;
  }

  const index = betaApplicationsStore.findIndex((item) => item.applicationId === application.applicationId);
  if (index < 0) throw new Error("内测申请不存在。");
  betaApplicationsStore[index] = application;

  if (application.accountUserId && !registeredUsers.some((user) => user.userId === application.accountUserId)) {
    registeredUsers = [createUserRecord(application, now), ...registeredUsers];
  }
  if (application.role === "owner" && application.accountUserId && application.ownerId && !registeredOwners.some((owner) => owner.userId === application.accountUserId)) {
    registeredOwners = [createOwnerRecord(application, now), ...registeredOwners];
  }
  await saveFileStore();
}

async function loadApplications(): Promise<BetaApplicationRecord[]> {
  if (process.env.DATABASE_URL) {
    const rows = await getBetaDb().select().from(betaApplications).orderBy(desc(betaApplications.submittedAt));
    return rows.map(fromBetaApplicationRow);
  }
  await ensureFileStoreLoaded(true);
  return betaApplicationsStore.map((application) => ({ ...application, auditTrail: [...application.auditTrail] }));
}

async function findApplication(applicationId: string): Promise<BetaApplicationRecord | null> {
  if (process.env.DATABASE_URL) {
    const rows = await getBetaDb().select().from(betaApplications).where(eq(betaApplications.applicationId, applicationId)).limit(1);
    return rows[0] ? fromBetaApplicationRow(rows[0]) : null;
  }
  await ensureFileStoreLoaded(true);
  const application = betaApplicationsStore.find((item) => item.applicationId === applicationId);
  return application ? { ...application, auditTrail: [...application.auditTrail] } : null;
}

function createUserRecord(application: BetaApplicationRecord, now: Date, passwordHash = createPasswordHash("Demo@2026")) {
  const contact = splitContact(application.contact);
  return {
    userId: application.accountUserId ?? `user-${application.role}-${randomUUID().slice(0, 12)}`,
    displayName: application.name,
    phone: contact.phone,
    email: contact.email,
    passwordHash,
    role: application.role,
    status: "active",
    createdAt: now,
    updatedAt: now
  };
}

function createOwnerRecord(application: BetaApplicationRecord, now: Date) {
  return {
    ownerId: application.ownerId ?? `owner-${randomUUID().slice(0, 12)}`,
    userId: application.accountUserId ?? `user-owner-${randomUUID().slice(0, 12)}`,
    displayName: application.name,
    source: "invited",
    approvalStatus: "approved",
    createdAt: now,
    updatedAt: now
  };
}

function toBetaApplicationInsert(application: BetaApplicationRecord, now: Date) {
  return {
    applicationId: application.applicationId,
    name: application.name,
    contact: application.contact,
    role: application.role,
    roleLabel: application.roleLabel,
    scenario: application.scenario,
    status: application.status,
    accountUserId: application.accountUserId,
    ownerId: application.ownerId,
    inviteCodeFingerprint: application.inviteCodeFingerprint,
    auditTrail: application.auditTrail,
    submittedAt: new Date(application.submittedAt || now),
    updatedAt: new Date(application.updatedAt || now)
  };
}

function fromBetaApplicationRow(row: typeof betaApplications.$inferSelect): BetaApplicationRecord {
  return {
    applicationId: row.applicationId,
    name: row.name,
    contact: row.contact,
    role: row.role as BetaApplicationRole,
    roleLabel: row.roleLabel,
    scenario: row.scenario,
    status: row.status as BetaApplicationStatus,
    accountUserId: row.accountUserId ?? undefined,
    ownerId: row.ownerId ?? undefined,
    inviteCodeFingerprint: row.inviteCodeFingerprint ?? undefined,
    submittedAt: toIso(row.submittedAt),
    updatedAt: toIso(row.updatedAt),
    auditTrail: Array.isArray(row.auditTrail) ? row.auditTrail as BetaApplicationAuditEntry[] : []
  };
}

function normalizeRole(role: string | undefined): BetaApplicationRole | null {
  const value = role?.trim();
  if (value === "employer" || value === "雇主" || value === "雇主注册") return "employer";
  if (value === "owner" || value === "数字员工拥有者" || value === "Owner 入驻") return "owner";
  if (value === "operator" || value === "平台运营协作") return "operator";
  return null;
}

function getBetaRoleLabel(role: BetaApplicationRole): string {
  if (role === "employer") return "雇主";
  if (role === "owner") return "数字员工拥有者";
  return "平台运营协作";
}

function isValidOwnerInviteCode(inviteCode: string | undefined): boolean {
  const code = inviteCode?.trim();
  if (!code) return false;
  return getOwnerInviteCodes().includes(code);
}

function isValidPassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

function getOwnerInviteCodes(): string[] {
  const configured = process.env.OWNER_INVITE_CODES?.split(",").map((code) => code.trim()).filter(Boolean) ?? [];
  if (configured.length > 0) return configured;
  return isProtectedRuntimeEnvironment() ? [] : ["OWNER-DEMO-001"];
}

function fingerprintInviteCode(inviteCode: string): string {
  return createHash("sha256").update(inviteCode.trim()).digest("hex");
}

function splitContact(contact: string): { email?: string; phone?: string } {
  const value = contact.trim();
  if (value.includes("@")) return { email: value };
  return { phone: value };
}

function createAuditId(): string {
  return `audit-${Date.now()}-${randomUUID().slice(0, 8)}`;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

async function ensureFileStoreLoaded(force = false): Promise<void> {
  if (process.env.DATABASE_URL || (betaStoreLoaded && !force)) return;

  try {
    const raw = await readFile(getFileStorePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<{
      applications: BetaApplicationRecord[];
      users: RegisteredPlatformUser[];
      owners: RegisteredOwner[];
    }>;
    betaApplicationsStore = Array.isArray(parsed.applications) ? parsed.applications : [];
    registeredUsers = Array.isArray(parsed.users) ? parsed.users : [];
    registeredOwners = Array.isArray(parsed.owners) ? parsed.owners : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    betaApplicationsStore = [];
    registeredUsers = [];
    registeredOwners = [];
  }

  betaStoreLoaded = true;
}

async function saveFileStore(): Promise<void> {
  if (process.env.DATABASE_URL) return;
  const storePath = getFileStorePath();
  await mkdir(dirname(storePath), { recursive: true });
  await writeFile(storePath, JSON.stringify({
    applications: betaApplicationsStore,
    users: registeredUsers,
    owners: registeredOwners
  }, null, 2), "utf8");
}

function getFileStorePath(): string {
  return process.env.BETA_APPLICATION_STORE_PATH ?? join(tmpdir(), "ai-worker-market-beta-applications.json");
}

function getBetaDb() {
  if (!betaDb) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required for beta application database access");
    }
    const pool = mysql.createPool(process.env.DATABASE_URL);
    betaDb = drizzle(pool);
  }
  return betaDb;
}
