import type {
  AdapterRequest,
  AgentCallbackPayload,
  AgentDispatchPayload,
  OrderLifecycleEvent,
  OrderLifecycleSnapshot
} from "@ai-worker-market/shared";

export interface OrderSaveOptions {
  previousSnapshot?: OrderLifecycleSnapshot;
  actorUserId?: string;
  action?: OrderLifecycleEvent;
}

export class OrderConflictError extends Error {
  constructor(message = "Order changed before save") {
    super(message);
    this.name = "OrderConflictError";
  }
}

export interface DispatchExecutionRecord {
  orderId: string;
  workOrderId: string;
  taskToken: string;
  externalRunId: string;
  dispatchPayload: AgentDispatchPayload;
  adapterRequest: AdapterRequest;
  digitalWorkerId: string;
  ownerId: string;
  deadlineAt: string;
  createdAt: string;
  acceptedAt: string;
  dispatchStatus: DispatchExecutionStatus;
  attemptCount: number;
  nextAttemptAt?: string;
  lastAttemptAt?: string;
  lastError?: string;
  sentAt?: string;
  lockedAt?: string;
  lockedBy?: string;
  providerRunId?: string;
  providerResponse?: Record<string, unknown>;
}

export type DispatchExecutionStatus = "pending" | "sending" | "sent" | "failed" | "dead";
export type CallbackReceiptStatus = "received" | "applied" | "rejected";
export type PaymentRecordStatus = "pending" | "paid" | "failed" | "cancelled";

export interface CallbackReceiptRecord {
  orderId: string;
  callbackId: string;
  payload: AgentCallbackPayload;
  payloadHash?: string;
  receivedAt: string;
  status: CallbackReceiptStatus;
  failureReason?: string;
  appliedAt?: string;
}

