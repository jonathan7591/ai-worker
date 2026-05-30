import { settlementRules } from "../business-constants";
import type {
  CanonicalOrderStatus,
  PaymentStatus,
  RefundStatus,
  SettlementStatus
} from "../status";
import type {
  MarketplaceActorRole,
  OrderLifecycleEvent,
  OrderLifecycleSnapshot,
  OrderTransitionOutcome,
  SettlementCalculation,
  SettlementCalculationInput
} from "../contracts/fulfillment";

export const orderTransitionMap: Record<CanonicalOrderStatus, Partial<Record<OrderLifecycleEvent, CanonicalOrderStatus>>> = {
  pending_payment: {
    pay_succeeded: "awaiting_requirement",
    pay_failed: "pending_payment",
    cancel_order: "cancelled"
  },
  awaiting_requirement: {
    submit_requirement: "awaiting_dispatch",
    request_refund: "refund_requested",
    cancel_order: "cancelled"
  },
  awaiting_dispatch: {
    dispatch: "assigned",
    dispatch_rejected: "awaiting_dispatch",
    request_refund: "refund_requested",
    close_order: "closed"
  },
  assigned: {
    accept_work: "in_progress",
    start_work: "in_progress",
    request_refund: "refund_requested",
    close_order: "closed"
  },
  in_progress: {
    callback_needs_more_material: "in_progress",
    callback_failed: "awaiting_dispatch",
    submit_delivery: "delivered_to_platform",
    request_refund: "refund_requested",
    close_order: "closed"
  },
  delivered_to_platform: {
    start_quality_check: "quality_checking",
    quality_passed: "awaiting_acceptance",
    quality_failed: "in_progress",
    request_refund: "refund_requested"
  },
  quality_checking: {
    quality_passed: "awaiting_acceptance",
    quality_failed: "in_progress",
    request_refund: "refund_requested"
  },
  awaiting_acceptance: {
    confirm_complete: "completed",
    request_revision: "revision_requested",
    request_refund: "refund_requested"
  },
  revision_requested: {
    submit_delivery: "delivered_to_platform",
    redeliver: "delivered_to_platform",
    request_refund: "refund_requested"
  },
  refund_requested: {
    start_arbitration: "arbitration",
    approve_full_refund: "closed",
    approve_partial_refund: "awaiting_acceptance",
    reject_refund: "awaiting_acceptance"
  },
  arbitration: {
    approve_full_refund: "closed",
    approve_partial_refund: "awaiting_acceptance",
    reject_refund: "awaiting_acceptance"
  },
  completed: {
    aftersale_expired: "completed",
    mark_settled: "completed",
    submit_review: "completed"
  },
  closed: {},
  cancelled: {}
};

export const actorAllowedEvents: Record<MarketplaceActorRole, OrderLifecycleEvent[]> = {
  employer: [
    "pay_succeeded",
    "pay_failed",
    "submit_requirement",
    "request_revision",
    "request_refund",
    "confirm_complete",
    "submit_review",
    "cancel_order"
  ],
  owner: ["accept_work", "start_work", "callback_needs_more_material", "callback_failed", "submit_delivery", "redeliver"],
  operator: [
    "dispatch",
    "dispatch_rejected",
    "start_quality_check",
    "quality_passed",
    "quality_failed",
    "start_arbitration",
    "approve_full_refund",
    "approve_partial_refund",
    "reject_refund",
    "close_order"
  ],
  admin: [
    "dispatch",
    "start_quality_check",
    "quality_passed",
    "quality_failed",
    "start_arbitration",
    "approve_full_refund",
    "approve_partial_refund",
    "reject_refund",
    "aftersale_expired",
    "mark_settled",
    "cancel_order",
    "close_order"
  ],
  system: ["aftersale_expired", "mark_settled", "close_order"]
};

export function getNextOrderStatuses(status: CanonicalOrderStatus): CanonicalOrderStatus[] {
  return Object.values(orderTransitionMap[status]);
}

export function canTransitionOrderStatus(
  from: CanonicalOrderStatus,
  event: OrderLifecycleEvent,
  actorRole?: MarketplaceActorRole
): boolean {
  if (actorRole && !actorAllowedEvents[actorRole].includes(event)) {
    return false;
  }

  return Boolean(orderTransitionMap[from][event]);
}

export function assertOrderTransition(
  from: CanonicalOrderStatus,
  event: OrderLifecycleEvent,
  actorRole?: MarketplaceActorRole
): CanonicalOrderStatus {
  const nextStatus = orderTransitionMap[from][event];

  if (!nextStatus || (actorRole && !actorAllowedEvents[actorRole].includes(event))) {
    const actorMessage = actorRole ? ` by ${actorRole}` : "";
    throw new Error(`Invalid order transition: ${from} -> ${event}${actorMessage}`);
  }

  return nextStatus;
}

export function getAllowedOrderEvents(
  snapshot: OrderLifecycleSnapshot,
  actorRole: MarketplaceActorRole
): OrderLifecycleEvent[] {
  return actorAllowedEvents[actorRole].filter((event) =>
    canTransitionOrderStatus(snapshot.orderStatus, event, actorRole)
  );
}

export function transitionOrderSnapshot(
  snapshot: OrderLifecycleSnapshot,
  event: OrderLifecycleEvent,
  actorRole: MarketplaceActorRole
): OrderTransitionOutcome {
  if (!canTransitionOrderStatus(snapshot.orderStatus, event, actorRole)) {
    return {
      ok: false,
      reason: `Invalid order transition: ${snapshot.orderStatus} -> ${event} by ${actorRole}`
    };
  }

  const nextStatus = assertOrderTransition(snapshot.orderStatus, event, actorRole);

  return {
    ok: true,
    snapshot: applyStatusSideEffects({
      ...snapshot,
      orderStatus: nextStatus
    }, event)
  };
}

