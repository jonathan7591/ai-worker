import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { eq, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  digitalWorkerOwners,
  platformUsers
} from "../../db/schema";
import { seedDigitalWorkerOwners, seedPlatformUsers } from "../../db/seed-data";
import {
  getRegisteredOwnerByUserId,
  getRegisteredPlatformUserByLoginIdentifier,
  getRegisteredPlatformUserById
} from "../beta-applications/beta-application-service";
import { isProtectedRuntimeEnvironment } from "../readiness/production-gates";
import { verifyPasswordHash } from "./password";

export type PlatformRole = "employer" | "owner" | "operator" | "admin";

export interface CurrentUser {
  userId: string;
  displayName: string;
  role: PlatformRole;
  roles: PlatformRole[];
  status: string;
  ownerId?: string;
}

export interface PlatformUserRecord {
  userId: string;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  passwordHash?: string | null;
  role: string;
  status: string;
}

export interface OwnerRecord {
  ownerId: string;
  userId: string;
  approvalStatus: string;
}

export interface UserDirectory {
  getUserById(userId: string): Promise<PlatformUserRecord | null>;
  getUserByLoginIdentifier(identifier: string): Promise<PlatformUserRecord | null>;
  getOwnerByUserId(userId: string): Promise<OwnerRecord | null>;
}

export const authCookieName = "awm_session";
const authCookieMaxAgeSeconds = 60 * 60 * 24 * 14;
let authDb: any;

export function createSessionToken(userId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({
    userId,
    issuedAt: now
  })).toString("base64url");
  const signature = signPayload(payload);
  return `${payload}.${signature}`;
}

export function parseSessionToken(token: string | undefined): { userId: string } | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || signPayload(payload) !== signature) return null;

  const expected = Buffer.from(signPayload(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { userId?: unknown };
    return typeof parsed.userId === "string" && parsed.userId ? { userId: parsed.userId } : null;
  } catch {
    return null;
  }
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: authCookieMaxAgeSeconds
  };
}

export async function getCurrentUser(request?: Request, directory: UserDirectory = getDefaultUserDirectory()): Promise<CurrentUser | null> {
  const token = request ? getTokenFromRequest(request) : await getTokenFromNextContext();
  const parsed = parseSessionToken(token);
  if (!parsed) return null;
  return getCurrentUserById(parsed.userId, directory);
}

export async function getCurrentUserById(userId: string, directory: UserDirectory = getDefaultUserDirectory()): Promise<CurrentUser | null> {
  const user = await directory.getUserById(userId);
  if (!user || user.status !== "active") return null;
  const role = normalizeRole(user.role);
  if (!role) return null;

  const owner = role === "owner" ? await directory.getOwnerByUserId(user.userId) : null;
  if (role === "owner" && owner?.approvalStatus !== "approved") return null;

  return {
    userId: user.userId,
    displayName: user.displayName,
    role,
    roles: [role],
    status: user.status,
    ownerId: owner?.ownerId
  };
}

export async function authenticateUserByCredential(
  identifier: string | undefined,
  password: string | undefined,
  directory: UserDirectory = getDefaultUserDirectory()
): Promise<CurrentUser | null> {
  const normalizedIdentifier = identifier?.trim();
  if (!normalizedIdentifier || !password) return null;

  const user = await directory.getUserByLoginIdentifier(normalizedIdentifier);
  if (!user || !verifyPasswordHash(password, user.passwordHash)) return null;
  return getCurrentUserById(user.userId, directory);
}

export function getDefaultLoginUserIds(): string[] {
  const roleOrder: Record<string, number> = {
    employer: 0,
    owner: 1,
    operator: 2,
    admin: 3
  };
  return seedPlatformUsers
    .filter((user) => user.status === "active")
    .sort((a, b) => (roleOrder[a.role] ?? 99) - (roleOrder[b.role] ?? 99))
    .map((user) => user.userId);
}

export function createSeedUserDirectory(): UserDirectory {
  return {
    async getUserById(userId) {
      const registered = await getRegisteredPlatformUserById(userId);
      if (registered) return registered;
      return seedPlatformUsers.find((user) => user.userId === userId) ?? null;
    },
    async getUserByLoginIdentifier(identifier) {
      const normalized = identifier.trim().toLowerCase();
      const registered = await getRegisteredPlatformUserByLoginIdentifier(identifier);
      if (registered) return registered;
      return seedPlatformUsers.find((user) =>
        user.userId.toLowerCase() === normalized ||
        user.email?.toLowerCase() === normalized ||
        user.phone === identifier.trim()
      ) ?? null;
    },
    async getOwnerByUserId(userId) {
      const registered = await getRegisteredOwnerByUserId(userId);
      if (registered) return registered;
      return seedDigitalWorkerOwners.find((owner) => owner.userId === userId) ?? null;
    }
  };
}

export function isPlatformRole(value: string): value is PlatformRole {
  return value === "employer" || value === "owner" || value === "operator" || value === "admin";
}

function normalizeRole(role: string): PlatformRole | null {
  return isPlatformRole(role) ? role : null;
}

function getDefaultUserDirectory(): UserDirectory {
  if (!process.env.DATABASE_URL) {
    if (isProtectedRuntimeEnvironment()) {
      throw new Error("DATABASE_URL is required for auth user directory in protected beta/production runtime.");
    }
    return createSeedUserDirectory();
  }

  return {
    async getUserById(userId) {
      const rows = await getAuthDb().select({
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
    },
    async getUserByLoginIdentifier(identifier) {
      const value = identifier.trim();
      const rows = await getAuthDb().select({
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
    },
    async getOwnerByUserId(userId) {
      const rows = await getAuthDb().select({
        ownerId: digitalWorkerOwners.ownerId,
        userId: digitalWorkerOwners.userId,
        approvalStatus: digitalWorkerOwners.approvalStatus
      })
        .from(digitalWorkerOwners)
        .where(eq(digitalWorkerOwners.userId, userId))
        .limit(1);
      return rows[0] ?? null;
    }
  };
}

function getTokenFromRequest(request: Request): string | undefined {
  const cookieHeader = request.headers.get("cookie") ?? "";
  return getTokenFromCookieHeader(cookieHeader);
}

export function getTokenFromCookieHeader(cookieHeader: string | null | undefined): string | undefined {
  return (cookieHeader ?? "").split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${authCookieName}=`))
    ?.slice(authCookieName.length + 1);
}

async function getTokenFromNextContext(): Promise<string | undefined> {
  const cookieStore = await cookies();
  const token = cookieStore.get(authCookieName)?.value;
  if (token) return token;

  const headerStore = await headers();
  const headerToken = getTokenFromCookieHeader(headerStore.get("cookie"));
  if (headerToken) return headerToken;

  if (process.env.DEMO_AUTH_MODE === "header") {
    if (isProtectedRuntimeEnvironment()) {
      throw new Error("DEMO_AUTH_MODE=header is not allowed in protected beta/production runtime.");
    }
    const demoUserId = headerStore.get("x-demo-user-id");
    return demoUserId ? createSessionToken(demoUserId) : undefined;
  }

  return undefined;
}

function signPayload(payload: string): string {
  return createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

function getSessionSecret(): string {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (secret) return secret;
  if (isProtectedRuntimeEnvironment()) {
    throw new Error("AUTH_SESSION_SECRET is required for protected beta/production runtime.");
  }
  return "dev-only-ai-worker-market-session-secret";
}

function getAuthDb() {
  if (!authDb) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required for auth database access");
    }
    const pool = mysql.createPool(process.env.DATABASE_URL);
    authDb = drizzle(pool);
  }
  return authDb;
}
