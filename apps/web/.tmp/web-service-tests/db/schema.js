"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditLogEntries = exports.settlementRecords = exports.refundCases = exports.paymentRecords = exports.callbackReceipts = exports.dispatchExecutions = exports.fulfillmentOrders = exports.taskProducts = exports.digitalWorkers = exports.digitalWorkerOwners = exports.platformUsers = void 0;
const mysql_core_1 = require("drizzle-orm/mysql-core");
const drizzle_orm_1 = require("drizzle-orm");
exports.platformUsers = (0, mysql_core_1.mysqlTable)("platform_users", {
    userId: (0, mysql_core_1.varchar)("user_id", { length: 64 }).primaryKey(),
    displayName: (0, mysql_core_1.varchar)("display_name", { length: 128 }).notNull(),
    phone: (0, mysql_core_1.varchar)("phone", { length: 32 }),
    email: (0, mysql_core_1.varchar)("email", { length: 191 }),
    role: (0, mysql_core_1.varchar)("role", { length: 32 }).notNull(),
    status: (0, mysql_core_1.varchar)("status", { length: 32 }).notNull(),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`),
    updatedAt: (0, mysql_core_1.datetime)("updated_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.uniqueIndex)("platform_users_phone_uq").on(table.phone),
    (0, mysql_core_1.uniqueIndex)("platform_users_email_uq").on(table.email),
    (0, mysql_core_1.index)("platform_users_role_idx").on(table.role),
    (0, mysql_core_1.index)("platform_users_status_idx").on(table.status)
]);
exports.digitalWorkerOwners = (0, mysql_core_1.mysqlTable)("digital_worker_owners", {
    ownerId: (0, mysql_core_1.varchar)("owner_id", { length: 64 }).primaryKey(),
    userId: (0, mysql_core_1.varchar)("user_id", { length: 64 }).notNull(),
    displayName: (0, mysql_core_1.varchar)("display_name", { length: 128 }).notNull(),
    source: (0, mysql_core_1.varchar)("source", { length: 32 }).notNull(),
    approvalStatus: (0, mysql_core_1.varchar)("approval_status", { length: 32 }).notNull(),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`),
    updatedAt: (0, mysql_core_1.datetime)("updated_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.uniqueIndex)("digital_worker_owners_user_id_uq").on(table.userId),
    (0, mysql_core_1.index)("digital_worker_owners_source_idx").on(table.source),
    (0, mysql_core_1.index)("digital_worker_owners_approval_status_idx").on(table.approvalStatus)
]);
exports.digitalWorkers = (0, mysql_core_1.mysqlTable)("digital_workers", {
    digitalWorkerId: (0, mysql_core_1.varchar)("digital_worker_id", { length: 64 }).primaryKey(),
    ownerId: (0, mysql_core_1.varchar)("owner_id", { length: 64 }).notNull(),
    name: (0, mysql_core_1.varchar)("name", { length: 128 }).notNull(),
    serviceCategory: (0, mysql_core_1.varchar)("service_category", { length: 64 }).notNull(),
    listingStatus: (0, mysql_core_1.varchar)("listing_status", { length: 32 }).notNull(),
    verificationStatus: (0, mysql_core_1.varchar)("verification_status", { length: 32 }).notNull(),
    workingHours: (0, mysql_core_1.json)("working_hours").notNull(),
    capacity: (0, mysql_core_1.json)("capacity").notNull(),
    adapterConfig: (0, mysql_core_1.json)("adapter_config").notNull(),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`),
    updatedAt: (0, mysql_core_1.datetime)("updated_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.index)("digital_workers_owner_id_idx").on(table.ownerId),
    (0, mysql_core_1.index)("digital_workers_service_category_idx").on(table.serviceCategory),
    (0, mysql_core_1.index)("digital_workers_listing_status_idx").on(table.listingStatus),
    (0, mysql_core_1.index)("digital_workers_verification_status_idx").on(table.verificationStatus)
]);
exports.taskProducts = (0, mysql_core_1.mysqlTable)("task_products", {
    taskProductId: (0, mysql_core_1.varchar)("task_product_id", { length: 128 }).primaryKey(),
    title: (0, mysql_core_1.varchar)("title", { length: 128 }).notNull(),
    taskType: (0, mysql_core_1.varchar)("task_type", { length: 64 }).notNull(),
    basePriceCents: (0, mysql_core_1.int)("base_price_cents").notNull(),
    listingStatus: (0, mysql_core_1.varchar)("listing_status", { length: 32 }).notNull(),
    requirementSchema: (0, mysql_core_1.json)("requirement_schema").notNull(),
    deliverySchema: (0, mysql_core_1.json)("delivery_schema").notNull(),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`),
    updatedAt: (0, mysql_core_1.datetime)("updated_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.index)("task_products_task_type_idx").on(table.taskType),
    (0, mysql_core_1.index)("task_products_listing_status_idx").on(table.listingStatus)
]);
exports.fulfillmentOrders = (0, mysql_core_1.mysqlTable)("fulfillment_orders", {
    orderId: (0, mysql_core_1.varchar)("order_id", { length: 64 }).primaryKey(),
    orderNo: (0, mysql_core_1.varchar)("order_no", { length: 64 }).notNull(),
    employerId: (0, mysql_core_1.varchar)("employer_id", { length: 64 }).notNull(),
    ownerId: (0, mysql_core_1.varchar)("owner_id", { length: 64 }),
    digitalWorkerId: (0, mysql_core_1.varchar)("digital_worker_id", { length: 64 }),
    externalRunId: (0, mysql_core_1.varchar)("external_run_id", { length: 128 }),
    taskProductId: (0, mysql_core_1.varchar)("task_product_id", { length: 128 }).notNull(),
    amountInCents: (0, mysql_core_1.int)("amount_in_cents").notNull(),
    orderStatus: (0, mysql_core_1.varchar)("order_status", { length: 64 }).notNull(),
    paymentStatus: (0, mysql_core_1.varchar)("payment_status", { length: 64 }).notNull(),
    workOrderStatus: (0, mysql_core_1.varchar)("work_order_status", { length: 64 }).notNull(),
    qualityCheckStatus: (0, mysql_core_1.varchar)("quality_check_status", { length: 64 }).notNull(),
    refundStatus: (0, mysql_core_1.varchar)("refund_status", { length: 64 }).notNull(),
    aftersalesStatus: (0, mysql_core_1.varchar)("aftersales_status", { length: 64 }).notNull(),
    settlementStatus: (0, mysql_core_1.varchar)("settlement_status", { length: 64 }).notNull(),
    snapshot: (0, mysql_core_1.json)("snapshot").$type().notNull(),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`),
    updatedAt: (0, mysql_core_1.datetime)("updated_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.uniqueIndex)("fulfillment_orders_order_no_uq").on(table.orderNo),
    (0, mysql_core_1.index)("fulfillment_orders_employer_cursor_idx").on(table.employerId, table.createdAt, table.orderId),
    (0, mysql_core_1.index)("fulfillment_orders_owner_cursor_idx").on(table.ownerId, table.createdAt, table.orderId),
    (0, mysql_core_1.index)("fulfillment_orders_status_cursor_idx").on(table.orderStatus, table.createdAt, table.orderId),
    (0, mysql_core_1.index)("fulfillment_orders_payment_cursor_idx").on(table.paymentStatus, table.createdAt, table.orderId),
    (0, mysql_core_1.index)("fulfillment_orders_work_status_cursor_idx").on(table.workOrderStatus, table.updatedAt, table.orderId),
    (0, mysql_core_1.index)("fulfillment_orders_worker_idx").on(table.digitalWorkerId),
    (0, mysql_core_1.index)("fulfillment_orders_task_product_idx").on(table.taskProductId),
    (0, mysql_core_1.index)("fulfillment_orders_external_run_idx").on(table.externalRunId)
]);
exports.dispatchExecutions = (0, mysql_core_1.mysqlTable)("dispatch_executions", {
    orderId: (0, mysql_core_1.varchar)("order_id", { length: 64 }).primaryKey(),
    workOrderId: (0, mysql_core_1.varchar)("work_order_id", { length: 64 }).notNull(),
    taskToken: (0, mysql_core_1.varchar)("task_token", { length: 191 }).notNull(),
    externalRunId: (0, mysql_core_1.varchar)("external_run_id", { length: 128 }).notNull(),
    digitalWorkerId: (0, mysql_core_1.varchar)("digital_worker_id", { length: 64 }).notNull(),
    ownerId: (0, mysql_core_1.varchar)("owner_id", { length: 64 }).notNull(),
    deadlineAt: (0, mysql_core_1.datetime)("deadline_at", { fsp: 3 }).notNull(),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull(),
    acceptedAt: (0, mysql_core_1.datetime)("accepted_at", { fsp: 3 }).notNull(),
    dispatchPayload: (0, mysql_core_1.json)("dispatch_payload").$type().notNull(),
    adapterRequest: (0, mysql_core_1.json)("adapter_request").$type().notNull()
}, (table) => [
    (0, mysql_core_1.uniqueIndex)("dispatch_executions_work_order_id_uq").on(table.workOrderId),
    (0, mysql_core_1.index)("dispatch_executions_owner_deadline_idx").on(table.ownerId, table.deadlineAt, table.orderId),
    (0, mysql_core_1.index)("dispatch_executions_worker_created_idx").on(table.digitalWorkerId, table.createdAt, table.orderId),
    (0, mysql_core_1.index)("dispatch_executions_external_run_idx").on(table.externalRunId),
    (0, mysql_core_1.index)("dispatch_executions_task_token_idx").on(table.taskToken)
]);
exports.callbackReceipts = (0, mysql_core_1.mysqlTable)("callback_receipts", {
    orderId: (0, mysql_core_1.varchar)("order_id", { length: 64 }).notNull(),
    callbackId: (0, mysql_core_1.varchar)("callback_id", { length: 128 }).notNull(),
    payload: (0, mysql_core_1.json)("payload").$type().notNull(),
    receivedAt: (0, mysql_core_1.datetime)("received_at", { fsp: 3 }).notNull(),
    status: (0, mysql_core_1.varchar)("status", { length: 32 }).notNull(),
    failureReason: (0, mysql_core_1.text)("failure_reason"),
    appliedAt: (0, mysql_core_1.datetime)("applied_at", { fsp: 3 })
}, (table) => [
    (0, mysql_core_1.primaryKey)({ columns: [table.orderId, table.callbackId], name: "callback_receipts_pk" }),
    (0, mysql_core_1.index)("callback_receipts_order_cursor_idx").on(table.orderId, table.receivedAt, table.callbackId),
    (0, mysql_core_1.index)("callback_receipts_status_queue_idx").on(table.status, table.receivedAt, table.orderId, table.callbackId)
]);
exports.paymentRecords = (0, mysql_core_1.mysqlTable)("payment_records", {
    paymentId: (0, mysql_core_1.varchar)("payment_id", { length: 64 }).primaryKey(),
    orderId: (0, mysql_core_1.varchar)("order_id", { length: 64 }).notNull(),
    provider: (0, mysql_core_1.varchar)("provider", { length: 32 }).notNull(),
    providerTradeNo: (0, mysql_core_1.varchar)("provider_trade_no", { length: 128 }),
    amountInCents: (0, mysql_core_1.int)("amount_in_cents").notNull(),
    status: (0, mysql_core_1.varchar)("status", { length: 32 }).notNull(),
    paidAt: (0, mysql_core_1.datetime)("paid_at", { fsp: 3 }),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`),
    updatedAt: (0, mysql_core_1.datetime)("updated_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.uniqueIndex)("payment_records_provider_trade_no_uq").on(table.providerTradeNo),
    (0, mysql_core_1.index)("payment_records_order_id_idx").on(table.orderId),
    (0, mysql_core_1.index)("payment_records_status_idx").on(table.status)
]);
exports.refundCases = (0, mysql_core_1.mysqlTable)("refund_cases", {
    refundCaseId: (0, mysql_core_1.varchar)("refund_case_id", { length: 64 }).primaryKey(),
    orderId: (0, mysql_core_1.varchar)("order_id", { length: 64 }).notNull(),
    requestedByUserId: (0, mysql_core_1.varchar)("requested_by_user_id", { length: 64 }).notNull(),
    requestedAmountCents: (0, mysql_core_1.int)("requested_amount_cents").notNull(),
    approvedAmountCents: (0, mysql_core_1.int)("approved_amount_cents"),
    status: (0, mysql_core_1.varchar)("status", { length: 32 }).notNull(),
    reason: (0, mysql_core_1.text)("reason").notNull(),
    evidence: (0, mysql_core_1.json)("evidence"),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`),
    updatedAt: (0, mysql_core_1.datetime)("updated_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.index)("refund_cases_order_id_idx").on(table.orderId),
    (0, mysql_core_1.index)("refund_cases_status_created_idx").on(table.status, table.createdAt, table.refundCaseId)
]);
exports.settlementRecords = (0, mysql_core_1.mysqlTable)("settlement_records", {
    settlementId: (0, mysql_core_1.varchar)("settlement_id", { length: 64 }).primaryKey(),
    orderId: (0, mysql_core_1.varchar)("order_id", { length: 64 }).notNull(),
    ownerId: (0, mysql_core_1.varchar)("owner_id", { length: 64 }).notNull(),
    grossAmountCents: (0, mysql_core_1.int)("gross_amount_cents").notNull(),
    refundAmountCents: (0, mysql_core_1.int)("refund_amount_cents").notNull(),
    platformFeeCents: (0, mysql_core_1.int)("platform_fee_cents").notNull(),
    ownerIncomeCents: (0, mysql_core_1.int)("owner_income_cents").notNull(),
    status: (0, mysql_core_1.varchar)("status", { length: 32 }).notNull(),
    blockedReason: (0, mysql_core_1.text)("blocked_reason"),
    settledAt: (0, mysql_core_1.datetime)("settled_at", { fsp: 3 }),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`),
    updatedAt: (0, mysql_core_1.datetime)("updated_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.uniqueIndex)("settlement_records_order_id_uq").on(table.orderId),
    (0, mysql_core_1.index)("settlement_records_owner_id_idx").on(table.ownerId),
    (0, mysql_core_1.index)("settlement_records_status_created_idx").on(table.status, table.createdAt, table.settlementId)
]);
exports.auditLogEntries = (0, mysql_core_1.mysqlTable)("audit_log_entries", {
    auditLogId: (0, mysql_core_1.varchar)("audit_log_id", { length: 64 }).primaryKey(),
    orderId: (0, mysql_core_1.varchar)("order_id", { length: 64 }),
    actorUserId: (0, mysql_core_1.varchar)("actor_user_id", { length: 64 }),
    actorRole: (0, mysql_core_1.varchar)("actor_role", { length: 32 }).notNull(),
    action: (0, mysql_core_1.varchar)("action", { length: 64 }).notNull(),
    beforeState: (0, mysql_core_1.json)("before_state"),
    afterState: (0, mysql_core_1.json)("after_state"),
    reason: (0, mysql_core_1.text)("reason"),
    createdAt: (0, mysql_core_1.datetime)("created_at", { fsp: 3 }).notNull().default((0, drizzle_orm_1.sql) `CURRENT_TIMESTAMP(3)`)
}, (table) => [
    (0, mysql_core_1.index)("audit_log_entries_order_cursor_idx").on(table.orderId, table.createdAt, table.auditLogId),
    (0, mysql_core_1.index)("audit_log_entries_actor_cursor_idx").on(table.actorUserId, table.createdAt, table.auditLogId),
    (0, mysql_core_1.index)("audit_log_entries_action_cursor_idx").on(table.action, table.createdAt, table.auditLogId)
]);
