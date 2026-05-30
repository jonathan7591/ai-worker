import type { AgentCallbackPayload } from "../contracts/agent-protocol";
import type {
  DeliveryRecord,
  OrderLifecycleEvent,
  OrderLifecycleSnapshot,
  OrderTransitionFailure
} from "../contracts/fulfillment";
import { transitionOrderSnapshot } from "../state-machines/order-state-machine";

export interface ApplyAgentCallbackContext {
  callbackId: string;
  expectedTaskToken: string;
  taskToken: string;
  processedCallbackIds: string[];
  expectedPlatformWorkOrderId?: string;
  expectedExternalRunId?: string;
}

export type ApplyAgentCallbackOutcome =
  | { ok: true; callbackId: string; snapshot: OrderLifecycleSnapshot }
  | OrderTransitionFailure;

export function applyAgentCallback(
  snapshot: OrderLifecycleSnapshot,
  callback: AgentCallbackPayload,
  context: ApplyAgentCallbackContext
): ApplyAgentCallbackOutcome {
  if (context.processedCallbackIds.includes(context.callbackId)) {
    return { ok: false, reason: "Duplicate callback" };
  }

  if (context.taskToken !== context.expectedTaskToken) {
    return { ok: false, reason: "Invalid callback token" };
  }

  if (context.expectedPlatformWorkOrderId && callback.platformWorkOrderId !== context.expectedPlatformWorkOrderId) {
    return { ok: false, reason: "Callback work order mismatch" };
  }

  const expectedExternalRunId = context.expectedExternalRunId ?? snapshot.externalRunId;
  if (expectedExternalRunId) {
    if (!callback.externalRunId || expectedExternalRunId !== callback.externalRunId) {
      return { ok: false, reason: "Callback external run id mismatch" };
    }
  }

  const event = getCallbackEvent(callback.status);
  const candidateSnapshot = callback.status === "completed"
    ? appendDelivery(snapshot, callback, context.callbackId)
    : snapshot;
  const transition = transitionOrderSnapshot(candidateSnapshot, event, "owner");

  if (!transition.ok) {
    return transition;
  }

  return {
    ok: true,
    callbackId: context.callbackId,
    snapshot: transition.snapshot
  };
}

function getCallbackEvent(status: AgentCallbackPayload["status"]): OrderLifecycleEvent {
  switch (status) {
    case "accepted":
      return "accept_work";
    case "in_progress":
      return "start_work";
    case "needs_more_material":
      return "callback_needs_more_material";
    case "failed":
      return "callback_failed";
    case "completed":
      return "submit_delivery";
    default:
      return assertNever(status);
  }
}

function appendDelivery(
  snapshot: OrderLifecycleSnapshot,
  callback: AgentCallbackPayload,
  callbackId: string
): OrderLifecycleSnapshot {
  const delivery: DeliveryRecord = {
    id: `${callbackId}-delivery`,
    submittedAt: callback.completedAt ?? new Date(0).toISOString(),
    summary: callback.delivery?.summary ?? callback.delivery?.text ?? "Agent callback delivery",
    text: callback.delivery?.text,
    structuredResult: callback.delivery?.structuredResult,
    attachments: callback.delivery?.attachments,
    links: callback.delivery?.links,
    isRevisionDelivery: snapshot.orderStatus === "revision_requested"
  };

  return {
    ...snapshot,
    deliveries: [...snapshot.deliveries, delivery]
  };
}

function assertNever(value: never): never {
  throw new Error(`Unsupported callback status: ${String(value)}`);
}
