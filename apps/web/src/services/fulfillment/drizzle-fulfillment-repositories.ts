import { and, desc, eq, inArray, isNull, lte, or } from "drizzle-orm";
import type {
  AdapterRequest,
  AgentCallbackPayload,
  AgentDispatchPayload,
  AuditLogEntry,
  RefundCaseRecord,
  OrderLifecycleSnapshot
} from "@ai-worker-market/shared";
import { calculateSettlementAmount } from "@ai-worker-market/shared";
import {
  auditLogEntries,
  callbackReceipts,
  dispatchExecutions,
  fulfillmentOrders,
  paymentRecords,
  refundCases,
  settlementRecords
} from "../../db/schema";
import { getSharedDrizzleDb } from "../../db/mysql";
import type {
  CallbackReceiptRecord,
  DispatchExecutionRecord,
  FulfillmentRepositories,
  OrderSaveOptions,
  PaymentRecord
} from "./fulfillment-repositories";
import { OrderConflictError } from "./fulfillment-repositories";

export interface CreateDrizzleFulfillmentRepositoriesOptions {
  db?: DrizzleFulfillmentDb;
}

export interface DrizzleFulfillmentDb {
  insert(table: unknown): {
    values(values: Record<string, unknown>): Promise<unknown>;
  };
  select<TSelection extends Record<string, unknown>>(selection: TSelection): {
    from(table: unknown): {
      where(condition: unknown): any;
    };
  };
  update(table: unknown): {
    set(values: Record<string, unknown>): {
      where(condition: unknown): Promise<unknown>;
    };
  };
  delete(table: unknown): {
    where?(condition: unknown): Promise<unknown>;
  } & Promise<unknown>;
  transaction<T>(callback: (tx: DrizzleFulfillmentDb) => Promise<T>): Promise<T>;
}

let drizzleDb: DrizzleFulfillmentDb | undefined;
const CALLBACK_RECEIPT_LIST_LIMIT = 50;

