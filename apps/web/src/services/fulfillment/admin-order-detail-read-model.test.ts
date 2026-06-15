import {
  getAdminOrderDetail,
  getSeedAdminOrderDetail,
  type AdminOrderDetailDb
} from "./admin-order-detail-read-model";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  const delivered = getSeedAdminOrderDetail("ORD-260526-1019");
  equal(delivered?.orderId, "order-seed-002");
  equal(delivered?.taskTitle, "小红书种草文");
  equal(delivered?.callbacks.length, 1);
  equal(delivered?.callbacks[0]?.status, "completed");
  equal(delivered?.callbacks[0]?.deliverySummary?.includes("种草正文"), true);
  equal(delivered?.payments[0]?.providerTradeNo, "****-002");
  equal(delivered?.settlement?.status, "not_settleable");
  equal(JSON.stringify(delivered).includes("task-token"), false);
  equal(JSON.stringify(delivered).includes("secretRef"), false);
  equal(JSON.stringify(delivered).includes("signature"), false);
  equal(JSON.stringify(delivered).includes("adapterRequest"), false);

  const callbackFlow = await getAdminOrderDetail("ORD-CALLBACK-FLOW", createDetailDb(callbackRows()));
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

  const refunded = getSeedAdminOrderDetail("order-seed-003");
  equal(refunded?.riskLevel, "critical");
  equal(refunded?.refunds[0]?.requestedAmountCents, 19900);
  equal(refunded?.settlement?.status, "blocked");
  equal(refunded?.auditLogs[0]?.action, "refund_requested");

  const missing = getSeedAdminOrderDetail("ORD-NOT-FOUND");
  equal(missing, null);
}

function createDetailDb(callbacks: Array<Record<string, unknown>>): AdminOrderDetailDb {
  const rows = [
    [orderRow()],
    [dispatchRow()],
    callbacks,
    [paymentRow()],
    [],
    [settlementRow()],
    []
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
    taskType: "custom_workflow",
    employerId: "user-employer-001",
    employerName: "测试雇主",
    ownerId: "owner-callback-flow",
    ownerName: "测试拥有者",
    digitalWorkerId: "dw-callback-flow",
    workerName: "状态流数字员工",
    amountInCents: 9900,
    orderStatus: "in_progress",
    paymentStatus: "paid",
    workOrderStatus: "in_progress",
    qualityCheckStatus: "pending",
    refundStatus: "none",
    aftersalesStatus: "not_started",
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
    createdAt: new Date("2026-05-26T08:00:00.000Z"),
    updatedAt: new Date("2026-05-26T08:10:00.000Z")
  };
}

function dispatchRow(): Record<string, unknown> {
  return {
    workOrderId: "wo-callback-flow",
    externalRunId: "run-callback-flow",
    digitalWorkerId: "dw-callback-flow",
    ownerId: "owner-callback-flow",
    deadlineAt: new Date("2026-05-26T10:00:00.000Z"),
    createdAt: new Date("2026-05-26T08:01:00.000Z"),
    acceptedAt: new Date("2026-05-26T08:02:00.000Z"),
    dispatchPayload: { requirementFields: { brief: "测试异步 callback" } }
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

function paymentRow(): Record<string, unknown> {
  return {
    paymentId: "pay-callback-flow",
    provider: "mock",
    providerTradeNo: "mock-pay-callback-flow",
    amountInCents: 9900,
    status: "paid",
    paidAt: new Date("2026-05-26T08:00:30.000Z")
  };
}

function settlementRow(): Record<string, unknown> {
  return {
    settlementId: "settlement-callback-flow",
    grossAmountCents: 9900,
    refundAmountCents: 0,
    platformFeeCents: 990,
    ownerIncomeCents: 8910,
    status: "not_settleable",
    blockedReason: null,
    settledAt: null
  };
}

void main();
