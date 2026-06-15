import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  auditLogEntries,
  callbackReceipts,
  digitalWorkers,
  dispatchExecutions,
  fulfillmentOrders,
  platformUsers,
  refundCases,
  settlementRecords,
  taskProducts
} from "../../db/schema";
import { getSharedDrizzleDb } from "../../db/mysql";
import {
  assertProductionReadiness,
  isProtectedRuntimeEnvironment,
  type ProductionReadinessEnv
} from "./production-gates";
import {
  evaluateProductionDatabaseReadiness,
  type ProductionDatabaseReadinessIssue
} from "./production-database-readiness";

export type BetaLaunchReadinessSeverity = "blocker" | "warning";

export interface BetaLaunchReadinessIssue {
  code:
    | "ENV_PRODUCTION_GATE_FAILED"
    | "ENV_NOT_PROTECTED"
    | "MIGRATION_FILE_MISSING"
    | "MIGRATION_NOT_OBSERVED"
    | "ROLE_ACCOUNT_MISSING"
    | "DATABASE_READINESS_FAILED"
    | "REHEARSAL_NORMAL_ORDER_MISSING"
    | "REHEARSAL_REVISION_ORDER_MISSING"
    | "REHEARSAL_REFUND_CASE_MISSING"
    | "REHEARSAL_AUDIT_TRAIL_MISSING";
  severity: BetaLaunchReadinessSeverity;
  message: string;
  detail?: string;
}

export interface BetaLaunchReadinessResult {
  ok: boolean;
  stage: "local" | "protected";
  checkedAt: string;
  summary: {
    blockers: number;
    warnings: number;
    listedWorkers: number;
    listedTaskProducts: number;
  };
  issues: BetaLaunchReadinessIssue[];
}

export interface BetaLaunchReadinessOptions {
  env?: ProductionReadinessEnv;
  db?: BetaLaunchReadinessDb;
  cwd?: string;
}

export interface BetaLaunchReadinessDb {
  select<TSelection extends Record<string, unknown>>(selection: TSelection): {
    from(table: unknown): {
      where?(condition: unknown): Promise<Array<Record<string, unknown>>>;
    } & Promise<Array<Record<string, unknown>>>;
  };
}

const requiredMigrationFiles = [
  "apps/web/drizzle/0003_idempotency_keys.sql",
  "apps/web/drizzle/0004_dispatch_outbox_columns.sql",
  "apps/web/drizzle/0005_callback_receipt_hash.sql"
];

type RoleAccountRow = { role: string; status: string };
type WorkerReadinessRow = {
  digitalWorkerId: string;
  listingStatus: string;
  verificationStatus: string;
  adapterConfig?: unknown;
};
type TaskProductReadinessRow = { taskProductId: string; listingStatus: string };
type OrderRehearsalRow = {
  orderStatus: string;
  paymentStatus: string;
  workOrderStatus: string;
  qualityCheckStatus: string;
  refundStatus: string;
  aftersalesStatus: string;
  settlementStatus: string;
};
type RefundCaseRow = { status: string };
type SettlementRow = { status: string };
type DispatchReadinessRow = { dispatchStatus?: string | null };
type CallbackReadinessRow = { status: string; payloadHash?: string | null };
type AuditReadinessRow = { action: string; reason?: string | null };