export function createDrizzleFulfillmentRepositories(
  options: CreateDrizzleFulfillmentRepositoriesOptions = {}
): FulfillmentRepositories {
  const db = options.db ?? getDrizzleDb();

  return {
    orders: {
      async create(snapshot) {
        await db.insert(fulfillmentOrders).values(mapOrderSnapshotToRow(snapshot));
      },
      async getById(orderId) {
        const rows = await db.select({ snapshot: fulfillmentOrders.snapshot })
          .from(fulfillmentOrders)
          .where(eq(fulfillmentOrders.orderId, orderId));

        return rows[0]?.snapshot ? clone(rows[0].snapshot) as OrderLifecycleSnapshot : null;
      },
      async getByOrderNo(orderNo) {
        const rows = await db.select({ snapshot: fulfillmentOrders.snapshot })
          .from(fulfillmentOrders)
          .where(eq(fulfillmentOrders.orderNo, orderNo));

        return rows[0]?.snapshot ? clone(rows[0].snapshot) as OrderLifecycleSnapshot : null;
      },
      async listByEmployerId(employerId, limit = 20) {
        const rows = await db.select({ snapshot: fulfillmentOrders.snapshot })
          .from(fulfillmentOrders)
          .where(eq(fulfillmentOrders.employerId, employerId))
          .orderBy(desc(fulfillmentOrders.createdAt), desc(fulfillmentOrders.orderId))
          .limit(limit);

        return rows
          .map((row: { snapshot?: OrderLifecycleSnapshot }) => row.snapshot ? clone(row.snapshot) as OrderLifecycleSnapshot : null)
          .filter((snapshot: OrderLifecycleSnapshot | null): snapshot is OrderLifecycleSnapshot => Boolean(snapshot));
      },
      async save(snapshot, options) {
        await db.transaction(async (tx) => {
          if (options?.previousSnapshot) {
            const currentRows = await tx.select({ snapshot: fulfillmentOrders.snapshot })
              .from(fulfillmentOrders)
              .where(eq(fulfillmentOrders.orderId, snapshot.orderId))
              .limit(1);
            const current = currentRows[0]?.snapshot as OrderLifecycleSnapshot | undefined;
            if (current && hasOrderChangedSince(current, options.previousSnapshot)) {
              throw new OrderConflictError();
            }
          }

          await tx.update(fulfillmentOrders)
            .set({ ...mapOrderSnapshotToRow(snapshot), updatedAt: new Date() })
            .where(eq(fulfillmentOrders.orderId, snapshot.orderId));

          await syncStructuredOrderChildren(tx, snapshot, options);
        });
      },
      async clear() {
        assertCanClearDrizzleStore();
        await db.delete(fulfillmentOrders);
      }
    },
    dispatches: {
      async create(record) {
        await db.insert(dispatchExecutions).values(mapDispatchToRow(record));
      },
      async getByOrderId(orderId) {
        const rows = await db.select({
          orderId: dispatchExecutions.orderId,
          workOrderId: dispatchExecutions.workOrderId,
          taskToken: dispatchExecutions.taskToken,
          externalRunId: dispatchExecutions.externalRunId,
          dispatchPayload: dispatchExecutions.dispatchPayload,
          adapterRequest: dispatchExecutions.adapterRequest,
          digitalWorkerId: dispatchExecutions.digitalWorkerId,
          ownerId: dispatchExecutions.ownerId,
          deadlineAt: dispatchExecutions.deadlineAt,
          createdAt: dispatchExecutions.createdAt,
          acceptedAt: dispatchExecutions.acceptedAt,
          dispatchStatus: dispatchExecutions.dispatchStatus,
          attemptCount: dispatchExecutions.attemptCount,
          nextAttemptAt: dispatchExecutions.nextAttemptAt,
          lastAttemptAt: dispatchExecutions.lastAttemptAt,
          lastError: dispatchExecutions.lastError,
          sentAt: dispatchExecutions.sentAt,
          lockedAt: dispatchExecutions.lockedAt,
          lockedBy: dispatchExecutions.lockedBy,
          providerRunId: dispatchExecutions.providerRunId,
          providerResponse: dispatchExecutions.providerResponse
        }).from(dispatchExecutions)
          .where(eq(dispatchExecutions.orderId, orderId));

        return rows[0] ? mapDispatchFromRow(rows[0]) : null;
      },
      async claimPending(limit, nowIso, workerId) {
        const rows = await db.select({
          orderId: dispatchExecutions.orderId,
          workOrderId: dispatchExecutions.workOrderId,
          taskToken: dispatchExecutions.taskToken,
          externalRunId: dispatchExecutions.externalRunId,
          dispatchPayload: dispatchExecutions.dispatchPayload,
          adapterRequest: dispatchExecutions.adapterRequest,
          digitalWorkerId: dispatchExecutions.digitalWorkerId,
          ownerId: dispatchExecutions.ownerId,
          deadlineAt: dispatchExecutions.deadlineAt,
          createdAt: dispatchExecutions.createdAt,
          acceptedAt: dispatchExecutions.acceptedAt,
          dispatchStatus: dispatchExecutions.dispatchStatus,
          attemptCount: dispatchExecutions.attemptCount,
          nextAttemptAt: dispatchExecutions.nextAttemptAt,
          lastAttemptAt: dispatchExecutions.lastAttemptAt,
          lastError: dispatchExecutions.lastError,
          sentAt: dispatchExecutions.sentAt,
          lockedAt: dispatchExecutions.lockedAt,
          lockedBy: dispatchExecutions.lockedBy,
          providerRunId: dispatchExecutions.providerRunId,
          providerResponse: dispatchExecutions.providerResponse
        }).from(dispatchExecutions)
          .where(and(
            inArray(dispatchExecutions.dispatchStatus, ["pending", "failed"]),
            or(
              lte(dispatchExecutions.nextAttemptAt, new Date(nowIso)),
              isNull(dispatchExecutions.nextAttemptAt)
            )
          ))
          .orderBy(desc(dispatchExecutions.createdAt))
          .limit(limit);

        for (const row of rows) {
          await db.update(dispatchExecutions)
            .set({
              dispatchStatus: "sending",
              lockedAt: new Date(nowIso),
              lockedBy: workerId
            })
            .where(eq(dispatchExecutions.orderId, row.orderId));
        }

        return rows.map((row: Record<string, unknown>) => mapDispatchFromRow({
          ...row,
          dispatchStatus: "sending",
          lockedAt: new Date(nowIso),
          lockedBy: workerId
        }));
      },
      async markSent(orderId, input) {
        await db.update(dispatchExecutions)
          .set({
            dispatchStatus: "sent",
            sentAt: new Date(input.sentAt),
            lastAttemptAt: new Date(input.sentAt),
            lastError: null,
            lockedAt: null,
            lockedBy: null,
            providerRunId: input.providerRunId ?? null,
            externalRunId: input.providerRunId ?? undefined,
            providerResponse: input.providerResponse ? clone(input.providerResponse) : null
          })
          .where(eq(dispatchExecutions.orderId, orderId));
      },
      async markFailed(orderId, input) {
        const record = await this.getByOrderId(orderId);
        await db.update(dispatchExecutions)
          .set({
            dispatchStatus: input.dead ? "dead" : "failed",
            attemptCount: (record?.attemptCount ?? 0) + 1,
            nextAttemptAt: input.nextAttemptAt ? new Date(input.nextAttemptAt) : null,
            lastAttemptAt: new Date(input.failedAt),
            lastError: input.lastError,
            lockedAt: null,
            lockedBy: null
          })
          .where(eq(dispatchExecutions.orderId, orderId));
      },
      async clear() {
        assertCanClearDrizzleStore();
        await db.delete(dispatchExecutions);
      }
    },
    callbacks: {
      async hasProcessed(orderId, callbackId) {
        const rows = await db.select({ callbackId: callbackReceipts.callbackId })
          .from(callbackReceipts)
          .where(and(
            eq(callbackReceipts.orderId, orderId),
            eq(callbackReceipts.callbackId, callbackId)
          ));
        return rows.length > 0;
      },
      async getReceipt(orderId, callbackId) {
        const rows = await db.select({
          orderId: callbackReceipts.orderId,
          callbackId: callbackReceipts.callbackId,
          payload: callbackReceipts.payload,
          payloadHash: callbackReceipts.payloadHash,
          receivedAt: callbackReceipts.receivedAt,
          status: callbackReceipts.status,
          failureReason: callbackReceipts.failureReason,
          appliedAt: callbackReceipts.appliedAt
        })
          .from(callbackReceipts)
          .where(and(
            eq(callbackReceipts.orderId, orderId),
            eq(callbackReceipts.callbackId, callbackId)
          ))
          .limit(1);
        return rows[0] ? mapCallbackFromRow(rows[0]) : null;
      },
      async recordReceived(record) {
        try {
          await db.insert(callbackReceipts).values(mapCallbackToRow(record));
          return true;
        } catch (error) {
          if (isDuplicateKeyError(error)) return false;
          throw error;
        }
      },
      async markApplied(orderId, callbackId, appliedAt) {
        await db.update(callbackReceipts)
          .set({
            status: "applied",
            appliedAt: new Date(appliedAt),
            failureReason: null
          })
          .where(and(
            eq(callbackReceipts.orderId, orderId),
            eq(callbackReceipts.callbackId, callbackId)
          ));
      },
      async markRejected(orderId, callbackId, reason) {
        await db.update(callbackReceipts)
          .set({
            status: "rejected",
            failureReason: reason
          })
          .where(and(
            eq(callbackReceipts.orderId, orderId),
            eq(callbackReceipts.callbackId, callbackId)
          ));
      },
      async listByOrderId(orderId) {
        const rows = await db.select({
          orderId: callbackReceipts.orderId,
          callbackId: callbackReceipts.callbackId,
          payload: callbackReceipts.payload,
          payloadHash: callbackReceipts.payloadHash,
          receivedAt: callbackReceipts.receivedAt,
          status: callbackReceipts.status,
          failureReason: callbackReceipts.failureReason,
          appliedAt: callbackReceipts.appliedAt
        }).from(callbackReceipts)
          .where(eq(callbackReceipts.orderId, orderId))
          .orderBy(desc(callbackReceipts.receivedAt), desc(callbackReceipts.callbackId))
          .limit(CALLBACK_RECEIPT_LIST_LIMIT);

        return rows.map(mapCallbackFromRow);
      },
      async clear() {
        assertCanClearDrizzleStore();
        await db.delete(callbackReceipts);
      }
    },
    payments: {
      async create(record) {
        await db.insert(paymentRecords).values(mapPaymentToRow(record));
      },
      async getByPaymentId(paymentId) {
        const rows = await db.select({
          paymentId: paymentRecords.paymentId,
          orderId: paymentRecords.orderId,
          provider: paymentRecords.provider,
          providerTradeNo: paymentRecords.providerTradeNo,
          amountInCents: paymentRecords.amountInCents,
          status: paymentRecords.status,
          paidAt: paymentRecords.paidAt,
          createdAt: paymentRecords.createdAt,
          updatedAt: paymentRecords.updatedAt
        }).from(paymentRecords)
          .where(eq(paymentRecords.paymentId, paymentId));

        return rows[0] ? mapPaymentFromRow(rows[0]) : null;
      },
      async getByOrderId(orderId) {
        const rows = await db.select({
          paymentId: paymentRecords.paymentId,
          orderId: paymentRecords.orderId,
          provider: paymentRecords.provider,
          providerTradeNo: paymentRecords.providerTradeNo,
          amountInCents: paymentRecords.amountInCents,
          status: paymentRecords.status,
          paidAt: paymentRecords.paidAt,
          createdAt: paymentRecords.createdAt,
          updatedAt: paymentRecords.updatedAt
        }).from(paymentRecords)
          .where(eq(paymentRecords.orderId, orderId));

        return rows[0] ? mapPaymentFromRow(rows[0]) : null;
      },
      async save(record) {
        await db.update(paymentRecords)
          .set(mapPaymentToRow(record))
          .where(eq(paymentRecords.paymentId, record.paymentId));
      },
      async clear() {
        assertCanClearDrizzleStore();
        await db.delete(paymentRecords);
      }
    },
    async runInTransaction(callback) {
      return db.transaction((tx) => callback(createDrizzleFulfillmentRepositories({ db: tx })));
    },
    async clearAll() {
      assertCanClearDrizzleStore();
      await db.transaction(async (tx) => {
        await tx.delete(callbackReceipts);
        await tx.delete(dispatchExecutions);
        await tx.delete(paymentRecords);
        await tx.delete(fulfillmentOrders);
      });
    }
  };
}

