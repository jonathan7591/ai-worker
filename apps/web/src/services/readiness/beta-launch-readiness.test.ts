import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  checkBetaLaunchReadiness,
  type BetaLaunchReadinessDb
} from "./beta-launch-readiness";

const readyEnv = {
  APP_ENV: "beta",
  DATABASE_URL: "mysql://user:pass@example.com:3306/market",
  FULFILLMENT_REPOSITORY: "mysql",
  AUTH_SESSION_SECRET: "beta-session-secret",
  INTERNAL_JOB_TOKEN: "beta-internal-job-token",
  PLATFORM_SIGNATURE_SECRET: "beta-platform-signature-secret",
  SECRET_INVITED_REDBOOK_KEY: "secret-value"
};

const readyRows = {
  platform_users: [
    { role: "employer", status: "active" },
    { role: "owner", status: "active" },
    { role: "operator", status: "active" },
    { role: "admin", status: "active" }
  ],
  digital_workers: [{
    digitalWorkerId: "dw-ready-001",
    listingStatus: "listed",
    verificationStatus: "passed",
    adapterConfig: {
      testStatus: "passed",
      taskProductId: "product-dw-ready-001",
      auth: { type: "api_key", secretRef: "invited-redbook-key" }
    }
  }],
  task_products: [{
    taskProductId: "product-dw-ready-001",
    listingStatus: "listed"
  }],
  fulfillment_orders: [
    {
      orderStatus: "completed",
      paymentStatus: "paid",
      workOrderStatus: "delivered",
      qualityCheckStatus: "passed",
      refundStatus: "none",
      aftersalesStatus: "not_started",
      settlementStatus: "settleable"
    },
    {
      orderStatus: "in_progress",
      paymentStatus: "paid",
      workOrderStatus: "revision_requested",
      qualityCheckStatus: "pending",
      refundStatus: "none",
      aftersalesStatus: "revision_requested",
      settlementStatus: "not_settleable"
    }
  ],
  refund_cases: [{ status: "partial_refunded" }],
  settlement_records: [{ status: "pending" }],
  dispatch_executions: [{ dispatchStatus: "sent" }],
  callback_receipts: [{ status: "applied", payloadHash: "abc123" }],
  audit_log_entries: [{ action: "approve_partial_refund", reason: "封闭演练退款口径" }]
};

async function main() {
  const cwd = createMigrationFixture();
  const ready = await checkBetaLaunchReadiness({
    env: readyEnv,
    cwd,
    db: createReadinessDb(readyRows)
  });

  assert.equal(ready.ok, true);
  assert.equal(ready.summary.blockers, 0);
  assert.equal(ready.summary.listedWorkers, 1);

  const missingRole = await checkBetaLaunchReadiness({
    env: readyEnv,
    cwd,
    db: createReadinessDb({
      ...readyRows,
      platform_users: readyRows.platform_users.filter((user) => user.role !== "owner")
    })
  });
  assert.equal(missingRole.ok, false);
  assert.equal(missingRole.issues.some((issue) => issue.code === "ROLE_ACCOUNT_MISSING" && issue.severity === "blocker"), true);

  const local = await checkBetaLaunchReadiness({
    env: {
      NODE_ENV: "development",
      SECRET_INVITED_REDBOOK_KEY: "secret-value"
    },
    cwd,
    db: createReadinessDb(readyRows)
  });
  assert.equal(local.ok, true);
  assert.equal(local.stage, "local");
  assert.equal(local.issues.some((issue) => issue.code === "ENV_NOT_PROTECTED" && issue.severity === "warning"), true);

  const missingRehearsal = await checkBetaLaunchReadiness({
    env: readyEnv,
    cwd,
    db: createReadinessDb({
      ...readyRows,
      refund_cases: [],
      audit_log_entries: []
    })
  });
  assert.equal(missingRehearsal.ok, false);
  assert.equal(missingRehearsal.issues.some((issue) => issue.code === "REHEARSAL_REFUND_CASE_MISSING"), true);
  assert.equal(missingRehearsal.issues.some((issue) => issue.code === "REHEARSAL_AUDIT_TRAIL_MISSING"), true);

  const pendingRefundOnly = await checkBetaLaunchReadiness({
    env: readyEnv,
    cwd,
    db: createReadinessDb({
      ...readyRows,
      fulfillment_orders: readyRows.fulfillment_orders.map((order) => order.refundStatus === "none"
        ? order
        : { ...order, refundStatus: "requested" }),
      refund_cases: [{ status: "requested" }],
      audit_log_entries: [{ action: "request_refund", reason: "仅有退款申请，尚未结案" }]
    })
  });
  assert.equal(pendingRefundOnly.ok, false);
  assert.equal(pendingRefundOnly.issues.some((issue) => issue.code === "REHEARSAL_REFUND_CASE_MISSING"), true);
}

function createMigrationFixture(): string {
  const root = mkdtempSync(join(tmpdir(), "beta-launch-readiness-"));
  const drizzleDir = join(root, "apps/web/drizzle");
  mkdirSync(drizzleDir, { recursive: true });
  for (const file of [
    "0003_idempotency_keys.sql",
    "0004_dispatch_outbox_columns.sql",
    "0005_callback_receipt_hash.sql"
  ]) {
    writeFileSync(join(drizzleDir, file), "-- migration fixture\n");
  }
  return root;
}

function createReadinessDb(rowsByTableName: Record<string, Array<Record<string, unknown>>>): BetaLaunchReadinessDb {
  return {
    select() {
      return {
        from(table: unknown) {
          const tableName = getTableName(table);
          const rows = rowsByTableName[tableName] ?? [];
          return Object.assign(Promise.resolve(rows), {
            where() {
              return Promise.resolve(rows);
            }
          });
        }
      };
    }
  };
}

function getTableName(table: unknown): string {
  const record = table as Record<PropertyKey, unknown>;
  const symbol = Object.getOwnPropertySymbols(record).find((item) => item.description === "drizzle:Name");
  if (!symbol) throw new Error("Missing drizzle table name.");
  return String(record[symbol]);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