export async function checkBetaLaunchReadiness(
  options: BetaLaunchReadinessOptions = {}
): Promise<BetaLaunchReadinessResult> {
  const env = options.env ?? process.env;
  const db = options.db ?? getSharedDrizzleDb<BetaLaunchReadinessDb>();
  const issues: BetaLaunchReadinessIssue[] = [];
  const protectedRuntime = isProtectedRuntimeEnvironment(env);

  issues.push(...checkRuntimeEnvironment(env, protectedRuntime));
  issues.push(...checkRequiredMigrationFiles(options.cwd ?? process.cwd()));

  const [
    users,
    workers,
    products,
    orderRows,
    refundRows,
    settlementRows,
    dispatchRows,
    callbackRows,
    auditRows
  ] = await Promise.all([
    listPlatformUsers(db),
    listDigitalWorkers(db),
    listTaskProducts(db),
    listOrderStatuses(db),
    listRefundCases(db),
    listSettlements(db),
    listDispatchExecutions(db),
    listCallbackReceipts(db),
    listAuditEntries(db)
  ]);

  issues.push(...checkObservedMigrationState({ dispatchRows, callbackRows }));
  issues.push(...checkRequiredRoleAccounts(users));
  issues.push(...mapDatabaseReadinessIssues(evaluateProductionDatabaseReadiness({
    digitalWorkers: workers,
    taskProducts: products,
    env
  }).issues));
  issues.push(...checkClosedRehearsalEvidence({
    orders: orderRows,
    refunds: refundRows,
    settlements: settlementRows,
    dispatches: dispatchRows,
    callbacks: callbackRows,
    audits: auditRows
  }));

  const blockers = issues.filter((issue) => issue.severity === "blocker").length;
  const warnings = issues.filter((issue) => issue.severity === "warning").length;

  return {
    ok: blockers === 0,
    stage: protectedRuntime ? "protected" : "local",
    checkedAt: new Date().toISOString(),
    summary: {
      blockers,
      warnings,
      listedWorkers: workers.filter((worker) => worker.listingStatus === "listed").length,
      listedTaskProducts: products.filter((product) => product.listingStatus === "listed").length
    },
    issues
  };
}

function checkRuntimeEnvironment(
  env: ProductionReadinessEnv,
  protectedRuntime: boolean
): BetaLaunchReadinessIssue[] {
  if (!protectedRuntime) {
    return [{
      code: "ENV_NOT_PROTECTED",
      severity: "warning",
      message: "Current runtime is not marked as beta/preview/production.",
      detail: "Set APP_ENV=beta or deploy to a protected preview/production environment before real closed beta traffic."
    }];
  }

  try {
    assertProductionReadiness(env);
    return [];
  } catch (error) {
    return [{
      code: "ENV_PRODUCTION_GATE_FAILED",
      severity: "blocker",
      message: "Protected runtime production gate failed.",
      detail: error instanceof Error ? sanitizeDetail(error.message) : "Unknown readiness gate failure."
    }];
  }
}

function checkRequiredMigrationFiles(cwd: string): BetaLaunchReadinessIssue[] {
  return requiredMigrationFiles
    .filter((migrationPath) => !existsSync(join(cwd, migrationPath)))
    .map((migrationPath) => ({
      code: "MIGRATION_FILE_MISSING" as const,
      severity: "blocker" as const,
      message: "Required launch migration file is missing.",
      detail: migrationPath
    }));
}

function checkObservedMigrationState(input: {
  dispatchRows: Array<{ dispatchStatus?: string | null; payloadHash?: string | null }>;
  callbackRows: Array<{ dispatchStatus?: string | null; payloadHash?: string | null }>;
}): BetaLaunchReadinessIssue[] {
  const issues: BetaLaunchReadinessIssue[] = [];

  if (input.dispatchRows.some((row) => typeof row.dispatchStatus !== "string")) {
    issues.push({
      code: "MIGRATION_NOT_OBSERVED",
      severity: "blocker",
      message: "Dispatch outbox migration was not observed in runtime reads.",
      detail: "Expected dispatch_executions.dispatch_status to be readable."
    });
  }

  if (input.callbackRows.some((row) => typeof row.payloadHash === "undefined")) {
    issues.push({
      code: "MIGRATION_NOT_OBSERVED",
      severity: "blocker",
      message: "Callback receipt hash migration was not observed in runtime reads.",
      detail: "Expected callback_receipts.payload_hash to be readable."
    });
  }

  return issues;
}

function checkRequiredRoleAccounts(users: Array<{ role: string; status: string }>): BetaLaunchReadinessIssue[] {
  const activeRoles = new Set(users.filter((user) => user.status === "active").map((user) => user.role));
  const missingRoles = [
    ["employer", "Active employer account is required for R1/R2/R3 rehearsal."],
    ["owner", "Active owner account is required for delivery and owner workbench rehearsal."],
    ["operator", "Active operator account is required for QA/refund operations."]
  ].filter(([role]) => !activeRoles.has(role));

  const issues: BetaLaunchReadinessIssue[] = missingRoles.map(([, detail]) => ({
    code: "ROLE_ACCOUNT_MISSING" as const,
    severity: "blocker" as const,
    message: "Required closed beta role account is missing.",
    detail
  }));

  if (!activeRoles.has("admin")) {
    issues.push({
      code: "ROLE_ACCOUNT_MISSING",
      severity: "warning",
      message: "Dedicated admin account is not present.",
      detail: "Operator can cover first rehearsal operations, but admin is required before settlement-only actions are delegated."
    });
  }

  return issues;
}

