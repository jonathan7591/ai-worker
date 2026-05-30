import { selectDispatchCandidate, createAgentDispatchPayload } from "./dispatch-service";
import type { DigitalWorkerRuntimeConfig } from "../contracts/digital-worker";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

function deepEqual(actual: unknown, expected: unknown): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);

  if (actualJson !== expectedJson) {
    throw new Error(`Expected ${expectedJson}, got ${actualJson}`);
  }
}

const baseWorker: DigitalWorkerRuntimeConfig = {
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
  acceptedTasksToday: 1
};

const selected = selectDispatchCandidate(
  [
    { ...baseWorker, digitalWorkerId: "paused", availabilityStatus: "paused" },
    { ...baseWorker, digitalWorkerId: "busy", currentConcurrentTasks: 2 },
    baseWorker
  ],
  new Date("2026-05-26T03:00:00.000Z")
);

equal(selected?.digitalWorkerId, "dw-001");

const outsideHours = selectDispatchCandidate([baseWorker], new Date("2026-05-26T12:30:00.000Z"));
equal(outsideHours, undefined);

const payload = createAgentDispatchPayload({
  workOrderId: "wo-001",
  orderNo: "ORD-260526-1024",
  taskProductId: "task-title",
  taskProductType: "商品标题优化",
  requirementFields: { product: "冻干猫粮", tone: "真实、清楚" },
  deliverySchema: {
    format: "structured",
    requiredFields: ["titles", "reason"],
    instructions: "返回 3 组标题和优化理由"
  },
  deadlineAt: "2026-05-26T10:00:00.000Z",
  callbackUrl: "https://platform.example/callbacks/agent",
  taskToken: "task-token"
});

deepEqual(payload, {
  platformWorkOrderId: "wo-001",
  orderNo: "ORD-260526-1024",
  taskProductId: "task-title",
  taskProductType: "商品标题优化",
  requirementFields: { product: "冻干猫粮", tone: "真实、清楚" },
  deliverySchema: {
    format: "structured",
    requiredFields: ["titles", "reason"],
    instructions: "返回 3 组标题和优化理由"
  },
  deadlineAt: "2026-05-26T10:00:00.000Z",
  callbackUrl: "https://platform.example/callbacks/agent",
  taskToken: "task-token"
});
