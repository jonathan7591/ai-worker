import { randomUUID } from "node:crypto";
import {
  canEvaluateOrder,
  transitionOrderSnapshot,
  type OrderLifecycleEvent,
  type OrderLifecycleSnapshot
} from "@ai-worker-market/shared";
import type { FulfillmentRepositories } from "./fulfillment-repositories";

export type UserOrderAction =
  | "confirm_complete"
  | "request_revision"
  | "request_refund"
  | "submit_review"
  | "submit_supplement_material";

export interface ApplyUserOrderActionInput {
  orderKey: string;
  action: UserOrderAction;
  reason?: string;
  requestedAmountInCents?: number;
  actorUserId: string;
  rating?: number;
  comment?: string;
  now?: Date;
}

export interface ApplyUserOrderActionResult {
  ok: true;
  order: OrderLifecycleSnapshot;
  message: string;
}

export interface ApplyUserOrderActionFailure {
  ok: false;
  reason: string;
}

export type ApplyUserOrderActionOutcome =
  | ApplyUserOrderActionResult
  | ApplyUserOrderActionFailure;

export interface UserOrderActionOptions {
  canConfirmComplete: boolean;
  canRequestRevision: boolean;
  canRequestRefund: boolean;
  canSubmitReview: boolean;
  disabledReason: string;
  primaryActionLabel: string;
  helperText: string;
}

const actionMessages: Record<UserOrderAction, string> = {
  confirm_complete: "已确认完成，托管款将按规则结算。",
  request_revision: "修改申请已提交，请等待处理。",
  request_refund: "退款申请已提交，平台会尽快处理。",
  submit_review: "评价已提交，感谢你的反馈。",
  submit_supplement_material: "补充资料已提交。"
};

export const userOrderActions: UserOrderAction[] = [
  "confirm_complete",
  "request_revision",
  "request_refund",
  "submit_review",
  "submit_supplement_material"
];

export async function applyUserOrderAction(
  input: ApplyUserOrderActionInput,
  repositories: FulfillmentRepositories
): Promise<ApplyUserOrderActionOutcome> {
  const snapshot = (await repositories.orders.getById(input.orderKey))
    ?? (await repositories.orders.getByOrderNo(input.orderKey));

  if (!snapshot) {
    return { ok: false, reason: "订单不存在或你无权查看。" };
  }

  if (input.actorUserId !== snapshot.employerId) {
    return { ok: false, reason: "订单不存在或你无权查看。" };
  }

  const result = reduceUserOrderAction(snapshot, input);
  if (!result.ok) return result;

  try {
    await repositories.orders.save(result.order, {
      previousSnapshot: snapshot,
      actorUserId: input.actorUserId,
      action: input.action
    });
    return result;
  } catch (error) {
    if (error instanceof Error && error.name === "OrderConflictError") {
      return { ok: false, reason: "订单状态已更新，请刷新后再操作。" };
    }
    throw error;
  }
}

