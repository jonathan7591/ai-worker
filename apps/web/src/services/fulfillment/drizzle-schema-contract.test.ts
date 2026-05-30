import { readFile } from "node:fs/promises";
import { join } from "node:path";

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

  excludes(schema, "PrismaClient");
  excludes(schema, "@prisma/client");
  excludes(schema, "schema.prisma");
}

void main();