function getDrizzleDb(): DrizzleFulfillmentDb {
  if (!drizzleDb) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required when FULFILLMENT_REPOSITORY=mysql");
    }
    drizzleDb = getSharedDrizzleDb<DrizzleFulfillmentDb>(databaseUrl);
  }

  return drizzleDb;
}

function mapOrderSnapshotToRow(snapshot: OrderLifecycleSnapshot): Record<string, unknown> {
  return {
    orderId: snapshot.orderId,
    orderNo: snapshot.orderNo,
    employerId: snapshot.employerId,
    ownerId: snapshot.ownerId ?? null,
    digitalWorkerId: snapshot.digitalWorkerId ?? null,
    externalRunId: snapshot.externalRunId ?? null,
    taskProductId: snapshot.taskProductId,
    amountInCents: snapshot.amountInCents,
    orderStatus: snapshot.orderStatus,
    paymentStatus: snapshot.paymentStatus,
    workOrderStatus: snapshot.workOrderStatus,
    qualityCheckStatus: snapshot.qualityCheckStatus,
    refundStatus: snapshot.refundStatus,
    aftersalesStatus: snapshot.aftersalesStatus,
    settlementStatus: snapshot.settlementStatus,
    snapshot: clone(snapshot)
  };
}

async function syncStructuredOrderChildren(
  db: DrizzleFulfillmentDb,
  snapshot: OrderLifecycleSnapshot,
  options: OrderSaveOptions | undefined
): Promise<void> {
  const previous = options?.previousSnapshot;
  if (!previous) return;

  const newRefunds = getNewRefundCases(snapshot.refundCases, previous.refundCases);
  const newAudits = getNewAuditLogs(snapshot.auditLogs, previous.auditLogs);

  for (const refund of newRefunds) {
    await db.insert(refundCases).values(mapRefundCaseToRow(snapshot, refund, options));
  }

  for (const audit of newAudits) {
    await db.insert(auditLogEntries).values(mapAuditLogToRow(snapshot, audit, previous));
  }

  if (options?.action === "request_refund") {
    await ensureBlockedSettlement(db, snapshot, newRefunds[0]);
  }
}

