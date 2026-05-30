import type { AgentDeliverySchema, AgentDispatchPayload } from "../contracts/agent-protocol";
import type { AttachmentRef } from "../contracts/fulfillment";
import {
  type DigitalWorkerRuntimeConfig,
  type WorkingTimeWindow
} from "../contracts/digital-worker";
import { explainWorkerDispatchEligibility } from "./worker-admission-service";

export interface CreateAgentDispatchPayloadInput {
  workOrderId: string;
  orderNo: string;
  taskProductId: string;
  taskProductType: string;
  requirementFields: Record<string, string>;
  attachments?: AttachmentRef[];
  deliverySchema: AgentDeliverySchema;
  deadlineAt: string;
  callbackUrl: string;
  taskToken: string;
  signature?: string;
}

export function selectDispatchCandidate(
  workers: DigitalWorkerRuntimeConfig[],
  now: Date = new Date()
): DigitalWorkerRuntimeConfig | undefined {
  return workers.find((worker) => explainWorkerDispatchEligibility(worker, now).eligible);
}

export function createAgentDispatchPayload(input: CreateAgentDispatchPayloadInput): AgentDispatchPayload {
  return {
    platformWorkOrderId: input.workOrderId,
    orderNo: input.orderNo,
    taskProductId: input.taskProductId,
    taskProductType: input.taskProductType,
    requirementFields: input.requirementFields,
    ...(input.attachments ? { attachments: input.attachments } : {}),
    deliverySchema: input.deliverySchema,
    deadlineAt: input.deadlineAt,
    callbackUrl: input.callbackUrl,
    taskToken: input.taskToken,
    ...(input.signature ? { signature: input.signature } : {})
  };
}

export function isWithinWorkingHours(
  timezone: string,
  windows: WorkingTimeWindow[],
  now: Date = new Date()
): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(now);
  const weekdayText = parts.find((part) => part.type === "weekday")?.value;
  const hourText = parts.find((part) => part.type === "hour")?.value;
  const minuteText = parts.find((part) => part.type === "minute")?.value;

  if (!weekdayText || !hourText || !minuteText) {
    return false;
  }

  const weekday = weekdayMap[weekdayText];
  const minutes = Number(hourText) * 60 + Number(minuteText);

  return windows.some((window) =>
    window.weekday === weekday &&
    minutes >= toMinutes(window.startTime) &&
    minutes < toMinutes(window.endTime)
  );
}

function toMinutes(value: string): number {
  const [hour = "0", minute = "0"] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

const weekdayMap: Record<string, WorkingTimeWindow["weekday"]> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7
};
