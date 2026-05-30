import { createDrizzleFulfillmentRepositories } from "./drizzle-fulfillment-repositories";
import type { OrderLifecycleSnapshot } from "@ai-worker-market/shared";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  const db = createFakeDb();
  const repositories = createDrizzleFulfillmentRepositories({ db });
  const order = createOrderSnapshot();

  await repositories.orders.create(order);
  equal(db.calls.includes("insert"), true);
  equal(db.orders.get(order.orderId)?.amountInCents, 3900);

  const loadedOrder = await repositories.orders.getById(order.orderId);
  equal(loadedOrder?.orderId, order.orderId);

  await repositories.dispatches.create({
    orderId: order.orderId,
    workOrderId: "wo-001",
    taskToken: "token-001",
    externalRunId: "run-001",
    dispatchPayload: {
      platformWorkOrderId: "wo-001",
      orderNo: order.orderNo,
      taskProductId: order.taskProductId,
      taskProductType: "商品标题优化",
      requirementFields: { product: "猫粮" },
      deliverySchema: {
        format: "structured",
        instructions: "提交摘要"
      },
      deadlineAt: "2026-05-26T07:00:00.000Z",
      callbackUrl: "/api/agent-callbacks",
      taskToken: "token-001"
    },
    adapterRequest: {
      provider: "platform_http",
      url: "https://example.test/dispatch",
      method: "POST",
      auth: { type: "none" },
      body: {}
    },
    digitalWorkerId: "dw-001",
    ownerId: "owner-001",
    deadlineAt: "2026-05-26T07:00:00.000Z",
    createdAt: "2026-05-26T06:00:00.000Z",
    acceptedAt: "2026-05-26T06:01:00.000Z",
    dispatchStatus: "pending",
    attemptCount: 0
  });

  const loadedDispatch = await repositories.dispatches.getByOrderId(order.orderId);
  equal(loadedDispatch?.taskToken, "token-001");
  equal(loadedDispatch?.deadlineAt, "2026-05-26T07:00:00.000Z");

  await repositories.callbacks.recordReceived({
    orderId: order.orderId,
    callbackId: "cb-001",
    payload: {
      platformWorkOrderId: "wo-001",
      externalRunId: "run-001",
      status: "completed",
      completedAt: "2026-05-26T06:30:00.000Z"
    },
    receivedAt: "2026-05-26T06:30:01.000Z",
    status: "received"
  });

  equal(await repositories.callbacks.hasProcessed(order.orderId, "cb-001"), true);
  await repositories.callbacks.markApplied(order.orderId, "cb-001", "2026-05-26T06:30:02.000Z");

  const receipts = await repositories.callbacks.listByOrderId(order.orderId);
  equal(receipts.length, 1);
  equal(receipts[0]?.status, "applied");
  equal(receipts[0]?.appliedAt, "2026-05-26T06:30:02.000Z");
  equal(db.calls.includes("update"), true);

  const refundRequested: OrderLifecycleSnapshot = {
    ...order,
    orderStatus: "refund_requested",
    refundStatus: "requested",
    settlementStatus: "blocked",
    refundCases: [{
      id: "refund-001",
      requestedAt: "2026-05-26T07:05:00.000Z",
      reason: "结果不符合需求",
      requestedAmountInCents: 3900,
      status: "requested"
    }],
    auditLogs: [{
      id: "audit-001",
      actorRole: "employer",
      actorId: "employer-001",
      action: "request_refund",
      fromStatus: "awaiting_acceptance",
      toStatus: "refund_requested",
      reason: "结果不符合需求",
      createdAt: "2026-05-26T07:05:00.000Z"
    }]
  };

  await repositories.orders.save(refundRequested, {
    previousSnapshot: order,
    actorUserId: "employer-001",
    action: "request_refund"
  });

  equal(db.refunds.get("refund-001")?.reason, "结果不符合需求");
  equal(db.audits.get("audit-001")?.action, "request_refund");
  equal(db.settlements.get(order.orderId)?.status, "blocked");
}