function getNewRefundCases(
  refunds: RefundCaseRecord[],
  previousRefunds: RefundCaseRecord[]
): RefundCaseRecord[] {
  const previousIds = new Set(previousRefunds.map((refund) => refund.id));
  return refunds.filter((refund) => !previousIds.has(refund.id));
}

function getNewAuditLogs(
  audits: AuditLogEntry[],
  previousAudits: AuditLogEntry[]
): AuditLogEntry[] {
  const previousIds = new Set(previousAudits.map((audit) => audit.id));
  return audits.filter((audit) => !previousIds.has(audit.id));
}

function mapRefundCaseToRow(
  snapshot: OrderLifecycleSnapshot,
  refund: RefundCaseRecord,
  options: OrderSaveOptions | undefined
): Record<string, unknown> {
  return {
    refundCaseId: refund.id,
    orderId: snapshot.orderId,
    requestedByUserId: options?.actorUserId ?? snapshot.employerId,
    requestedAmountCents: refund.requestedAmountInCents,
    approvedAmountCents: refund.approvedAmountInCents ?? null,
    status: refund.status,
    reason: refund.reason,
    evidence: refund.evidence ? clone(refund.evidence) : null,
    createdAt: new Date(refund.requestedAt),
    updatedAt: new Date(refund.requestedAt)
  };
}