function mapDatabaseReadinessIssues(issues: ProductionDatabaseReadinessIssue[]): BetaLaunchReadinessIssue[] {
  return issues.map((issue) => ({
    code: "DATABASE_READINESS_FAILED",
    severity: "blocker",
    message: issue.message,
    detail: [issue.code, issue.digitalWorkerId, issue.taskProductId].filter(Boolean).join(" · ")
  }));
}

function checkClosedRehearsalEvidence(input: {
  orders: Array<{
    orderStatus: string;
    paymentStatus: string;
    workOrderStatus: string;
    qualityCheckStatus: string;
    refundStatus: string;
    aftersalesStatus: string;
    settlementStatus: string;
  }>;
  refunds: Array<{ status: string }>;
  settlements: Array<{ status: string }>;
  dispatches: Array<{ dispatchStatus?: string | null }>;
  callbacks: Array<{ status: string; payloadHash?: string | null }>;
  audits: Array<{ action: string; reason?: string | null }>;
}): BetaLaunchReadinessIssue[] {
  const issues: BetaLaunchReadinessIssue[] = [];
  const hasNormalOrder = input.orders.some((order) =>
    ["completed", "closed"].includes(order.orderStatus) &&
    order.paymentStatus === "paid" &&
    ["passed", "not_required"].includes(order.qualityCheckStatus) &&
    ["settled", "pending", "settleable", "after_sale"].includes(order.settlementStatus)
  );
  const hasRevisionOrder = input.orders.some((order) =>
    order.orderStatus === "revision_requested" ||
    order.workOrderStatus === "revision_in_progress" ||
    order.aftersalesStatus === "revision_requested"
  );
  const hasRefundCase = input.refunds.some((refund) =>
    ["refunded", "partial_refunded", "rejected", "closed"].includes(refund.status)
  );
  const hasDispatchAndCallback = input.dispatches.some((dispatch) => dispatch.dispatchStatus === "sent") &&
    input.callbacks.some((callback) => callback.status === "applied" && typeof callback.payloadHash === "string" && callback.payloadHash.length > 0);
  const hasAuditTrail = input.audits.some((audit) => Boolean(audit.action)) &&
    (input.refunds.length === 0 || input.audits.some((audit) => Boolean(audit.reason)));

  if (!hasNormalOrder || !hasDispatchAndCallback) {
    issues.push({
      code: "REHEARSAL_NORMAL_ORDER_MISSING",
      severity: "blocker",
      message: "R1 normal completion rehearsal evidence is missing.",
      detail: "Need paid order, dispatch sent, applied callback with payload hash, quality pass/not-required, and settlement-ready evidence."
    });
  }

  if (!hasRevisionOrder) {
    issues.push({
      code: "REHEARSAL_REVISION_ORDER_MISSING",
      severity: "blocker",
      message: "R2 revision request rehearsal evidence is missing.",
      detail: "Need one order that entered revision/requested-changes flow without being incorrectly settled."
    });
  }

  if (!hasRefundCase) {
    issues.push({
      code: "REHEARSAL_REFUND_CASE_MISSING",
      severity: "blocker",
      message: "R3 refund/dispute rehearsal evidence is missing.",
      detail: "Need one refund case processed as full refund, partial refund, rejection, or closed dispute."
    });
  }

  if (!hasAuditTrail) {
    issues.push({
      code: "REHEARSAL_AUDIT_TRAIL_MISSING",
      severity: "blocker",
      message: "Closed rehearsal audit trail is missing.",
      detail: "Admin/operator actions and refund decisions must leave audit records with reasons."
    });
  }

  return issues;
}

async function listPlatformUsers(db: BetaLaunchReadinessDb): Promise<RoleAccountRow[]> {
  const rows = await db.select({
    role: platformUsers.role,
    status: platformUsers.status
  }).from(platformUsers);
  return rows.map((row) => ({
    role: String(row.role ?? ""),
    status: String(row.status ?? "")
  }));
}

