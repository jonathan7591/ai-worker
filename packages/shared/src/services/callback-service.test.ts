import { applyAgentCallback } from "./callback-service";
import type { AgentCallbackPayload } from "../contracts/agent-protocol";
import type { OrderLifecycleSnapshot } from "../contracts/fulfillment";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

const baseSnapshot: OrderLifecycleSnapshot = {
  orderId: "order-001",
  orderNo: "ORD-260526-1024",
  employerId: "employer-001",
  ownerId: "owner-001",
  digitalWorkerId: "dw-001",
  externalRunId: "run-001",
  taskProductId: "task-title",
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

const completedCallback: AgentCallbackPayload = {
  platformWorkOrderId: "wo-001",
  externalRunId: "run-001",
  status: "completed",
  delivery: {
    summary: "已生成 3 组标题",
    structuredResult: { titles: ["冻干猫粮高蛋白优选"] }
  },
  completedAt: "2026-05-26T06:00:00.000Z",
  signature: "sig-001"
};

const completed = applyAgentCallback(baseSnapshot, completedCallback, {
  processedCallbackIds: [],
  callbackId: "cb-001",
  expectedTaskToken: "task-token",
  taskToken: "task-token"
});

equal(completed.ok, true);
if (completed.ok) {
  equal(completed.snapshot.orderStatus, "delivered_to_platform");
  equal(completed.snapshot.workOrderStatus, "delivered");
  equal(completed.snapshot.qualityCheckStatus, "pending");
  equal(completed.snapshot.deliveries.length, 1);
}

const duplicate = applyAgentCallback(baseSnapshot, completedCallback, {
  processedCallbackIds: ["cb-001"],
  callbackId: "cb-001",
  expectedTaskToken: "task-token",
  taskToken: "task-token"
});

equal(duplicate.ok, false);
if (!duplicate.ok) {
  equal(duplicate.reason, "Duplicate callback");
}

const invalidToken = applyAgentCallback(baseSnapshot, completedCallback, {
  processedCallbackIds: [],
  callbackId: "cb-002",
  expectedTaskToken: "task-token",
  taskToken: "wrong-token",
  expectedPlatformWorkOrderId: "wo-001"
});

equal(invalidToken.ok, false);
if (!invalidToken.ok) {
  equal(invalidToken.reason, "Invalid callback token");
}

const invalidWorkOrder = applyAgentCallback(baseSnapshot, {
  ...completedCallback,
  platformWorkOrderId: "wo-other"
}, {
  processedCallbackIds: [],
  callbackId: "cb-003",
  expectedTaskToken: "task-token",
  taskToken: "task-token",
  expectedPlatformWorkOrderId: "wo-001"
});

equal(invalidWorkOrder.ok, false);
if (!invalidWorkOrder.ok) {
  equal(invalidWorkOrder.reason, "Callback work order mismatch");
}

const invalidExternalRun = applyAgentCallback(baseSnapshot, {
  ...completedCallback,
  externalRunId: "run-other"
}, {
  processedCallbackIds: [],
  callbackId: "cb-004",
  expectedTaskToken: "task-token",
  taskToken: "task-token",
  expectedPlatformWorkOrderId: "wo-001",
  expectedExternalRunId: "run-001"
});

equal(invalidExternalRun.ok, false);
if (!invalidExternalRun.ok) {
  equal(invalidExternalRun.reason, "Callback external run id mismatch");
}

const missingExternalRun = applyAgentCallback(baseSnapshot, {
  ...completedCallback,
  externalRunId: undefined
}, {
  processedCallbackIds: [],
  callbackId: "cb-005",
  expectedTaskToken: "task-token",
  taskToken: "task-token",
  expectedPlatformWorkOrderId: "wo-001",
  expectedExternalRunId: "run-001"
});

equal(missingExternalRun.ok, false);
if (!missingExternalRun.ok) {
  equal(missingExternalRun.reason, "Callback external run id mismatch");
}

const revisionSnapshot: OrderLifecycleSnapshot = {
  ...baseSnapshot,
  orderStatus: "revision_requested",
  workOrderStatus: "revision_in_progress",
  qualityCheckStatus: "passed",
  deliveries: [{
    id: "delivery-original",
    submittedAt: "2026-05-26T06:00:00.000Z",
    summary: "首版结果"
  }],
  revisionRequests: [{
    id: "revision-001",
    requestedAt: "2026-05-26T07:00:00.000Z",
    reason: "标题语气需要更稳重",
    status: "pending"
  }]
};

const revisionDelivery = applyAgentCallback(revisionSnapshot, completedCallback, {
  processedCallbackIds: [],
  callbackId: "cb-006",
  expectedTaskToken: "task-token",
  taskToken: "task-token",
  expectedPlatformWorkOrderId: "wo-001",
  expectedExternalRunId: "run-001"
});

equal(revisionDelivery.ok, true);
if (revisionDelivery.ok) {
  equal(revisionDelivery.snapshot.orderStatus, "delivered_to_platform");
  equal(revisionDelivery.snapshot.workOrderStatus, "delivered");
  equal(revisionDelivery.snapshot.qualityCheckStatus, "pending");
  equal(revisionDelivery.snapshot.deliveries.length, 2);
  equal(revisionDelivery.snapshot.deliveries[0]?.summary, "首版结果");
  equal(revisionDelivery.snapshot.deliveries[1]?.isRevisionDelivery, true);
}