export interface PaymentRecord {
  paymentId: string;
  orderId: string;
  provider: string;
  providerTradeNo?: string;
  amountInCents: number;
  status: PaymentRecordStatus;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderRepository {
  create(snapshot: OrderLifecycleSnapshot): Promise<void>;
  getById(orderId: string): Promise<OrderLifecycleSnapshot | null>;
  getByOrderNo(orderNo: string): Promise<OrderLifecycleSnapshot | null>;
  listByEmployerId(employerId: string, limit?: number): Promise<OrderLifecycleSnapshot[]>;
  save(snapshot: OrderLifecycleSnapshot, options?: OrderSaveOptions): Promise<void>;
  clear(): Promise<void>;
}

export interface DispatchRepository {
  create(record: DispatchExecutionRecord): Promise<void>;
  getByOrderId(orderId: string): Promise<DispatchExecutionRecord | null>;
  claimPending(limit: number, nowIso: string, workerId: string): Promise<DispatchExecutionRecord[]>;
  markSent(orderId: string, input: {
    sentAt: string;
    providerRunId?: string;
    providerResponse?: Record<string, unknown>;
  }): Promise<void>;
  markFailed(orderId: string, input: {
    failedAt: string;
    lastError: string;
    nextAttemptAt?: string;
    dead: boolean;
  }): Promise<void>;
  clear(): Promise<void>;
}

export interface CallbackReceiptRepository {
  hasProcessed(orderId: string, callbackId: string): Promise<boolean>;
  getReceipt(orderId: string, callbackId: string): Promise<CallbackReceiptRecord | null>;
  recordReceived(record: CallbackReceiptRecord): Promise<boolean>;
  markApplied(orderId: string, callbackId: string, appliedAt: string): Promise<void>;
  markRejected(orderId: string, callbackId: string, reason: string): Promise<void>;
  listByOrderId(orderId: string): Promise<CallbackReceiptRecord[]>;
  clear(): Promise<void>;
}

export interface PaymentRepository {
  create(record: PaymentRecord): Promise<void>;
  getByPaymentId(paymentId: string): Promise<PaymentRecord | null>;
  getByOrderId(orderId: string): Promise<PaymentRecord | null>;
  save(record: PaymentRecord): Promise<void>;
  clear(): Promise<void>;
}

export interface FulfillmentRepositories {
  orders: OrderRepository;
  dispatches: DispatchRepository;
  callbacks: CallbackReceiptRepository;
  payments: PaymentRepository;
  runInTransaction<T>(callback: (repositories: FulfillmentRepositories) => Promise<T>): Promise<T>;
  clearAll(): Promise<void>;
}

export function createInMemoryFulfillmentRepositories(): FulfillmentRepositories {
  const orders = new Map<string, OrderLifecycleSnapshot>();
  const dispatches = new Map<string, DispatchExecutionRecord>();
  const callbacks = new Map<string, CallbackReceiptRecord>();
  const payments = new Map<string, PaymentRecord>();

  const getCallbackKey = (orderId: string, callbackId: string) => `${orderId}:${callbackId}`;

  const repositories: FulfillmentRepositories = {
    orders: {
      async create(snapshot) {
        orders.set(snapshot.orderId, clone(snapshot));
      },
      async getById(orderId) {
        const snapshot = orders.get(orderId);
        return snapshot ? clone(snapshot) : null;
      },
      async getByOrderNo(orderNo) {
        const snapshot = [...orders.values()].find((item) => item.orderNo === orderNo);
        return snapshot ? clone(snapshot) : null;
      },
      async listByEmployerId(employerId, limit = 20) {
        return [...orders.values()]
          .filter((snapshot) => snapshot.employerId === employerId)
          .slice(-limit)
          .reverse()
          .map((snapshot) => clone(snapshot));
      },
      async save(snapshot, options) {
        const current = orders.get(snapshot.orderId);
        if (options?.previousSnapshot && current && hasOrderChangedSince(current, options.previousSnapshot)) {
          throw new OrderConflictError();
        }
        orders.set(snapshot.orderId, clone(snapshot));
      },
      async clear() {
        orders.clear();
      }
    },
    dispatches: {
      async create(record) {
        dispatches.set(record.orderId, clone(record));
      },
      async getByOrderId(orderId) {
        const record = dispatches.get(orderId);
        return record ? clone(record) : null;
      },
      async claimPending(limit, nowIso, workerId) {
        const claimed: DispatchExecutionRecord[] = [];
        for (const record of dispatches.values()) {
          if (claimed.length >= limit) break;
          if (!isClaimableDispatch(record, nowIso)) continue;
          const updated = {
            ...record,
            dispatchStatus: "sending" as const,
            lockedAt: nowIso,
            lockedBy: workerId
          };
          dispatches.set(record.orderId, clone(updated));
          claimed.push(clone(updated));
        }
        return claimed;
      },
      async markSent(orderId, input) {
        const record = dispatches.get(orderId);
        if (!record) return;
        dispatches.set(orderId, clone({
          ...record,
          dispatchStatus: "sent",
          sentAt: input.sentAt,
          lastAttemptAt: input.sentAt,
          lastError: undefined,
          lockedAt: undefined,
          lockedBy: undefined,
          providerRunId: input.providerRunId,
          externalRunId: input.providerRunId ?? record.externalRunId,
          providerResponse: input.providerResponse
        }));
      },
      async markFailed(orderId, input) {
        const record = dispatches.get(orderId);
        if (!record) return;
        dispatches.set(orderId, clone({
          ...record,
          dispatchStatus: input.dead ? "dead" : "failed",
          attemptCount: record.attemptCount + 1,
          nextAttemptAt: input.nextAttemptAt,
          lastAttemptAt: input.failedAt,
          lastError: input.lastError,
          lockedAt: undefined,
          lockedBy: undefined
        }));
      },
      async clear() {
        dispatches.clear();
      }
    },
    callbacks: {
      async hasProcessed(orderId, callbackId) {
        return callbacks.has(getCallbackKey(orderId, callbackId));
      },
      async getReceipt(orderId, callbackId) {
        const record = callbacks.get(getCallbackKey(orderId, callbackId));
        return record ? clone(record) : null;
      },
      async recordReceived(record) {
        const key = getCallbackKey(record.orderId, record.callbackId);
        if (callbacks.has(key)) return false;
        callbacks.set(key, clone(record));
        return true;
      },
      async markApplied(orderId, callbackId, appliedAt) {
        const key = getCallbackKey(orderId, callbackId);
        const record = callbacks.get(key);
        if (!record) return;
        callbacks.set(key, clone({
          ...record,
          status: "applied",
          appliedAt,
          failureReason: undefined
        }));
      },
      async markRejected(orderId, callbackId, reason) {
        const key = getCallbackKey(orderId, callbackId);
        const record = callbacks.get(key);
        if (!record) return;
        callbacks.set(key, clone({
          ...record,
          status: "rejected",
          failureReason: reason
        }));
      },
      async listByOrderId(orderId) {
        return [...callbacks.values()]
          .filter((record) => record.orderId === orderId)
          .map((record) => clone(record));
      },
      async clear() {
        callbacks.clear();
      }
    },
    payments: {
      async create(record) {
        payments.set(record.orderId, clone(record));
      },
      async getByPaymentId(paymentId) {
        const record = [...payments.values()].find((item) => item.paymentId === paymentId);
        return record ? clone(record) : null;
      },
      async getByOrderId(orderId) {
        const record = payments.get(orderId);
        return record ? clone(record) : null;
      },
      async save(record) {
        payments.set(record.orderId, clone(record));
      },
      async clear() {
        payments.clear();
      }
    },
    async runInTransaction(callback) {
      return callback(repositories);
    },
    async clearAll() {
      orders.clear();
      dispatches.clear();
      callbacks.clear();
      payments.clear();
    }
  };
  return repositories;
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

function isClaimableDispatch(record: DispatchExecutionRecord, nowIso: string): boolean {
  if (record.dispatchStatus !== "pending" && record.dispatchStatus !== "failed") return false;
  if (!record.nextAttemptAt) return true;
  return record.nextAttemptAt <= nowIso;
}