export function isTerminalOrderStatus(status: CanonicalOrderStatus): boolean {
  return status === "closed" || status === "cancelled";
}

export function isRefundBlockingSettlement(snapshot: Pick<OrderLifecycleSnapshot, "refundStatus" | "orderStatus">): boolean {
  return (
    snapshot.orderStatus === "refund_requested" ||
    snapshot.orderStatus === "arbitration" ||
    snapshot.refundStatus === "requested" ||
    snapshot.refundStatus === "under_review" ||
    snapshot.refundStatus === "owner_responding" ||
    snapshot.refundStatus === "platform_arbitrating"
  );
}

export function canEvaluateOrder(snapshot: Pick<OrderLifecycleSnapshot, "orderStatus" | "refundStatus">): boolean {
  return snapshot.orderStatus === "completed" && !isRefundBlockingSettlement(snapshot);
}

export function canSettleOrder(snapshot: Pick<OrderLifecycleSnapshot, "orderStatus" | "refundStatus" | "settlementStatus">): boolean {
  return (
    snapshot.orderStatus === "completed" &&
    !isRefundBlockingSettlement(snapshot) &&
    (snapshot.settlementStatus === "settleable" || snapshot.settlementStatus === "after_sale")
  );
}

export function calculateSettlementAmount(input: SettlementCalculationInput): SettlementCalculation {
  const refundAmountInCents = Math.max(0, input.refundAmountInCents ?? 0);
  const netAmountInCents = Math.max(0, input.grossAmountInCents - refundAmountInCents);
  const platformCommissionRate = input.platformCommissionRate ?? settlementRules.defaultPlatformCommissionRate;
  const platformFeeInCents = Math.round(netAmountInCents * platformCommissionRate);

  return {
    grossAmountInCents: input.grossAmountInCents,
    refundAmountInCents,
    netAmountInCents,
    platformFeeInCents,
    ownerAmountInCents: netAmountInCents - platformFeeInCents
  };
}

function applyStatusSideEffects(
  snapshot: OrderLifecycleSnapshot,
  event: OrderLifecycleEvent
): OrderLifecycleSnapshot {
  switch (event) {
    case "pay_succeeded":
      return withStatuses(snapshot, { paymentStatus: "paid", settlementStatus: "not_settleable" });
    case "pay_failed":
      return withStatuses(snapshot, { paymentStatus: "failed" });
    case "submit_requirement":
      return withStatuses(snapshot, { workOrderStatus: "awaiting_dispatch" });
    case "dispatch":
      return withStatuses(snapshot, { workOrderStatus: "assigned" });
    case "dispatch_rejected":
      return withStatuses(snapshot, { workOrderStatus: "awaiting_dispatch" });
    case "accept_work":
    case "start_work":
      return withStatuses(snapshot, { workOrderStatus: "in_progress" });
    case "submit_delivery":
    case "redeliver":
      return withStatuses(snapshot, { workOrderStatus: "delivered", qualityCheckStatus: "pending" });
    case "callback_needs_more_material":
      return snapshot;
    case "callback_failed":
      return withStatuses(snapshot, { workOrderStatus: "awaiting_dispatch" });
    case "start_quality_check":
      return withStatuses(snapshot, { qualityCheckStatus: "pending" });
    case "quality_passed":
      return withStatuses(snapshot, { qualityCheckStatus: "passed" });
    case "quality_failed":
      return withStatuses(snapshot, { qualityCheckStatus: "failed", workOrderStatus: "in_progress" });
    case "request_revision":
      return withStatuses(snapshot, { workOrderStatus: "revision_in_progress" });
    case "request_refund":
      return withStatuses(snapshot, { refundStatus: "requested", settlementStatus: "blocked" });
    case "start_arbitration":
      return withStatuses(snapshot, { refundStatus: "platform_arbitrating", settlementStatus: "blocked" });
    case "approve_full_refund":
      return withStatuses(snapshot, { paymentStatus: "refunded", refundStatus: "refunded", settlementStatus: "cancelled" });
    case "approve_partial_refund":
      return withStatuses(snapshot, { paymentStatus: "partial_refunded", refundStatus: "partial_refunded", settlementStatus: "after_sale" });
    case "reject_refund":
      return withStatuses(snapshot, { refundStatus: "rejected", settlementStatus: "not_settleable" });
    case "confirm_complete":
      return withStatuses(snapshot, { aftersalesStatus: "active", settlementStatus: "after_sale" });
    case "aftersale_expired":
      return withStatuses(snapshot, { aftersalesStatus: "expired", settlementStatus: "settleable" });
    case "mark_settled":
      return withStatuses(snapshot, { settlementStatus: "settled" });
    case "cancel_order":
      return withStatuses(snapshot, { paymentStatus: "closed", settlementStatus: "cancelled" });
    case "close_order":
      return snapshot;
    default:
      return snapshot;
  }
}

function withStatuses(
  snapshot: OrderLifecycleSnapshot,
  statuses: Partial<{
    paymentStatus: PaymentStatus;
    refundStatus: RefundStatus;
    settlementStatus: SettlementStatus;
    workOrderStatus: OrderLifecycleSnapshot["workOrderStatus"];
    qualityCheckStatus: OrderLifecycleSnapshot["qualityCheckStatus"];
    aftersalesStatus: OrderLifecycleSnapshot["aftersalesStatus"];
  }>
): OrderLifecycleSnapshot {
  return {
    ...snapshot,
    ...statuses
  };
}
