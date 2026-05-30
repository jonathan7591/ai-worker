import { strict as assert } from "node:assert";
import type { CanonicalOrderStatus, OrderLifecycleSnapshot, RefundStatus } from "@ai-worker-market/shared";
import { createInMemoryFulfillmentRepositories } from "./fulfillment-repositories";
import {
  applyUserOrderAction,
  getUserOrderActionOptions,
  reduceUserOrderAction
} from "./user-order-action-service";

async function main(): Promise<void> {
  const statuses: CanonicalOrderStatus[] = [
    "pending_payment",
    "awaiting_requirement",
    "awaiting_dispatch",
    "assigned",
    "in_progress",
    "delivered_to_platform",
    "quality_checking",
    "awaiting_acceptance",
    "revision_requested",
    "refund_requested",
    "arbitration",
    "completed",
    "closed",
    "cancelled"
  ];

  for (const status of statuses) {
    const snapshot = makeSnapshot(status);
    const options = getUserOrderActionOptions(snapshot);
    assert.equal(options.canConfirmComplete, status === "awaiting_acceptance");
    assert.equal(options.canRequestRevision, status === "awaiting_acceptance");
    assert.equal(options.canRequestRefund, status === "awaiting_acceptance");
    assert.equal(options.canSubmitReview, status === "completed");
  }

  const completedWithRefund = reduceUserOrderAction(makeSnapshot("completed", {
    refundStatus: "requested"
  }), {
    action: "submit_review",
    actorUserId: "employer-test",
    rating: 5
  });
  assert.equal(completedWithRefund.ok, false);
  if (!completedWithRefund.ok) {
    assert.equal(completedWithRefund.reason, "订单完成后才能评价。");
  }

  const duplicateReview = reduceUserOrderAction(makeSnapshot("completed", {
    deliveryReviews: [{
      id: "review-001",
      submittedAt: "2026-05-27T09:00:00.000Z",
      actorId: "employer-test",
      rating: 5
    }]
  }), {
    action: "submit_review",
    actorUserId: "employer-test",
    rating: 5
  });
  assert.equal(duplicateReview.ok, false);
  if (!duplicateReview.ok) {
    assert.equal(duplicateReview.reason, "当前订单已提交评价。");
  }

  const review = reduceUserOrderAction(makeSnapshot("completed"), {
    action: "submit_review",
    actorUserId: "employer-test",
    rating: 4,
    comment: "结果符合预期"
  });
  assert.equal(review.ok, true);
  if (review.ok) {
    assert.equal(review.order.orderStatus, "completed");
    assert.equal(review.order.deliveryReviews?.[0]?.rating, 4);
    assert.equal(review.order.deliveryReviews?.[0]?.comment, "结果符合预期");
    assert.equal(review.order.deliveryReviews?.[0]?.actorId, "employer-test");
    assert.equal(review.order.auditLogs.at(-1)?.action, "submit_review");
  }

  for (const rating of [0, 6, 3.5]) {
    const invalidRating = reduceUserOrderAction(makeSnapshot("completed"), {
      action: "submit_review",
      actorUserId: "employer-test",
      rating
    });
    assert.equal(invalidRating.ok, false);
    if (!invalidRating.ok) {
      assert.equal(invalidRating.reason, "请选择 1 到 5 星评价。");
    }
  }

  for (const amount of [0, -1, 3901, 12.5]) {
    const result = reduceUserOrderAction(makeSnapshot("awaiting_acceptance"), {
      action: "request_refund",
      actorUserId: "employer-test",
      reason: "结果不符合需求",
      requestedAmountInCents: amount
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.reason, "退款金额不正确。");
    }
  }

  const rejectedRefund = reduceUserOrderAction(makeSnapshot("awaiting_acceptance", {
    refundStatus: "rejected"
  }), {
    action: "request_refund",
    actorUserId: "employer-test",
    reason: "补充说明后再次申请"
  });
  assert.equal(rejectedRefund.ok, true);

  for (const refundStatus of ["requested", "under_review", "platform_arbitrating", "partial_refunded"] satisfies RefundStatus[]) {
    const result = reduceUserOrderAction(makeSnapshot("awaiting_acceptance", { refundStatus }), {
      action: "request_refund",
      actorUserId: "employer-test",
      reason: "重复申请"
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.reason, "退款申请处理中，暂不能重复提交。");
    }
  }

  const fullRefundClosed = makeSnapshot("closed", {
    paymentStatus: "refunded",
    refundStatus: "refunded",
    settlementStatus: "cancelled"
  });
  const closedOptions = getUserOrderActionOptions(fullRefundClosed);
  assert.equal(closedOptions.canConfirmComplete, false);
  assert.equal(closedOptions.canRequestRevision, false);
  assert.equal(closedOptions.canRequestRefund, false);
  assert.equal(closedOptions.canSubmitReview, false);
  assert.equal(closedOptions.disabledReason, "订单已关闭。");

  const partialRefundAcceptance = makeSnapshot("awaiting_acceptance", {
    paymentStatus: "partial_refunded",
    refundStatus: "partial_refunded",
    settlementStatus: "after_sale"
  });
  const partialOptions = getUserOrderActionOptions(partialRefundAcceptance);
  assert.equal(partialOptions.canConfirmComplete, true);
  assert.equal(partialOptions.canRequestRevision, true);
  assert.equal(partialOptions.canRequestRefund, false);

  const rejectedAfterArbitration = makeSnapshot("awaiting_acceptance", {
    refundStatus: "rejected",
    refundCases: [{
      id: "refund-history",
      requestedAt: "2026-05-27T09:00:00.000Z",
      reason: "平台驳回",
      requestedAmountInCents: 3900,
      status: "rejected"
    }]
  });
  const rejectedOptions = getUserOrderActionOptions(rejectedAfterArbitration);
  assert.equal(rejectedOptions.canConfirmComplete, true);
  assert.equal(rejectedOptions.canRequestRevision, true);
  assert.equal(rejectedOptions.canRequestRefund, true);

  const supplement = reduceUserOrderAction(makeSnapshot("in_progress", {
    materialRequests: [{
      id: "material-request-001",
      requestedAt: "2026-05-27T10:00:00.000Z",
      requestedByOwnerId: "owner-test",
      message: "请补充商品规格和目标人群",
      status: "requested"
    }]
  }), {
    action: "submit_supplement_material",
    actorUserId: "employer-test",
    reason: "商品规格为 500g，目标人群是新手养猫家庭。"
  });
  assert.equal(supplement.ok, true);
  if (supplement.ok) {
    assert.equal(supplement.order.materialRequests?.[0]?.status, "answered");
    assert.equal(supplement.order.materialRequests?.[0]?.answer, "商品规格为 500g，目标人群是新手养猫家庭。");
    assert.equal(supplement.order.auditLogs.at(-1)?.action, "submit_supplement_material");
  }

  const supplementWithoutOpenRequest = reduceUserOrderAction(makeSnapshot("in_progress"), {
    action: "submit_supplement_material",
    actorUserId: "employer-test",
    reason: "补充资料"
  });
  assert.equal(supplementWithoutOpenRequest.ok, false);
  if (!supplementWithoutOpenRequest.ok) {
    assert.equal(supplementWithoutOpenRequest.reason, "当前没有待补充资料。");
  }

  const repositories = createInMemoryFulfillmentRepositories();
  const concurrentBase = makeSnapshot("awaiting_acceptance", {
    orderId: "order-concurrent",
    orderNo: "ORD-CONCURRENT"
  });
  await repositories.orders.create(concurrentBase);
  const first = await applyUserOrderAction({
    orderKey: concurrentBase.orderId,
    action: "confirm_complete",
    actorUserId: concurrentBase.employerId
  }, repositories);
  assert.equal(first.ok, true);

  const staleRefund = reduceUserOrderAction(concurrentBase, {
    action: "request_refund",
    actorUserId: concurrentBase.employerId,
    reason: "基于旧状态提交"
  });
  assert.equal(staleRefund.ok, true);
  if (staleRefund.ok) {
    await assert.rejects(
      () => repositories.orders.save(staleRefund.order, {
        previousSnapshot: concurrentBase,
        actorUserId: concurrentBase.employerId,
        action: "request_refund"
      }),
      /Order changed before save/
    );
  }
}

