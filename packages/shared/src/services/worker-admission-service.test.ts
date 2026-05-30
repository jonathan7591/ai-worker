import {
  canWorkerBeListed,
  explainWorkerDispatchEligibility
} from "./worker-admission-service";
import type { DigitalWorkerRuntimeConfig } from "../contracts/digital-worker";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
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

equal(canWorkerBeListed(baseWorker), true);
equal(canWorkerBeListed({
  ...baseWorker,
  ownerAccess: { source: "open_signup", status: "approved" }
}), false);
equal(canWorkerBeListed({
  ...baseWorker,
  ownerAccess: { source: "official", status: "approved" }
}), true);
equal(canWorkerBeListed({
  ...baseWorker,
  ownerAccess: { source: "invited_owner", status: "pending_review" }
}), false);

const unverifiedAdapter = explainWorkerDispatchEligibility({
  ...baseWorker,
  adapter: {
    ...baseWorker.adapter!,
    verificationStatus: "untested"
  }
}, new Date("2026-05-26T03:00:00.000Z"));

equal(unverifiedAdapter.eligible, false);
equal(unverifiedAdapter.reason, "adapter_not_verified");

const holiday = explainWorkerDispatchEligibility({
  ...baseWorker,
  workingHours: {
    ...baseWorker.workingHours,
    holidayDates: ["2026-05-26"]
  }
}, new Date("2026-05-26T03:00:00.000Z"));

equal(holiday.eligible, false);
equal(holiday.reason, "holiday");

const eligible = explainWorkerDispatchEligibility(baseWorker, new Date("2026-05-26T03:00:00.000Z"));
equal(eligible.eligible, true);
equal(eligible.reason, "eligible");