function mapAuditLogToRow(
  snapshot: OrderLifecycleSnapshot,
  audit: AuditLogEntry,
  previous: OrderLifecycleSnapshot
): Record<string, unknown> {
  return {
    auditLogId: audit.id,
    orderId: snapshot.orderId,
    actorUserId: audit.actorId,
    actorRole: audit.actorRole,
    action: audit.action,
    beforeState: summarizeSnapshot(previous),
    afterState: summarizeSnapshot(snapshot),
    reason: audit.reason ?? null,
    createdAt: new Date(audit.createdAt)
  };
}

async function ensureBlockedSettlement(
  db: DrizzleFulfillmentDb,
  snapshot: OrderLifecycleSnapshot,
  refund: RefundCaseRecord | undefined
): Promise<void> {
  if (!snapshot.ownerId) return;

  const rows = await db.select({ settlementId: settlementRecords.settlementId })
    .from(settlementRecords)
    .where(eq(settlementRecords.orderId, snapshot.orderId))
    .limit(1);

  const settlement = snapshot.settlement ?? createBlockedSettlement(snapshot);
  const row = mapSettlementToRow(snapshot, settlement, refund);

  if (rows[0]) {
    await db.update(settlementRecords)
      .set({
        ...row,
        settlementId: rows[0].settlementId,
        updatedAt: new Date()
      })
      .where(eq(settlementRecords.orderId, snapshot.orderId));
    return;
  }

  await db.insert(settlementRecords).values(row);
}