function makeSnapshot(
  orderStatus: CanonicalOrderStatus,
  overrides: Partial<OrderLifecycleSnapshot> = {}
): OrderLifecycleSnapshot {
  return {
    orderId: `order-${orderStatus}`,
    orderNo: `ORD-${orderStatus}`,
    employerId: "employer-test",
    ownerId: "owner-test",
    digitalWorkerId: "worker-test",
    taskProductId: "product-title",
    amountInCents: 3900,
    orderStatus,
    paymentStatus: "paid",
    workOrderStatus: orderStatus === "revision_requested" ? "revision_in_progress" : "delivered",
    qualityCheckStatus: "passed",
    refundStatus: "none",
    aftersalesStatus: orderStatus === "completed" ? "active" : "not_started",
    settlementStatus: orderStatus === "completed" ? "after_sale" : "not_settleable",
    deliveries: [{
      id: "delivery-test",
      submittedAt: "2026-05-27T09:00:00.000Z",
      summary: "结果已生成"
    }],
    revisionRequests: orderStatus === "revision_requested"
      ? [{ id: "revision-test", requestedAt: "2026-05-27T09:00:00.000Z", reason: "需要修改", status: "pending" }]
      : [],
    refundCases: orderStatus === "refund_requested"
      ? [{ id: "refund-test", requestedAt: "2026-05-27T09:00:00.000Z", reason: "退款原因", requestedAmountInCents: 3900, status: "requested" }]
      : [],
    materialRequests: [],
    auditLogs: [],
    ...overrides
  };
}

void main();
