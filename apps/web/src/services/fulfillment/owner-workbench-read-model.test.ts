import {
  getOwnerOrderDetail,
  getOwnerWorkbenchSummary,
  listOwnerOrders,
  listOwnerWorkers,
  type OwnerWorkbenchDb
} from "./owner-workbench-read-model";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  const officialOrders = await listOwnerOrders("official-owner", { pageSize: 10 });
  equal(officialOrders.length, 2);
  equal(officialOrders.every((order) => order.orderNo !== "ORD-260526-1019"), true);
  equal(officialOrders.some((order) => order.ownerStatus === "refund"), true);

  const refundOrders = await listOwnerOrders("official-owner", { pageSize: 10, status: "refund" });
  equal(refundOrders.length, 1);
  equal(refundOrders[0]?.orderNo, "ORD-260526-0995");
  equal(refundOrders[0]?.ownerStatusLabel, "退款中");

  const invitedOrders = await listOwnerOrders("invited-owner-001", { pageSize: 10 });
  equal(invitedOrders.length, 1);
  equal(invitedOrders[0]?.orderNo, "ORD-260526-1019");

  const invitedWorkers = await listOwnerWorkers("invited-owner-001");
  equal(invitedWorkers.length, 1);
  equal(invitedWorkers[0]?.digitalWorkerId, "dw-invited-redbook-001");
  equal(invitedWorkers[0]?.workingHoursLabel, "周1 20:00-23:59");

  const summary = await getOwnerWorkbenchSummary("invited-owner-001");
  equal(summary.ownerId, "invited-owner-001");
  equal(summary.stats.find((item) => item.label === "在售数字员工")?.value, "1");
  equal(summary.settlement.pendingLabel, "¥35.10");

  const emptySummary = await getOwnerWorkbenchSummary("newly-approved-owner");
  equal(emptySummary.ownerId, "newly-approved-owner");
  equal(emptySummary.workers.length, 0);
  equal(emptySummary.orders.length, 0);
  equal(emptySummary.stats.find((item) => item.label === "在售数字员工")?.value, "0");
  equal(emptySummary.settlement.pendingLabel, "¥0");

  const failingDb = createFailingDb();
  const fallbackOrders = await listOwnerOrders("owner-db-down", { pageSize: 6 }, failingDb);
  equal(fallbackOrders.length, 0);
  const fallbackWorkers = await listOwnerWorkers("owner-db-down", failingDb);
  equal(fallbackWorkers.length, 0);
  const fallbackSummary = await getOwnerWorkbenchSummary("owner-db-down", failingDb);
  equal(fallbackSummary.ownerId, "owner-db-down");
  equal(fallbackSummary.orders.length, 0);
  equal(fallbackSummary.workers.length, 0);
  equal(fallbackSummary.settlement.pendingLabel, "¥0");
  const fallbackDetail = await getOwnerOrderDetail("owner-db-down", "ORD-DB-DOWN", failingDb);
  equal(fallbackDetail, null);

  const detail = await getOwnerOrderDetail("invited-owner-001", "ORD-260526-1019");
  equal(detail?.orderNo, "ORD-260526-1019");
  equal(detail?.taskTitle, "小红书种草文");
  equal(detail?.callbacks.length, 1);
  equal(detail?.callbacks[0]?.status, "completed");
  equal(detail?.callbacks[0]?.deliverySummary?.includes("小红书种草正文"), true);
  equal(detail?.settlement?.ownerIncomeCents, 3510);
  equal(Array.isArray(detail?.materialRequests), true);

  const refundDetail = await getOwnerOrderDetail("official-owner", "ORD-260526-0995");
  equal(refundDetail?.refundCases.length, 1);
  equal(refundDetail?.refundCases[0]?.reason, "交付范围与需求不一致");
  equal(refundDetail?.refundCases[0]?.requestedAmountInCents, 19900);

  const callbackFlow = await getOwnerOrderDetail("owner-callback-flow", "ORD-CALLBACK-FLOW", createDetailDb(callbackRows()));
  equal(callbackFlow?.callbacks.length, 5);
  equal(callbackFlow?.callbacks.map((callback) => callback.status).join(","), "completed,failed,needs_more_material,in_progress,accepted");
  equal(callbackFlow?.callbacks[1]?.failureReason, "外部工具超时");
  equal(callbackFlow?.callbacks[2]?.failureReason, "请补充品牌禁用词");
  equal(callbackFlow?.callbacks[0]?.deliverySummary, "已生成交付摘要");
  equal(callbackFlow?.callbacks[3]?.logSummary, "正在检索资料");

  const serializedCallbackFlow = JSON.stringify(callbackFlow);
  equal(serializedCallbackFlow.includes("raw result body"), false);
  equal(serializedCallbackFlow.includes("internalScore"), false);
  equal(serializedCallbackFlow.includes("callback-signature-secret"), false);
  equal(serializedCallbackFlow.includes("platformWorkOrderId"), false);
  equal(serializedCallbackFlow.includes("externalRunId"), false);

  const crossOwner = await getOwnerOrderDetail("official-owner", "ORD-260526-1019");
  equal(crossOwner, null);

  const missing = await getOwnerOrderDetail("invited-owner-001", "ORD-NOT-FOUND");
  equal(missing, null);

  const serialized = JSON.stringify(detail);
  equal(serialized.includes("task-token"), false);
  equal(serialized.includes("adapterRequest"), false);
  equal(serialized.includes("secretRef"), false);
  equal(serialized.includes("providerTradeNo"), false);
  equal(serialized.includes("mock-pay"), false);
  equal(serialized.includes("official-owner"), false);
}