export function reduceUserOrderAction(
  snapshot: OrderLifecycleSnapshot,
  input: Omit<ApplyUserOrderActionInput, "orderKey">
): ApplyUserOrderActionOutcome {
  const validation = validateUserOrderAction(snapshot, input);
  if (!validation.ok) return validation;

  const nowIso = (input.now ?? new Date()).toISOString();
  const fromStatus = snapshot.orderStatus;
  const event = mapUserActionToEvent(input.action);
  const transition = input.action === "submit_supplement_material"
    ? { ok: true as const, snapshot }
    : transitionOrderSnapshot(snapshot, event, "employer");

  if (!transition.ok) {
    return { ok: false, reason: "当前订单暂不能进行此操作。" };
  }

  const reason = input.reason?.trim();
  const auditId = `audit-${Date.now()}-${randomUUID().slice(0, 8)}`;
  let nextSnapshot: OrderLifecycleSnapshot = {
    ...transition.snapshot,
    auditLogs: [
      ...transition.snapshot.auditLogs,
      {
        id: auditId,
        actorRole: "employer",
        actorId: input.actorUserId,
        action: event,
        fromStatus,
        toStatus: transition.snapshot.orderStatus,
        reason,
        createdAt: nowIso
      }
    ]
  };

  if (input.action === "request_revision") {
    nextSnapshot = {
      ...nextSnapshot,
      revisionRequests: [
        ...nextSnapshot.revisionRequests,
        {
          id: `revision-${Date.now()}-${randomUUID().slice(0, 8)}`,
          requestedAt: nowIso,
          reason: reason ?? "",
          status: "pending"
        }
      ]
    };
  }

  if (input.action === "request_refund") {
    nextSnapshot = {
      ...nextSnapshot,
      refundCases: [
        ...nextSnapshot.refundCases,
        {
          id: `refund-${Date.now()}-${randomUUID().slice(0, 8)}`,
          requestedAt: nowIso,
          reason: reason ?? "",
          requestedAmountInCents: input.requestedAmountInCents ?? snapshot.amountInCents,
          status: "requested",
          evidence: []
        }
      ]
    };
  }

  if (input.action === "submit_review") {
    nextSnapshot = {
      ...nextSnapshot,
      deliveryReviews: [
        ...(nextSnapshot.deliveryReviews ?? []),
        {
          id: `review-${Date.now()}-${randomUUID().slice(0, 8)}`,
          submittedAt: nowIso,
          actorId: input.actorUserId,
          rating: input.rating ?? 5,
          comment: input.comment?.trim() || undefined
        }
      ]
    };
  }

  if (input.action === "submit_supplement_material") {
    const openRequest = nextSnapshot.materialRequests?.find((item) => item.status === "requested");
    nextSnapshot = {
      ...nextSnapshot,
      materialRequests: (nextSnapshot.materialRequests ?? []).map((item) => item.id === openRequest?.id
        ? {
            ...item,
            status: "answered",
            answeredAt: nowIso,
            answeredByUserId: input.actorUserId,
            answer: reason ?? ""
          }
        : item)
    };
  }

  return {
    ok: true,
    order: nextSnapshot,
    message: actionMessages[input.action]
  };
}

export function getUserOrderActionOptions(snapshot: OrderLifecycleSnapshot): UserOrderActionOptions {
  const canConfirmComplete = validateUserOrderAction(snapshot, { action: "confirm_complete" }).ok;
  const canRequestRevision = validateUserOrderAction(snapshot, {
    action: "request_revision",
    reason: "占位原因"
  }).ok;
  const canRequestRefund = validateUserOrderAction(snapshot, {
    action: "request_refund",
    reason: "占位原因"
  }).ok;
  const canSubmitReview = validateUserOrderAction(snapshot, {
    action: "submit_review",
    rating: 5
  }).ok;

  return {
    canConfirmComplete,
    canRequestRevision,
    canRequestRefund,
    canSubmitReview,
    disabledReason: getDisabledReason(snapshot),
    primaryActionLabel: getPrimaryActionLabel(snapshot),
    helperText: getActionHelperText(snapshot, {
      canConfirmComplete,
      canRequestRevision,
      canRequestRefund,
      canSubmitReview
    })
  };
}

