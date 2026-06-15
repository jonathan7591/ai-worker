import {
  datetime,
  index,
  int,
  json,
  mysqlTable,
  primaryKey,
  text,
  uniqueIndex,
  varchar
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";
import type {
  AdapterRequest,
  AgentCallbackPayload,
  AgentDispatchPayload,
  OrderLifecycleSnapshot
} from "@ai-worker-market/shared";

export const platformUsers = mysqlTable("platform_users", {
  userId: varchar("user_id", { length: 64 }).primaryKey(),
  displayName: varchar("display_name", { length: 128 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  email: varchar("email", { length: 191 }),
  passwordHash: varchar("password_hash", { length: 256 }),
  role: varchar("role", { length: 32 }).notNull(),
  status: varchar("status", { length: 32 }).notNull(),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  uniqueIndex("platform_users_phone_uq").on(table.phone),
  uniqueIndex("platform_users_email_uq").on(table.email),
  index("platform_users_role_idx").on(table.role),
  index("platform_users_status_idx").on(table.status)
]);

export const digitalWorkerOwners = mysqlTable("digital_worker_owners", {
  ownerId: varchar("owner_id", { length: 64 }).primaryKey(),
  userId: varchar("user_id", { length: 64 }).notNull(),
  displayName: varchar("display_name", { length: 128 }).notNull(),
  source: varchar("source", { length: 32 }).notNull(),
  approvalStatus: varchar("approval_status", { length: 32 }).notNull(),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  uniqueIndex("digital_worker_owners_user_id_uq").on(table.userId),
  index("digital_worker_owners_source_idx").on(table.source),
  index("digital_worker_owners_approval_status_idx").on(table.approvalStatus)
]);

export const betaApplications = mysqlTable("beta_applications", {
  applicationId: varchar("application_id", { length: 64 }).primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  contact: varchar("contact", { length: 191 }).notNull(),
  role: varchar("role", { length: 32 }).notNull(),
  roleLabel: varchar("role_label", { length: 64 }).notNull(),
  scenario: text("scenario").notNull(),
  status: varchar("status", { length: 32 }).notNull(),
  accountUserId: varchar("account_user_id", { length: 64 }),
  ownerId: varchar("owner_id", { length: 64 }),
  inviteCodeFingerprint: varchar("invite_code_fingerprint", { length: 64 }),
  auditTrail: json("audit_trail").notNull(),
  submittedAt: datetime("submitted_at", { fsp: 3 }).notNull(),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull()
}, (table) => [
  index("beta_applications_status_submitted_idx").on(table.status, table.submittedAt, table.applicationId),
  index("beta_applications_role_status_idx").on(table.role, table.status),
  index("beta_applications_contact_idx").on(table.contact),
  index("beta_applications_account_user_idx").on(table.accountUserId),
  index("beta_applications_owner_idx").on(table.ownerId)
]);

export const idempotencyKeys = mysqlTable("idempotency_keys", {
  scope: varchar("scope", { length: 64 }).notNull(),
  idempotencyKey: varchar("idempotency_key", { length: 191 }).notNull(),
  requestHash: varchar("request_hash", { length: 64 }).notNull(),
  responseBody: json("response_body").notNull(),
  statusCode: int("status_code").notNull(),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  expiresAt: datetime("expires_at", { fsp: 3 }).notNull()
}, (table) => [
  uniqueIndex("idempotency_keys_scope_key_uq").on(table.scope, table.idempotencyKey),
  index("idempotency_keys_expires_at_idx").on(table.expiresAt)
]);

export const digitalWorkers = mysqlTable("digital_workers", {
  digitalWorkerId: varchar("digital_worker_id", { length: 64 }).primaryKey(),
  ownerId: varchar("owner_id", { length: 64 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  serviceCategory: varchar("service_category", { length: 64 }).notNull(),
  listingStatus: varchar("listing_status", { length: 32 }).notNull(),
  verificationStatus: varchar("verification_status", { length: 32 }).notNull(),
  workingHours: json("working_hours").notNull(),
  capacity: json("capacity").notNull(),
  adapterConfig: json("adapter_config").notNull(),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  index("digital_workers_owner_id_idx").on(table.ownerId),
  index("digital_workers_service_category_idx").on(table.serviceCategory),
  index("digital_workers_listing_status_idx").on(table.listingStatus),
  index("digital_workers_verification_status_idx").on(table.verificationStatus)
]);

export const taskProducts = mysqlTable("task_products", {
  taskProductId: varchar("task_product_id", { length: 128 }).primaryKey(),
  title: varchar("title", { length: 128 }).notNull(),
  taskType: varchar("task_type", { length: 64 }).notNull(),
  basePriceCents: int("base_price_cents").notNull(),
  listingStatus: varchar("listing_status", { length: 32 }).notNull(),
  requirementSchema: json("requirement_schema").notNull(),
  deliverySchema: json("delivery_schema").notNull(),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  index("task_products_task_type_idx").on(table.taskType),
  index("task_products_listing_status_idx").on(table.listingStatus)
]);

export const fulfillmentOrders = mysqlTable("fulfillment_orders", {
  orderId: varchar("order_id", { length: 64 }).primaryKey(),
  orderNo: varchar("order_no", { length: 64 }).notNull(),
  employerId: varchar("employer_id", { length: 64 }).notNull(),
  ownerId: varchar("owner_id", { length: 64 }),
  digitalWorkerId: varchar("digital_worker_id", { length: 64 }),
  externalRunId: varchar("external_run_id", { length: 128 }),
  taskProductId: varchar("task_product_id", { length: 128 }).notNull(),
  amountInCents: int("amount_in_cents").notNull(),
  orderStatus: varchar("order_status", { length: 64 }).notNull(),
  paymentStatus: varchar("payment_status", { length: 64 }).notNull(),
  workOrderStatus: varchar("work_order_status", { length: 64 }).notNull(),
  qualityCheckStatus: varchar("quality_check_status", { length: 64 }).notNull(),
  refundStatus: varchar("refund_status", { length: 64 }).notNull(),
  aftersalesStatus: varchar("aftersales_status", { length: 64 }).notNull(),
  settlementStatus: varchar("settlement_status", { length: 64 }).notNull(),
  snapshot: json("snapshot").$type<OrderLifecycleSnapshot>().notNull(),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  uniqueIndex("fulfillment_orders_order_no_uq").on(table.orderNo),
  index("fulfillment_orders_created_cursor_idx").on(table.createdAt, table.orderId),
  index("fulfillment_orders_employer_cursor_idx").on(table.employerId, table.createdAt, table.orderId),
  index("fulfillment_orders_owner_cursor_idx").on(table.ownerId, table.createdAt, table.orderId),
  index("fulfillment_orders_status_cursor_idx").on(table.orderStatus, table.createdAt, table.orderId),
  index("fulfillment_orders_payment_cursor_idx").on(table.paymentStatus, table.createdAt, table.orderId),
  index("fulfillment_orders_work_status_cursor_idx").on(table.workOrderStatus, table.updatedAt, table.orderId),
  index("fulfillment_orders_work_status_created_idx").on(table.workOrderStatus, table.createdAt, table.orderId),
  index("fulfillment_orders_worker_idx").on(table.digitalWorkerId),
  index("fulfillment_orders_task_product_idx").on(table.taskProductId),
  index("fulfillment_orders_external_run_idx").on(table.externalRunId)
]);

export const dispatchExecutions = mysqlTable("dispatch_executions", {
  orderId: varchar("order_id", { length: 64 }).primaryKey(),
  workOrderId: varchar("work_order_id", { length: 64 }).notNull(),
  taskToken: varchar("task_token", { length: 191 }).notNull(),
  externalRunId: varchar("external_run_id", { length: 128 }).notNull(),
  digitalWorkerId: varchar("digital_worker_id", { length: 64 }).notNull(),
  ownerId: varchar("owner_id", { length: 64 }).notNull(),
  deadlineAt: datetime("deadline_at", { fsp: 3 }).notNull(),
  createdAt: datetime("created_at", { fsp: 3 }).notNull(),
  acceptedAt: datetime("accepted_at", { fsp: 3 }).notNull(),
  dispatchPayload: json("dispatch_payload").$type<AgentDispatchPayload>().notNull(),
  adapterRequest: json("adapter_request").$type<AdapterRequest>().notNull(),
  dispatchStatus: varchar("dispatch_status", { length: 32 }).notNull().default("pending"),
  attemptCount: int("attempt_count").notNull().default(0),
  nextAttemptAt: datetime("next_attempt_at", { fsp: 3 }),
  lastAttemptAt: datetime("last_attempt_at", { fsp: 3 }),
  lastError: text("last_error"),
  sentAt: datetime("sent_at", { fsp: 3 }),
  lockedAt: datetime("locked_at", { fsp: 3 }),
  lockedBy: varchar("locked_by", { length: 64 }),
  providerRunId: varchar("provider_run_id", { length: 128 }),
  providerResponse: json("provider_response")
}, (table) => [
  uniqueIndex("dispatch_executions_work_order_id_uq").on(table.workOrderId),
  index("dispatch_executions_outbox_idx").on(table.dispatchStatus, table.nextAttemptAt, table.createdAt, table.orderId),
  index("dispatch_executions_owner_deadline_idx").on(table.ownerId, table.deadlineAt, table.orderId),
  index("dispatch_executions_worker_created_idx").on(table.digitalWorkerId, table.createdAt, table.orderId),
  index("dispatch_executions_external_run_idx").on(table.externalRunId),
  index("dispatch_executions_task_token_idx").on(table.taskToken)
]);

export const callbackReceipts = mysqlTable("callback_receipts", {
  orderId: varchar("order_id", { length: 64 }).notNull(),
  callbackId: varchar("callback_id", { length: 128 }).notNull(),
  payload: json("payload").$type<AgentCallbackPayload>().notNull(),
  payloadHash: varchar("payload_hash", { length: 64 }),
  receivedAt: datetime("received_at", { fsp: 3 }).notNull(),
  status: varchar("status", { length: 32 }).notNull(),
  failureReason: text("failure_reason"),
  appliedAt: datetime("applied_at", { fsp: 3 })
}, (table) => [
  primaryKey({ columns: [table.orderId, table.callbackId], name: "callback_receipts_pk" }),
  index("callback_receipts_order_cursor_idx").on(table.orderId, table.receivedAt, table.callbackId),
  index("callback_receipts_status_queue_idx").on(table.status, table.receivedAt, table.orderId, table.callbackId)
]);

export const paymentRecords = mysqlTable("payment_records", {
  paymentId: varchar("payment_id", { length: 64 }).primaryKey(),
  orderId: varchar("order_id", { length: 64 }).notNull(),
  provider: varchar("provider", { length: 32 }).notNull(),
  providerTradeNo: varchar("provider_trade_no", { length: 128 }),
  amountInCents: int("amount_in_cents").notNull(),
  status: varchar("status", { length: 32 }).notNull(),
  paidAt: datetime("paid_at", { fsp: 3 }),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  uniqueIndex("payment_records_provider_trade_no_uq").on(table.providerTradeNo),
  index("payment_records_order_id_idx").on(table.orderId),
  index("payment_records_status_idx").on(table.status)
]);

export const refundCases = mysqlTable("refund_cases", {
  refundCaseId: varchar("refund_case_id", { length: 64 }).primaryKey(),
  orderId: varchar("order_id", { length: 64 }).notNull(),
  requestedByUserId: varchar("requested_by_user_id", { length: 64 }).notNull(),
  requestedAmountCents: int("requested_amount_cents").notNull(),
  approvedAmountCents: int("approved_amount_cents"),
  status: varchar("status", { length: 32 }).notNull(),
  reason: text("reason").notNull(),
  evidence: json("evidence"),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  index("refund_cases_order_id_idx").on(table.orderId),
  index("refund_cases_status_created_idx").on(table.status, table.createdAt, table.refundCaseId)
]);

export const settlementRecords = mysqlTable("settlement_records", {
  settlementId: varchar("settlement_id", { length: 64 }).primaryKey(),
  orderId: varchar("order_id", { length: 64 }).notNull(),
  ownerId: varchar("owner_id", { length: 64 }).notNull(),
  grossAmountCents: int("gross_amount_cents").notNull(),
  refundAmountCents: int("refund_amount_cents").notNull(),
  platformFeeCents: int("platform_fee_cents").notNull(),
  ownerIncomeCents: int("owner_income_cents").notNull(),
  status: varchar("status", { length: 32 }).notNull(),
  blockedReason: text("blocked_reason"),
  settledAt: datetime("settled_at", { fsp: 3 }),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime("updated_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  uniqueIndex("settlement_records_order_id_uq").on(table.orderId),
  index("settlement_records_owner_id_idx").on(table.ownerId),
  index("settlement_records_status_created_idx").on(table.status, table.createdAt, table.settlementId)
]);

export const auditLogEntries = mysqlTable("audit_log_entries", {
  auditLogId: varchar("audit_log_id", { length: 64 }).primaryKey(),
  orderId: varchar("order_id", { length: 64 }),
  actorUserId: varchar("actor_user_id", { length: 64 }),
  actorRole: varchar("actor_role", { length: 32 }).notNull(),
  action: varchar("action", { length: 64 }).notNull(),
  beforeState: json("before_state"),
  afterState: json("after_state"),
  reason: text("reason"),
  createdAt: datetime("created_at", { fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`)
}, (table) => [
  index("audit_log_entries_order_cursor_idx").on(table.orderId, table.createdAt, table.auditLogId),
  index("audit_log_entries_actor_cursor_idx").on(table.actorUserId, table.createdAt, table.auditLogId),
  index("audit_log_entries_action_cursor_idx").on(table.action, table.createdAt, table.auditLogId)
]);