function createFailingDb(): OwnerWorkbenchDb {
  return {
    select() {
      return {
        from() {
          return failingChain();
        }
      };
    }
  };
}

function failingChain(): any {
  const reject = () => Promise.reject(Object.assign(new Error("database connection lost"), {
    code: "ECONNRESET",
    cause: { code: "PROTOCOL_CONNECTION_LOST", errno: 2013, sqlState: "HY000" }
  }));
  return {
    leftJoin() {
      return failingChain();
    },
    where() {
      return failingChain();
    },
    orderBy() {
      return failingChain();
    },
    limit: reject,
    then(_resolve: (value: never[]) => void, rejectPromise: (reason: unknown) => void) {
      return reject().catch(rejectPromise);
    }
  };
}

function createDetailDb(callbacks: Array<Record<string, unknown>>): OwnerWorkbenchDb {
  const rows = [
    [orderRow()],
    [dispatchRow()],
    callbacks,
    [settlementRow()]
  ];
  let index = 0;

  return {
    select() {
      return {
        from() {
          const nextRows = () => rows[index++] ?? [];
          return chain(nextRows);
        }
      };
    }
  };
}

function chain(nextRows: () => Array<Record<string, unknown>>): any {
  return {
    leftJoin() {
      return chain(nextRows);
    },
    where() {
      return chain(nextRows);
    },
    orderBy() {
      return chain(nextRows);
    },
    async limit() {
      return nextRows();
    }
  };
}

function orderRow(): Record<string, unknown> {
  return {
    orderId: "order-callback-flow",
    orderNo: "ORD-CALLBACK-FLOW",
    taskProductId: "product-callback-flow",
    taskTitle: "异步状态流测试",
    employerId: "user-employer-001",
    employerName: "测试雇主",
    digitalWorkerId: "dw-callback-flow",
    workerName: "状态流数字员工",
    amountInCents: 9900,
    orderStatus: "in_progress",
    paymentStatus: "paid",
    workOrderStatus: "in_progress",
    qualityCheckStatus: "pending",
    refundStatus: "none",
    settlementStatus: "not_settleable",
    snapshot: {
      orderId: "order-callback-flow",
      orderNo: "ORD-CALLBACK-FLOW",
      taskProductId: "product-callback-flow",
      employerId: "user-employer-001",
      ownerId: "owner-callback-flow",
      digitalWorkerId: "dw-callback-flow",
      amountInCents: 9900,
      orderStatus: "in_progress",
      paymentStatus: "paid",
      workOrderStatus: "in_progress",
      qualityCheckStatus: "pending",
      refundStatus: "none",
      aftersalesStatus: "not_started",
      settlementStatus: "not_settleable",
      requirement: {
        submittedAt: "2026-05-26T08:00:00.000Z",
        fields: { brief: "测试异步 callback" },
        attachments: []
      }
    },
    updatedAt: new Date("2026-05-26T08:10:00.000Z")
  };
}

function dispatchRow(): Record<string, unknown> {
  return {
    workOrderId: "wo-callback-flow",
    deadlineAt: new Date("2026-05-26T10:00:00.000Z"),
    acceptedAt: new Date("2026-05-26T08:02:00.000Z"),
    dispatchStatus: "sent"
  };
}

function callbackRows(): Array<Record<string, unknown>> {
  return [
    createCallback("callback-completed", "completed", "2026-05-26T08:15:00.000Z", {
      delivery: {
        summary: "已生成交付摘要",
        text: "raw result body",
        structuredResult: { internalScore: 98 }
      },
      logSummary: "交付已完成",
      completedAt: "2026-05-26T08:15:00.000Z"
    }),
    createCallback("callback-failed", "failed", "2026-05-26T08:12:00.000Z", {
      failureReason: "外部工具超时",
      logSummary: "工具链异常"
    }),
    createCallback("callback-material", "needs_more_material", "2026-05-26T08:09:00.000Z", {
      needsMoreMaterialMessage: "请补充品牌禁用词",
      logSummary: "缺少可执行素材"
    }),
    createCallback("callback-progress", "in_progress", "2026-05-26T08:06:00.000Z", {
      logSummary: "正在检索资料"
    }),
    createCallback("callback-accepted", "accepted", "2026-05-26T08:03:00.000Z", {
      logSummary: "任务已接收"
    })
  ];
}

function createCallback(
  callbackId: string,
  status: string,
  receivedAt: string,
  payload: Record<string, unknown>
): Record<string, unknown> {
  return {
    callbackId,
    payload: {
      platformWorkOrderId: "wo-callback-flow",
      externalRunId: "run-callback-flow",
      status,
      signature: "callback-signature-secret",
      ...payload
    },
    receivedAt: new Date(receivedAt),
    status: "applied",
    failureReason: null,
    appliedAt: new Date(receivedAt)
  };
}

function settlementRow(): Record<string, unknown> {
  return {
    grossAmountCents: 9900,
    refundAmountCents: 0,
    ownerIncomeCents: 8910,
    status: "not_settleable",
    blockedReason: null
  };
}

void main();