function validateUserOrderAction(
  snapshot: OrderLifecycleSnapshot,
  input: Pick<ApplyUserOrderActionInput, "action" | "reason" | "requestedAmountInCents" | "rating">
): { ok: true } | ApplyUserOrderActionFailure {
  if (!userOrderActions.includes(input.action)) {
    return { ok: false, reason: "不支持的订单操作。" };
  }

  if (input.action === "submit_review") {
    if (!canEvaluateOrder(snapshot)) {
      return { ok: false, reason: "订单完成后才能评价。" };
    }

    if ((snapshot.deliveryReviews ?? []).length > 0) {
      return { ok: false, reason: "当前订单已提交评价。" };
    }

    if (!Number.isInteger(input.rating) || (input.rating ?? 0) < 1 || (input.rating ?? 0) > 5) {
      return { ok: false, reason: "请选择 1 到 5 星评价。" };
    }

    return { ok: true };
  }

  if (input.action === "submit_supplement_material") {
    if (!input.reason?.trim()) {
      return { ok: false, reason: "请先填写补充资料。" };
    }
    if (!(snapshot.materialRequests ?? []).some((item) => item.status === "requested")) {
      return { ok: false, reason: "当前没有待补充资料。" };
    }
    return { ok: true };
  }

  if (snapshot.orderStatus !== "awaiting_acceptance") {
    return { ok: false, reason: getDisabledReason(snapshot) };
  }

  if (snapshot.paymentStatus !== "paid" && snapshot.paymentStatus !== "partial_refunded") {
    return { ok: false, reason: "订单尚未完成托管支付。" };
  }

  if (snapshot.qualityCheckStatus !== "passed" || snapshot.deliveries.length === 0) {
    return { ok: false, reason: "结果通过质检后才能验收。" };
  }

  if (input.action === "request_revision" || input.action === "request_refund") {
    if (!input.reason?.trim()) {
      return { ok: false, reason: "请先填写申请原因。" };
    }
  }

  if (input.action === "request_refund") {
    if (snapshot.refundStatus !== "none" && snapshot.refundStatus !== "rejected") {
      return { ok: false, reason: "退款申请处理中，暂不能重复提交。" };
    }

    const amount = input.requestedAmountInCents ?? snapshot.amountInCents;
    if (!Number.isInteger(amount) || amount <= 0 || amount > snapshot.amountInCents) {
      return { ok: false, reason: "退款金额不正确。" };
    }
  }

  return { ok: true };
}

function getDisabledReason(snapshot: OrderLifecycleSnapshot): string {
  if (snapshot.orderStatus === "pending_payment") return "完成托管支付后才能继续。";
  if (snapshot.orderStatus === "awaiting_requirement") return "提交任务需求后，平台会安排数字员工处理。";
  if (snapshot.orderStatus === "awaiting_dispatch") return "平台正在安排合适的数字员工。";
  if (snapshot.orderStatus === "assigned") return "数字员工即将开始处理。";
  if (snapshot.orderStatus === "in_progress") return "等待任务结果生成。";
  if (snapshot.orderStatus === "completed") return "订单已完成。";
  if (snapshot.orderStatus === "refund_requested" || snapshot.orderStatus === "arbitration") {
    return "退款申请处理中，暂不能重复提交。";
  }
  if (snapshot.orderStatus === "revision_requested") return "修改申请已提交，请等待处理。";
  if (snapshot.orderStatus === "closed") return "订单已关闭。";
  if (snapshot.orderStatus === "cancelled") return "订单已取消。";
  if (snapshot.orderStatus === "delivered_to_platform" || snapshot.orderStatus === "quality_checking") {
    return "结果正在质检，通过后可验收。";
  }
  if (snapshot.deliveries.length === 0) return "任务结果生成后可操作。";
  return "当前订单暂不能进行此操作。";
}

function getPrimaryActionLabel(snapshot: OrderLifecycleSnapshot): string {
  if (snapshot.orderStatus === "pending_payment") return "继续支付";
  if (snapshot.orderStatus === "awaiting_requirement") return "提交需求";
  if (snapshot.orderStatus === "awaiting_acceptance") return "确认完成";
  if (snapshot.orderStatus === "completed") return (snapshot.deliveryReviews ?? []).length > 0 ? "查看评价" : "评价交付";
  if (snapshot.orderStatus === "revision_requested") return "查看处理";
  if (snapshot.orderStatus === "refund_requested" || snapshot.orderStatus === "arbitration") return "查看处理";
  if (snapshot.orderStatus === "closed" || snapshot.orderStatus === "cancelled") return "查看记录";
  return "查看状态";
}

function getActionHelperText(
  snapshot: OrderLifecycleSnapshot,
  actions: Pick<UserOrderActionOptions, "canConfirmComplete" | "canRequestRevision" | "canRequestRefund" | "canSubmitReview">
): string {
  if (actions.canConfirmComplete || actions.canRequestRevision || actions.canRequestRefund) {
    return "任务结果已可验收，你可以确认完成，也可以申请修改或退款。";
  }
  if (actions.canSubmitReview) return "订单已完成，你可以提交评价。";
  return getDisabledReason(snapshot);
}

function mapUserActionToEvent(action: UserOrderAction): OrderLifecycleEvent {
  return action;
}
