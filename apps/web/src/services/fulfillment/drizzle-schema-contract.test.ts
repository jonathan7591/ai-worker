import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { strict as assert } from "node:assert";
import { normalizePlatformAdapterConfig } from "@ai-worker-market/shared";
import {
  seedDigitalWorkers,
  seedTaskProducts
} from "../../db/seed-data";

function includes(content: string, pattern: string): void {
  if (!content.includes(pattern)) {
    throw new Error(`Expected Drizzle schema to include: ${pattern}`);
  }
}

function excludes(content: string, pattern: string): void {
  if (content.includes(pattern)) {
    throw new Error(`Expected Drizzle schema not to include: ${pattern}`);
  }
}

async function main(): Promise<void> {
  const schema = await readFile(join(process.cwd(), "src/db/schema.ts"), "utf8");
  const config = await readFile(join(process.cwd(), "drizzle.config.ts"), "utf8");

  includes(config, "dialect: \"mysql\"");
  includes(config, "schema: \"./src/db/schema.ts\"");
  includes(config, "out: \"./drizzle\"");

  includes(schema, "mysqlTable");
  includes(schema, "fulfillment_orders");
  includes(schema, "dispatch_executions");
  includes(schema, "callback_receipts");
  includes(schema, "payment_records");
  includes(schema, "refund_cases");
  includes(schema, "settlement_records");
  includes(schema, "audit_log_entries");
  includes(schema, "idempotency_keys");
  includes(schema, "amountInCents: int(\"amount_in_cents\")");
  includes(schema, "snapshot: json(\"snapshot\").$type<OrderLifecycleSnapshot>()");
  includes(schema, "dispatchPayload: json(\"dispatch_payload\").$type<AgentDispatchPayload>()");
  includes(schema, "adapterRequest: json(\"adapter_request\").$type<AdapterRequest>()");
  includes(schema, "dispatchStatus: varchar(\"dispatch_status\"");
  includes(schema, "attemptCount: int(\"attempt_count\")");
  includes(schema, "dispatch_executions_outbox_idx");
  includes(schema, "payload: json(\"payload\").$type<AgentCallbackPayload>()");
  includes(schema, "datetime(\"created_at\", { fsp: 3 })");
  includes(schema, "CURRENT_TIMESTAMP(3)");
  includes(schema, "primaryKey({ columns: [table.orderId, table.callbackId]");
  includes(schema, "fulfillment_orders_created_cursor_idx");
  includes(schema, "fulfillment_orders_employer_cursor_idx");
  includes(schema, "fulfillment_orders_status_cursor_idx");
  includes(schema, "fulfillment_orders_work_status_created_idx");
  includes(schema, "callback_receipts_status_queue_idx");
  includes(schema, "audit_log_entries_order_cursor_idx");
  includes(schema, "idempotencyKeys");
  includes(schema, "scope: varchar(\"scope\"");
  includes(schema, "idempotencyKey: varchar(\"idempotency_key\"");
  includes(schema, "requestHash: varchar(\"request_hash\"");
  includes(schema, "responseBody: json(\"response_body\")");
  includes(schema, "statusCode: int(\"status_code\")");
  includes(schema, "expiresAt: datetime(\"expires_at\"");
  includes(schema, "idempotency_keys_scope_key_uq");

  excludes(schema, "PrismaClient");
  excludes(schema, "@prisma/client");
  excludes(schema, "schema.prisma");

  assertSeedAdapterConfigContract();
  assertImplicitTaskProductBindingContract();
}

function assertSeedAdapterConfigContract(): void {
  const targets = [
    { digitalWorkerId: "dw-seed-pending-n8n-001", provider: "webhook_n8n", testStatus: "untested" },
    { digitalWorkerId: "dw-seed-adapter-failed-001", provider: "generic_http", testStatus: "failed" },
    { digitalWorkerId: "dw-seed-listed-tested-001", provider: "generic_http", testStatus: "passed" }
  ];

  for (const target of targets) {
    const worker = seedDigitalWorkers.find((item) => item.digitalWorkerId === target.digitalWorkerId);
    assert.ok(worker, `Expected seed worker ${target.digitalWorkerId}`);
    const normalized = normalizePlatformAdapterConfig(worker.adapterConfig);
    assert.equal(normalized.ok, true, normalized.ok ? undefined : normalized.reason);
    if (!normalized.ok) continue;

    const config = normalized.value;
    assert.equal(config.provider, target.provider);
    assert.equal(config.protocolVersion, "2026-05-31");
    assert.equal(config.testStatus, target.testStatus);
    assert.ok(Object.prototype.hasOwnProperty.call(config, "callbackMode"));
    assert.ok(Number.isInteger(config.timeoutSeconds));
    assert.ok(Number.isInteger(config.retryLimit));
    assert.ok(Number.isInteger(config.basePriceCents));
    assert.ok(Object.prototype.hasOwnProperty.call(config, "testRunId"));
    assert.ok(Object.prototype.hasOwnProperty.call(config, "lastTestAt"));
    assert.ok(Object.prototype.hasOwnProperty.call(config, "lastTestError"));
  }
}

function assertImplicitTaskProductBindingContract(): void {
  const listedWorker = seedDigitalWorkers.find((item) => item.digitalWorkerId === "dw-seed-listed-tested-001");
  assert.ok(listedWorker);
  assert.equal(listedWorker.listingStatus, "listed");
  assert.equal(listedWorker.verificationStatus, "passed");
  assert.equal(listedWorker.adapterConfig.testStatus, "passed");

  const expectedTaskProductId = `product-${listedWorker.digitalWorkerId}`;
  assert.equal(listedWorker.adapterConfig.taskProductId, expectedTaskProductId);

  const taskProduct = seedTaskProducts.find((item) => item.taskProductId === expectedTaskProductId);
  assert.ok(taskProduct, `Expected task product ${expectedTaskProductId}`);
  assert.equal(taskProduct.title, listedWorker.name);
  assert.equal(taskProduct.taskType, listedWorker.serviceCategory);
  assert.equal(taskProduct.basePriceCents, listedWorker.adapterConfig.basePriceCents);
  assert.equal(taskProduct.listingStatus, "listed");
}

void main();