async function listDigitalWorkers(db: BetaLaunchReadinessDb): Promise<WorkerReadinessRow[]> {
  const rows = await db.select({
    digitalWorkerId: digitalWorkers.digitalWorkerId,
    listingStatus: digitalWorkers.listingStatus,
    verificationStatus: digitalWorkers.verificationStatus,
    adapterConfig: digitalWorkers.adapterConfig
  }).from(digitalWorkers);
  return rows.map((row) => ({
    digitalWorkerId: String(row.digitalWorkerId ?? ""),
    listingStatus: String(row.listingStatus ?? ""),
    verificationStatus: String(row.verificationStatus ?? ""),
    adapterConfig: row.adapterConfig
  }));
}

async function listTaskProducts(db: BetaLaunchReadinessDb): Promise<TaskProductReadinessRow[]> {
  const rows = await db.select({
    taskProductId: taskProducts.taskProductId,
    listingStatus: taskProducts.listingStatus
  }).from(taskProducts);
  return rows.map((row) => ({
    taskProductId: String(row.taskProductId ?? ""),
    listingStatus: String(row.listingStatus ?? "")
  }));
}

async function listOrderStatuses(db: BetaLaunchReadinessDb): Promise<OrderRehearsalRow[]> {
  const rows = await db.select({
    orderStatus: fulfillmentOrders.orderStatus,
    paymentStatus: fulfillmentOrders.paymentStatus,
    workOrderStatus: fulfillmentOrders.workOrderStatus,
    qualityCheckStatus: fulfillmentOrders.qualityCheckStatus,
    refundStatus: fulfillmentOrders.refundStatus,
    aftersalesStatus: fulfillmentOrders.aftersalesStatus,
    settlementStatus: fulfillmentOrders.settlementStatus
  }).from(fulfillmentOrders);
  return rows.map((row) => ({
    orderStatus: String(row.orderStatus ?? ""),
    paymentStatus: String(row.paymentStatus ?? ""),
    workOrderStatus: String(row.workOrderStatus ?? ""),
    qualityCheckStatus: String(row.qualityCheckStatus ?? ""),
    refundStatus: String(row.refundStatus ?? ""),
    aftersalesStatus: String(row.aftersalesStatus ?? ""),
    settlementStatus: String(row.settlementStatus ?? "")
  }));
}

async function listRefundCases(db: BetaLaunchReadinessDb): Promise<RefundCaseRow[]> {
  const rows = await db.select({
    status: refundCases.status
  }).from(refundCases);
  return rows.map((row) => ({
    status: String(row.status ?? "")
  }));
}

async function listSettlements(db: BetaLaunchReadinessDb): Promise<SettlementRow[]> {
  const rows = await db.select({
    status: settlementRecords.status
  }).from(settlementRecords);
  return rows.map((row) => ({
    status: String(row.status ?? "")
  }));
}

async function listDispatchExecutions(db: BetaLaunchReadinessDb): Promise<DispatchReadinessRow[]> {
  const rows = await db.select({
    dispatchStatus: dispatchExecutions.dispatchStatus
  }).from(dispatchExecutions);
  return rows.map((row) => ({
    dispatchStatus: typeof row.dispatchStatus === "string" ? row.dispatchStatus : row.dispatchStatus == null ? null : String(row.dispatchStatus)
  }));
}

async function listCallbackReceipts(db: BetaLaunchReadinessDb): Promise<CallbackReadinessRow[]> {
  const rows = await db.select({
    status: callbackReceipts.status,
    payloadHash: callbackReceipts.payloadHash
  }).from(callbackReceipts);
  return rows.map((row) => ({
    status: String(row.status ?? ""),
    payloadHash: typeof row.payloadHash === "string" ? row.payloadHash : row.payloadHash == null ? null : String(row.payloadHash)
  }));
}

async function listAuditEntries(db: BetaLaunchReadinessDb): Promise<AuditReadinessRow[]> {
  const rows = await db.select({
    action: auditLogEntries.action,
    reason: auditLogEntries.reason
  }).from(auditLogEntries);
  return rows.map((row) => ({
    action: String(row.action ?? ""),
    reason: typeof row.reason === "string" ? row.reason : row.reason == null ? null : String(row.reason)
  }));
}

function sanitizeDetail(value: string): string {
  return value
    .replace(/mysql:\/\/[^\s'"]+/gi, "[redacted-mysql-url]")
    .replace(/DATABASE_URL=[^\s'"]+/gi, "DATABASE_URL=[redacted]")
    .replace(/password_hash/gi, "[redacted-password-field]")
    .slice(0, 240);
}