function createBlockedSettlement(snapshot: OrderLifecycleSnapshot): NonNullable<OrderLifecycleSnapshot["settlement"]> {
  const settlement = calculateSettlementAmount({
    grossAmountInCents: snapshot.amountInCents,
    refundAmountInCents: 0
  });

  return {
    id: `settlement-${snapshot.orderId}`,
    grossAmountInCents: settlement.grossAmountInCents,
    refundAmountInCents: settlement.refundAmountInCents,
    platformFeeInCents: settlement.platformFeeInCents,
    ownerAmountInCents: settlement.ownerAmountInCents,
    status: snapshot.settlementStatus
  };
}

function mapSettlementToRow(
  snapshot: OrderLifecycleSnapshot,
  settlement: NonNullable<OrderLifecycleSnapshot["settlement"]>,
  refund: RefundCaseRecord | undefined
): Record<string, unknown> {
  return {
    settlementId: settlement.id,
    orderId: snapshot.orderId,
    ownerId: snapshot.ownerId,
    grossAmountCents: settlement.grossAmountInCents,
    refundAmountCents: settlement.refundAmountInCents,
    platformFeeCents: settlement.platformFeeInCents,
    ownerIncomeCents: settlement.ownerAmountInCents,
    status: snapshot.settlementStatus,
    blockedReason: refund?.reason ?? null,
    settledAt: null
  };
}

function summarizeSnapshot(snapshot: OrderLifecycleSnapshot): Record<string, string> {
  return {
    orderStatus: snapshot.orderStatus,
    paymentStatus: snapshot.paymentStatus,
    workOrderStatus: snapshot.workOrderStatus,
    qualityCheckStatus: snapshot.qualityCheckStatus,
    refundStatus: snapshot.refundStatus,
    settlementStatus: snapshot.settlementStatus
  };
}

function mapDispatchToRow(record: DispatchExecutionRecord): Record<string, unknown> {
  return {
    orderId: record.orderId,
    workOrderId: record.workOrderId,
    taskToken: record.taskToken,
    externalRunId: record.externalRunId,
    dispatchPayload: clone(record.dispatchPayload),
    adapterRequest: clone(record.adapterRequest),
    digitalWorkerId: record.digitalWorkerId,
    ownerId: record.ownerId,
    deadlineAt: new Date(record.deadlineAt),
    createdAt: new Date(record.createdAt),
    acceptedAt: new Date(record.acceptedAt),
    dispatchStatus: record.dispatchStatus,
    attemptCount: record.attemptCount,
    nextAttemptAt: record.nextAttemptAt ? new Date(record.nextAttemptAt) : null,
    lastAttemptAt: record.lastAttemptAt ? new Date(record.lastAttemptAt) : null,
    lastError: record.lastError ?? null,
    sentAt: record.sentAt ? new Date(record.sentAt) : null,
    lockedAt: record.lockedAt ? new Date(record.lockedAt) : null,
    lockedBy: record.lockedBy ?? null,
    providerRunId: record.providerRunId ?? null,
    providerResponse: record.providerResponse ? clone(record.providerResponse) : null
  };
}

function mapDispatchFromRow(row: Record<string, unknown>): DispatchExecutionRecord {
  return {
    orderId: String(row.orderId),
    workOrderId: String(row.workOrderId),
    taskToken: String(row.taskToken),
    externalRunId: String(row.externalRunId),
    dispatchPayload: clone(row.dispatchPayload) as AgentDispatchPayload,
    adapterRequest: clone(row.adapterRequest) as AdapterRequest,
    digitalWorkerId: String(row.digitalWorkerId),
    ownerId: String(row.ownerId),
    deadlineAt: toIso(row.deadlineAt),
    createdAt: toIso(row.createdAt),
    acceptedAt: toIso(row.acceptedAt),
    dispatchStatus: assertDispatchStatus(String(row.dispatchStatus ?? "pending")),
    attemptCount: Number(row.attemptCount ?? 0),
    nextAttemptAt: row.nextAttemptAt ? toIso(row.nextAttemptAt) : undefined,
    lastAttemptAt: row.lastAttemptAt ? toIso(row.lastAttemptAt) : undefined,
    lastError: row.lastError ? String(row.lastError) : undefined,
    sentAt: row.sentAt ? toIso(row.sentAt) : undefined,
    lockedAt: row.lockedAt ? toIso(row.lockedAt) : undefined,
    lockedBy: row.lockedBy ? String(row.lockedBy) : undefined,
    providerRunId: row.providerRunId ? String(row.providerRunId) : undefined,
    providerResponse: row.providerResponse ? clone(row.providerResponse) as Record<string, unknown> : undefined
  };
}

