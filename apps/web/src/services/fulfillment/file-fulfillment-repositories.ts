import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type {
  CallbackReceiptRecord,
  DispatchExecutionRecord,
  FulfillmentRepositories,
  PaymentRecord
} from "./fulfillment-repositories";
import { OrderConflictError } from "./fulfillment-repositories";
import type { OrderLifecycleSnapshot } from "@ai-worker-market/shared";

export interface CreateFileFulfillmentRepositoriesOptions {
  dataDir: string;
}

interface FulfillmentStoreFile {
  orders: Record<string, OrderLifecycleSnapshot>;
  dispatches: Record<string, DispatchExecutionRecord>;
  callbacks: Record<string, CallbackReceiptRecord>;
  payments: Record<string, PaymentRecord>;
}

export function createFileFulfillmentRepositories(
  options: CreateFileFulfillmentRepositoriesOptions
): FulfillmentRepositories {
  const filePath = join(options.dataDir, "fulfillment-store.json");

  const repositories: FulfillmentRepositories = {
    orders: {
      async create(snapshot) {
        await updateStore(filePath, (store) => {
          store.orders[snapshot.orderId] = clone(snapshot);
        });
      },
      async getById(orderId) {
        const store = await readStore(filePath);
        const snapshot = store.orders[orderId];
        return snapshot ? clone(snapshot) : null;
      },
      async getByOrderNo(orderNo) {
        const store = await readStore(filePath);
        const snapshot = Object.values(store.orders).find((order) => order.orderNo === orderNo);
        return snapshot ? clone(snapshot) : null;
      },
      async listByEmployerId(employerId, limit = 20) {
        const store = await readStore(filePath);
        return Object.values(store.orders)
          .filter((order) => order.employerId === employerId)
          .slice(-limit)
          .reverse()
          .map((order) => clone(order));
      },
      async save(snapshot, options) {
        await updateStore(filePath, (store) => {
          const current = store.orders[snapshot.orderId];
          if (options?.previousSnapshot && current && hasOrderChangedSince(current, options.previousSnapshot)) {
            throw new OrderConflictError();
          }
          store.orders[snapshot.orderId] = clone(snapshot);
        });
      },
      async clear() {
        await updateStore(filePath, (store) => {
          store.orders = {};
        });
      }
    },
    dispatches: {
      async create(record) {
        await updateStore(filePath, (store) => {
          store.dispatches[record.orderId] = clone(record);
        });
      },
      async getByOrderId(orderId) {
        const store = await readStore(filePath);
        const record = store.dispatches[orderId];
        return record ? clone(record) : null;
      },
      async claimPending(limit, nowIso, workerId) {
        const claimed: DispatchExecutionRecord[] = [];
        await updateStore(filePath, (store) => {
          for (const record of Object.values(store.dispatches)) {
            if (claimed.length >= limit) break;
            if (!isClaimableDispatch(record, nowIso)) continue;
            const updated: DispatchExecutionRecord = {
              ...record,
              dispatchStatus: "sending",
              lockedAt: nowIso,
              lockedBy: workerId
            };
            store.dispatches[record.orderId] = clone(updated);
            claimed.push(clone(updated));
          }
        });
        return claimed;
      },
      async markSent(orderId, input) {
        await updateStore(filePath, (store) => {
          const record = store.dispatches[orderId];
          if (!record) return;
          store.dispatches[orderId] = {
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
          };
        });
      },
      async markFailed(orderId, input) {
        await updateStore(filePath, (store) => {
          const record = store.dispatches[orderId];
          if (!record) return;
          store.dispatches[orderId] = {
            ...record,
            dispatchStatus: input.dead ? "dead" : "failed",
            attemptCount: record.attemptCount + 1,
            nextAttemptAt: input.nextAttemptAt,
            lastAttemptAt: input.failedAt,
            lastError: input.lastError,
            lockedAt: undefined,
            lockedBy: undefined
          };
        });
      },
      async clear() {
        await updateStore(filePath, (store) => {
          store.dispatches = {};
        });
      }
    },
    callbacks: {
      async hasProcessed(orderId, callbackId) {
        const store = await readStore(filePath);
        return Boolean(store.callbacks[getCallbackKey(orderId, callbackId)]);
      },
      async getReceipt(orderId, callbackId) {
        const store = await readStore(filePath);
        const record = store.callbacks[getCallbackKey(orderId, callbackId)];
        return record ? clone(record) : null;
      },
      async recordReceived(record) {
        let inserted = false;
        await updateStore(filePath, (store) => {
          const key = getCallbackKey(record.orderId, record.callbackId);
          if (store.callbacks[key]) return;
          store.callbacks[key] = clone(record);
          inserted = true;
        });
        return inserted;
      },
      async markApplied(orderId, callbackId, appliedAt) {
        await updateStore(filePath, (store) => {
          const key = getCallbackKey(orderId, callbackId);
          const record = store.callbacks[key];
          if (!record) return;
          store.callbacks[key] = {
            ...record,
            status: "applied",
            appliedAt,
            failureReason: undefined
          };
        });
      },
      async markRejected(orderId, callbackId, reason) {
        await updateStore(filePath, (store) => {
          const key = getCallbackKey(orderId, callbackId);
          const record = store.callbacks[key];
          if (!record) return;
          store.callbacks[key] = {
            ...record,
            status: "rejected",
            failureReason: reason
          };
        });
      },
      async listByOrderId(orderId) {
        const store = await readStore(filePath);
        return Object.values(store.callbacks)
          .filter((record) => record.orderId === orderId)
          .map((record) => clone(record));
      },
      async clear() {
        await updateStore(filePath, (store) => {
          store.callbacks = {};
        });
      }
    },
    payments: {
      async create(record) {
        await updateStore(filePath, (store) => {
          store.payments[record.orderId] = clone(record);
        });
      },
      async getByPaymentId(paymentId) {
        const store = await readStore(filePath);
        const record = Object.values(store.payments).find((payment) => payment.paymentId === paymentId);
        return record ? clone(record) : null;
      },
      async getByOrderId(orderId) {
        const store = await readStore(filePath);
        const record = store.payments[orderId];
        return record ? clone(record) : null;
      },
      async save(record) {
        await updateStore(filePath, (store) => {
          store.payments[record.orderId] = clone(record);
        });
      },
      async clear() {
        await updateStore(filePath, (store) => {
          store.payments = {};
        });
      }
    },
    async runInTransaction(callback) {
      return callback(repositories);
    },
    async clearAll() {
      await rm(filePath, { force: true });
    }
  };
  return repositories;
}

async function updateStore(
  filePath: string,
  updater: (store: FulfillmentStoreFile) => void
): Promise<void> {
  const store = await readStore(filePath);
  updater(store);
  await writeStore(filePath, store);
}

async function readStore(filePath: string): Promise<FulfillmentStoreFile> {
  try {
    const content = await readFile(filePath, "utf8");
    return JSON.parse(content) as FulfillmentStoreFile;
  } catch (error) {
    if (isMissingFileError(error)) {
      return createEmptyStore();
    }
    throw error;
  }
}

async function writeStore(filePath: string, store: FulfillmentStoreFile): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(store, null, 2), "utf8");
}

function createEmptyStore(): FulfillmentStoreFile {
  return {
    orders: {},
    dispatches: {},
    callbacks: {},
    payments: {}
  };
}

function getCallbackKey(orderId: string, callbackId: string): string {
  return `${orderId}:${callbackId}`;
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

function isMissingFileError(error: unknown): boolean {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && error.code === "ENOENT";
}