function createFakeDb() {
  const state = {
    calls: [] as string[],
    orders: new Map<string, Record<string, unknown>>(),
    dispatches: new Map<string, Record<string, unknown>>(),
    callbacks: new Map<string, Record<string, unknown>>(),
    refunds: new Map<string, Record<string, unknown>>(),
    audits: new Map<string, Record<string, unknown>>(),
    settlements: new Map<string, Record<string, unknown>>()
  };

  return {
    ...state,
    insert(_table: unknown) {
      state.calls.push("insert");
      return {
        async values(values: Record<string, unknown>) {
          if ("refundCaseId" in values) state.refunds.set(String(values.refundCaseId), values);
          if ("auditLogId" in values) state.audits.set(String(values.auditLogId), values);
          if ("settlementId" in values) state.settlements.set(String(values.orderId), values);
          if ("snapshot" in values) state.orders.set(String(values.orderId), values);
          if ("dispatchPayload" in values) state.dispatches.set(String(values.orderId), values);
          if ("payload" in values) state.callbacks.set(getCallbackKey(String(values.orderId), String(values.callbackId)), values);
        }
      };
    },
    select(selection: Record<string, unknown>) {
      state.calls.push("select");
      return {
        from(_table: unknown) {
          return {
            where(_condition: unknown) {
              const keys = Object.keys(selection);
              if (keys.includes("snapshot")) return makeSelectResult([...state.orders.values()].map((row) => pick(row, keys)));
              if (keys.includes("dispatchPayload")) return makeSelectResult([...state.dispatches.values()].map((row) => pick(row, keys)));
              if (keys.includes("payload")) return makeSelectResult([...state.callbacks.values()].map((row) => pick(row, keys)));
              if (keys.includes("callbackId")) return makeSelectResult([...state.callbacks.values()].map((row) => pick(row, keys)));
              if (keys.includes("settlementId")) return makeSelectResult([...state.settlements.values()].map((row) => pick(row, keys)));
              return makeSelectResult([]);
            }
          };
        }
      };
    },
    update(_table: unknown) {
      state.calls.push("update");
      return {
        set(values: Record<string, unknown>) {
          return {
            async where(_condition: unknown) {
              if ("snapshot" in values) {
                const order = state.orders.get(String(values.orderId));
                if (order) state.orders.set(String(values.orderId), { ...order, ...values });
                return;
              }
              if ("settlementId" in values) {
                const settlement = state.settlements.get(String(values.orderId));
                if (settlement) state.settlements.set(String(values.orderId), { ...settlement, ...values });
                return;
              }
              const callback = state.callbacks.get(getCallbackKey("order-001", "cb-001"));
              if (callback) state.callbacks.set(getCallbackKey("order-001", "cb-001"), { ...callback, ...values });
            }
          };
        }
      };
    },
    async delete(_table: unknown) {
      state.calls.push("delete");
    },
    async transaction<T>(callback: (tx: any) => Promise<T>) {
      state.calls.push("transaction");
      return callback(this);
    }
  };
}

function createOrderSnapshot(): OrderLifecycleSnapshot {
  return {
    orderId: "order-001",
    orderNo: "ORD-001",
    employerId: "employer-001",
    ownerId: "owner-001",
    digitalWorkerId: "dw-001",
    externalRunId: "run-001",
    taskProductId: "product-title",
    amountInCents: 3900,
    orderStatus: "in_progress",
    paymentStatus: "paid",
    workOrderStatus: "in_progress",
    qualityCheckStatus: "not_required",
    refundStatus: "none",
    aftersalesStatus: "not_started",
    settlementStatus: "not_settleable",
    deliveries: [],
    revisionRequests: [],
    refundCases: [],
    auditLogs: []
  };
}

function getCallbackKey(orderId: string, callbackId: string): string {
  return `${orderId}:${callbackId}`;
}

function pick(row: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  return keys.reduce<Record<string, unknown>>((picked, key) => {
    picked[key] = row[key];
    return picked;
  }, {});
}

function makeSelectResult(rows: Array<Record<string, unknown>>) {
  const promise = Promise.resolve(rows);
  return Object.assign(promise, {
    async limit(limit: number) {
      return rows.slice(0, limit);
    },
    orderBy() {
      return {
        async limit(limit: number) {
          return rows.slice(0, limit);
        }
      };
    }
  });
}

void main();