function mapCallbackToRow(record: CallbackReceiptRecord): Record<string, unknown> {
  return {
    orderId: record.orderId,
    callbackId: record.callbackId,
    payload: clone(record.payload),
    payloadHash: record.payloadHash ?? null,
    receivedAt: new Date(record.receivedAt),
    status: record.status,
    failureReason: record.failureReason ?? null,
    appliedAt: record.appliedAt ? new Date(record.appliedAt) : null
  };
}

function mapCallbackFromRow(row: Record<string, unknown>): CallbackReceiptRecord {
  return {
    orderId: String(row.orderId),
    callbackId: String(row.callbackId),
    payload: clone(row.payload) as AgentCallbackPayload,
    payloadHash: row.payloadHash ? String(row.payloadHash) : undefined,
    receivedAt: toIso(row.receivedAt),
    status: assertCallbackStatus(String(row.status)),
    failureReason: row.failureReason ? String(row.failureReason) : undefined,
    appliedAt: row.appliedAt ? toIso(row.appliedAt) : undefined
  };
}

function mapPaymentToRow(record: PaymentRecord): Record<string, unknown> {
  return {
    paymentId: record.paymentId,
    orderId: record.orderId,
    provider: record.provider,
    providerTradeNo: record.providerTradeNo ?? null,
    amountInCents: record.amountInCents,
    status: record.status,
    paidAt: record.paidAt ? new Date(record.paidAt) : null,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt)
  };
}

function mapPaymentFromRow(row: Record<string, unknown>): PaymentRecord {
  return {
    paymentId: String(row.paymentId),
    orderId: String(row.orderId),
    provider: String(row.provider),
    providerTradeNo: row.providerTradeNo ? String(row.providerTradeNo) : undefined,
    amountInCents: Number(row.amountInCents),
    status: String(row.status) as PaymentRecord["status"],
    paidAt: row.paidAt ? new Date(row.paidAt as Date).toISOString() : undefined,
    createdAt: new Date(row.createdAt as Date).toISOString(),
    updatedAt: new Date(row.updatedAt as Date).toISOString()
  };
}

function assertCallbackStatus(status: string): CallbackReceiptRecord["status"] {
  if (status === "received" || status === "applied" || status === "rejected") {
    return status;
  }

  throw new Error(`Unsupported callback receipt status: ${status}`);
}

function assertDispatchStatus(status: string): DispatchExecutionRecord["dispatchStatus"] {
  if (status === "pending" || status === "sending" || status === "sent" || status === "failed" || status === "dead") {
    return status;
  }

  throw new Error(`Unsupported dispatch status: ${status}`);
}

function assertCanClearDrizzleStore(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Clearing the MySQL fulfillment store is disabled in production.");
  }
}

function isDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: unknown; errno?: unknown; cause?: unknown };
  if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062) return true;
  return isDuplicateKeyError(candidate.cause);
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function hasOrderChangedSince(current: OrderLifecycleSnapshot, previous: OrderLifecycleSnapshot): boolean {
  return current.orderStatus !== previous.orderStatus
    || current.paymentStatus !== previous.paymentStatus
    || current.workOrderStatus !== previous.workOrderStatus
    || current.qualityCheckStatus !== previous.qualityCheckStatus
    || current.refundStatus !== previous.refundStatus
    || current.settlementStatus !== previous.settlementStatus
    || current.deliveries.length !== previous.deliveries.length
    || (current.deliveryReviews ?? []).length !== (previous.deliveryReviews ?? []).length
    || current.revisionRequests.length !== previous.revisionRequests.length
    || current.refundCases.length !== previous.refundCases.length;
}
