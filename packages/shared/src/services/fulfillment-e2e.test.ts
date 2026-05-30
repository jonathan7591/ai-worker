import { createAgentDispatchPayload, selectDispatchCandidate } from "./dispatch-service";
import { createAdapterRequest } from "./adapter-service";
import { applyAgentCallback } from "./callback-service";
import { transitionOrderSnapshot } from "../state-machines/order-state-machine";
import type { DigitalWorkerRuntimeConfig } from "../contracts/digital-worker";
import type { OrderLifecycleSnapshot } from "../contracts/fulfillment";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

const worker: DigitalWorkerRuntimeConfig = {
  digitalWorkerId: "dw-001",
  ownerId: "owner-001",
  ownerAccess: {
    source: "invited_owner",
    status: "approved"
  },
  listingStatus: "listed",
  workingHours: {
    timezone: "Asia/Shanghai",
    weeklyWindows: [{ weekday: 2, startTime: "09:00", endTime: "18:00" }]
  },
  capacity: {
    maxConcurrentTasks: 2,
    dailyTaskLimit: 8
  },
  endpoint: {
    dispatchUrl: "https://owner.example/dispatch",
    callbackAuth: { type: "platform_signature", keyId: "key-001" },
    timeoutSeconds: 30,
    retryLimit: 2
  },
  adapter: {
    provider: "platform_http",
    version: "2026-05-26",
    verificationStatus: "passed",
    config: {
      provider: "platform_http",
      dispatchUrl: "https://owner.example/dispatch",
      callbackMode: "platform_callback",
      auth: { type: "platform_signature", keyId: "key-001" }
    }
  },
  healthStatus: "healthy",
  availabilityStatus: "available",
  currentConcurrentTasks: 0,
  acceptedTasksToday: 0
};

let snapshot: OrderLifecycleSnapshot = {
  orderId: "order-001",
  orderNo: "ORD-260526-1024",
  employerId: "employer-001",
  taskProductId: "task-title",
  amountInCents: 3900,
  orderStatus: "pending_payment",
  paymentStatus: "unpaid",
  workOrderStatus: "not_created",
  qualityCheckStatus: "not_required",
  refundStatus: "none",
  aftersalesStatus: "not_started",
  settlementStatus: "not_settleable",
  deliveries: [],
  revisionRequests: [],
  refundCases: [],
  auditLogs: []
};

const paid = transitionOrderSnapshot(snapshot, "pay_succeeded", "employer");
if (!paid.ok) throw new Error(paid.reason);
snapshot = paid.snapshot;

const requirement = transitionOrderSnapshot(snapshot, "submit_requirement", "employer");
if (!requirement.ok) throw new Error(requirement.reason);
snapshot = requirement.snapshot;

const selected = selectDispatchCandidate([worker], new Date("2026-05-26T03:00:00.000Z"));
equal(selected?.digitalWorkerId, "dw-001");

const dispatch = transitionOrderSnapshot({ ...snapshot, digitalWorkerId: selected?.digitalWorkerId, ownerId: selected?.ownerId }, "dispatch", "operator");
if (!dispatch.ok) throw new Error(dispatch.reason);
snapshot = dispatch.snapshot;

const payload = createAgentDispatchPayload({
  workOrderId: "wo-001",
  orderNo: snapshot.orderNo,
  taskProductId: snapshot.taskProductId,
  taskProductType: "商品标题优化",
  requirementFields: { product: "冻干猫粮" },
  deliverySchema: {
    format: "structured",
    requiredFields: ["titles"],
    instructions: "返回标题"
  },
  deadlineAt: "2026-05-26T10:00:00.000Z",
  callbackUrl: "https://platform.example/callbacks/agent",
  taskToken: "task-token"
});

const adapterRequest = createAdapterRequest(worker.adapter!.config, payload);
equal(adapterRequest.url, "https://owner.example/dispatch");

const accepted = transitionOrderSnapshot({ ...snapshot, externalRunId: "run-001" }, "accept_work", "owner");
if (!accepted.ok) throw new Error(accepted.reason);
snapshot = accepted.snapshot;

const completed = applyAgentCallback(snapshot, {
  platformWorkOrderId: "wo-001",
  externalRunId: "run-001",
  status: "completed",
  delivery: {
    summary: "已生成标题",
    structuredResult: { titles: ["冻干猫粮高蛋白优选"] }
  },
  completedAt: "2026-05-26T06:00:00.000Z"
}, {
  processedCallbackIds: [],
  callbackId: "cb-001",
  expectedTaskToken: "task-token",
  taskToken: "task-token"
});

if (!completed.ok) throw new Error(completed.reason);
snapshot = completed.snapshot;
equal(snapshot.orderStatus, "delivered_to_platform");

const quality = transitionOrderSnapshot(snapshot, "quality_passed", "operator");
if (!quality.ok) throw new Error(quality.reason);
snapshot = quality.snapshot;
equal(snapshot.orderStatus, "awaiting_acceptance");

const acceptedByUser = transitionOrderSnapshot(snapshot, "confirm_complete", "employer");
if (!acceptedByUser.ok) throw new Error(acceptedByUser.reason);
snapshot = acceptedByUser.snapshot;
equal(snapshot.orderStatus, "completed");
