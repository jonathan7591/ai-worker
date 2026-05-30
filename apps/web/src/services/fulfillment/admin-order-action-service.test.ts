import {
  applyAdminOrderAction,
  getAdminOrderActionOptions,
  isAdminActionReasonRequired,
  reduceAdminAction
} from "./admin-order-action-service";
import { seedOrderSnapshots } from "../../db/seed-data";
import type { OrderLifecycleSnapshot } from "@ai-worker-market/shared";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  const delivered = seedOrderSnapshots.find((order) => order.orderId === "order-seed-002");
  if (!delivered) throw new Error("Missing seed order");
  const refundRequested = seedOrderSnapshots.find((order) => order.orderId === "order-seed-003");
  if (!refundRequested) throw new Error("Missing refund seed order");

  const qualityPassed = reduceAdminAction(delivered, "quality_passed");
  equal(qualityPassed.ok, true);
  if (qualityPassed.ok) {
    equal(qualityPassed.snapshot.orderStatus, "awaiting_acceptance");
    equal(qualityPassed.snapshot.qualityCheckStatus, "passed");
  }

  const reassignment = reduceAdminAction(delivered, "request_reassignment");
  equal(reassignment.ok, true);
  if (reassignment.ok) {
    equal(reassignment.snapshot.orderStatus, "awaiting_dispatch");
    equal(reassignment.snapshot.workOrderStatus, "reassignment_pending");
    equal(reassignment.snapshot.settlementStatus, "blocked");
  }

  const dispatchReady: OrderLifecycleSnapshot = {
    ...delivered,
    orderId: "order-test-dispatch-ready",
    orderNo: "ORD-TEST-DISPATCH-READY",
    orderStatus: "awaiting_dispatch",
    workOrderStatus: "awaiting_dispatch",
    ownerId: undefined,
    digitalWorkerId: undefined,
    externalRunId: undefined,
    deliveries: []
  };
  const dispatched = reduceAdminAction(dispatchReady, "dispatch");
  equal(dispatched.ok, true);
  if (dispatched.ok) {
    equal(dispatched.snapshot.orderStatus, "assigned");
    equal(dispatched.snapshot.workOrderStatus, "assigned");
    equal(dispatched.snapshot.ownerId, "official-owner");
    equal(dispatched.snapshot.digitalWorkerId, "dw-official-copy-001");
    equal(Boolean(dispatched.snapshot.externalRunId), true);
  }

  const arbitration = await applyAdminOrderAction({
    orderKey: "ORD-260526-0995",
    action: "start_arbitration",
    reason: "测试平台介入"
  });
  equal(arbitration.ok, true);
  if (arbitration.ok) {
    equal(arbitration.simulated, true);
    equal(arbitration.snapshot.orderStatus, "arbitration");
    equal(arbitration.snapshot.refundStatus, "platform_arbitrating");
    equal(JSON.stringify(arbitration).includes("task-token"), false);
  }

  const invalid = reduceAdminAction(delivered, "start_arbitration");
  equal(invalid.ok, false);

  const invalidDispatch = reduceAdminAction(delivered, "dispatch");
  equal(invalidDispatch.ok, false);

  const missingReason = await applyAdminOrderAction({
    orderKey: "ORD-260526-0995",
    action: "start_arbitration",
    reason: "   "
  });
  equal(missingReason.ok, false);
  if (!missingReason.ok) {
    equal(missingReason.reason, "请填写处理原因后再提交。");
  }

  const optionalQualityPassed = await applyAdminOrderAction({
    orderKey: "ORD-260526-1019",
    action: "quality_passed"
  });
  equal(optionalQualityPassed.ok, true);

  const fullRefund = reduceAdminAction(refundRequested, "approve_full_refund");
  equal(fullRefund.ok, true);
  if (fullRefund.ok) {
    equal(fullRefund.snapshot.orderStatus, "closed");
    equal(fullRefund.snapshot.paymentStatus, "refunded");
    equal(fullRefund.snapshot.refundStatus, "refunded");
    equal(fullRefund.snapshot.settlementStatus, "cancelled");
  }

  const partialRefund = reduceAdminAction(refundRequested, "approve_partial_refund", {
    refundAmountInCents: 5000
  });
  equal(partialRefund.ok, true);
  if (partialRefund.ok) {
    equal(partialRefund.snapshot.orderStatus, "awaiting_acceptance");
    equal(partialRefund.snapshot.paymentStatus, "partial_refunded");
    equal(partialRefund.snapshot.refundStatus, "partial_refunded");
    equal(partialRefund.snapshot.settlementStatus, "after_sale");
  }

  const zeroPartialRefund = reduceAdminAction(refundRequested, "approve_partial_refund", {
    refundAmountInCents: 0
  });
  equal(zeroPartialRefund.ok, false);

  const fullAmountPartialRefund = reduceAdminAction(refundRequested, "approve_partial_refund", {
    refundAmountInCents: refundRequested.amountInCents
  });
  equal(fullAmountPartialRefund.ok, false);

  const rejectRefund = reduceAdminAction(refundRequested, "reject_refund");
  equal(rejectRefund.ok, true);
  if (rejectRefund.ok) {
    equal(rejectRefund.snapshot.orderStatus, "awaiting_acceptance");
    equal(rejectRefund.snapshot.refundStatus, "rejected");
    equal(rejectRefund.snapshot.settlementStatus, "not_settleable");
  }

  const completed: OrderLifecycleSnapshot = {
    ...delivered,
    orderId: "order-test-completed",
    orderNo: "ORD-TEST-COMPLETED",
    orderStatus: "completed",
    paymentStatus: "paid",
    workOrderStatus: "delivered",
    qualityCheckStatus: "passed",
    refundStatus: "none",
    aftersalesStatus: "expired",
    settlementStatus: "settleable"
  };
  const settled = reduceAdminAction(completed, "mark_settled");
  equal(settled.ok, true);
  if (settled.ok) {
    equal(settled.snapshot.orderStatus, "completed");
    equal(settled.snapshot.settlementStatus, "settled");
  }

  const blockedReassignment: OrderLifecycleSnapshot = {
    ...refundRequested,
    workOrderStatus: "delivered"
  };
  const invalidReassignment = reduceAdminAction(blockedReassignment, "request_reassignment");
  equal(invalidReassignment.ok, false);

  const refundOptions = getAdminOrderActionOptions(refundRequested);
  const refundRecommended = refundOptions.find((item) => item.recommended);
  equal(refundRecommended?.action, "start_arbitration");
  equal(refundOptions.find((item) => item.action === "request_reassignment")?.enabled, false);
  equal(refundOptions.find((item) => item.action === "approve_partial_refund")?.enabled, true);
  equal(refundOptions.find((item) => item.action === "approve_partial_refund")?.requiresReason, true);
  equal(refundOptions.find((item) => item.action === "approve_partial_refund")?.riskTone, "critical");
  equal(Boolean(refundOptions.find((item) => item.action === "approve_partial_refund")?.reasonPlaceholder), true);

  const deliveredOptions = getAdminOrderActionOptions(delivered);
  equal(deliveredOptions.find((item) => item.action === "quality_passed")?.enabled, true);
  equal(deliveredOptions.find((item) => item.action === "quality_passed")?.requiresReason, false);
  equal(deliveredOptions.find((item) => item.action === "approve_full_refund")?.enabled, false);

  const completedOptions = getAdminOrderActionOptions(completed);
  equal(completedOptions.find((item) => item.action === "mark_settled")?.enabled, true);
  equal(completedOptions.find((item) => item.recommended)?.action, "mark_settled");

  const missing = await applyAdminOrderAction({
    orderKey: "ORD-NOT-FOUND",
    action: "quality_passed"
  });
  equal(missing.ok, false);

  const dbMissing = await applyAdminOrderAction({
    orderKey: "ORD-NOT-FOUND",
    action: "quality_passed"
  }, createAdminActionFakeDb([
    []
  ]));
  equal(dbMissing.ok, false);
  if (!dbMissing.ok) {
    equal(dbMissing.reason, "Order not found");
  }

  const changedSnapshot: OrderLifecycleSnapshot = {
    ...delivered,
    orderStatus: "awaiting_acceptance",
    qualityCheckStatus: "passed"
  };
  const staleAction = await applyAdminOrderAction({
    orderKey: delivered.orderNo,
    action: "quality_passed"
  }, createAdminActionFakeDb([
    [{ orderId: delivered.orderId, orderNo: delivered.orderNo, snapshot: delivered }],
    [{ snapshot: changedSnapshot }]
  ]));
  equal(staleAction.ok, false);
  if (!staleAction.ok) {
    equal(staleAction.reason, "订单状态已更新，请刷新后再操作。");
  }

  const noOpenRefund = await applyAdminOrderAction({
    orderKey: refundRequested.orderNo,
    action: "approve_full_refund",
    reason: "测试全额退款"
  }, createAdminActionFakeDb([
    [{ orderId: refundRequested.orderId, orderNo: refundRequested.orderNo, snapshot: refundRequested }],
    [{ snapshot: refundRequested }],
    []
  ]));
  equal(noOpenRefund.ok, false);
  if (!noOpenRefund.ok) {
    equal(noOpenRefund.reason, "未找到待处理的退款申请。");
  }

  const noSettlement = await applyAdminOrderAction({
    orderKey: delivered.orderNo,
    action: "freeze_settlement",
    reason: "测试冻结结算"
  }, createAdminActionFakeDb([
    [{ orderId: delivered.orderId, orderNo: delivered.orderNo, snapshot: delivered }],
    [{ snapshot: delivered }],
    []
  ]));
  equal(noSettlement.ok, false);
  if (!noSettlement.ok) {
    equal(noSettlement.reason, "未找到结算记录，请先补齐结算信息后再处理。");
  }

  const staleDuringUpdate = await applyAdminOrderAction({
    orderKey: delivered.orderNo,
    action: "quality_passed"
  }, createAdminActionFakeDb([
    [{ orderId: delivered.orderId, orderNo: delivered.orderNo, snapshot: delivered }],
    [{ snapshot: delivered }]
  ], { updateResults: [{ affectedRows: 0 }] }));
  equal(staleDuringUpdate.ok, false);
  if (!staleDuringUpdate.ok) {
    equal(staleDuringUpdate.reason, "订单状态已更新，请刷新后再操作。");
  }

  const persistedDispatch = await applyAdminOrderAction({
    orderKey: dispatchReady.orderNo,
    action: "dispatch",
    actorUserId: "user-admin-001"
  }, createAdminActionFakeDb([
    [{ orderId: dispatchReady.orderId, orderNo: dispatchReady.orderNo, snapshot: dispatchReady }],
    [{ snapshot: dispatchReady }]
  ]));
  equal(persistedDispatch.ok, true);
  if (persistedDispatch.ok) {
    equal(persistedDispatch.action, "dispatch");
    equal(persistedDispatch.snapshot.orderStatus, "assigned");
  }

  const refundCaseChanged = await applyAdminOrderAction({
    orderKey: refundRequested.orderNo,
    action: "reject_refund",
    reason: "测试驳回退款"
  }, createAdminActionFakeDb([
    [{ orderId: refundRequested.orderId, orderNo: refundRequested.orderNo, snapshot: refundRequested }],
    [{ snapshot: refundRequested }],
    [{ refundCaseId: "refund-open-001" }],
    [{ settlementId: "settlement-001" }]
  ], {
    updateResults: [
      { affectedRows: 1 },
      { affectedRows: 1 },
      { affectedRows: 0 }
    ]
  }));
  equal(refundCaseChanged.ok, false);
  if (!refundCaseChanged.ok) {
    equal(refundCaseChanged.reason, "订单状态已更新，请刷新后再操作。");
  }

  equal(isAdminActionReasonRequired("mark_settled"), true);
  equal(isAdminActionReasonRequired("quality_passed"), false);
}

function createAdminActionFakeDb(
  selectResponses: Array<Array<Record<string, unknown>>>,
  options: { updateResults?: Array<Record<string, unknown>> } = {}
) {
  const inserts: unknown[] = [];
  return {
    select(_selection: Record<string, unknown>) {
      return {
        from(_table: unknown) {
          const result = {
            where(_condition: unknown) {
              return {
                orderBy(..._columns: unknown[]) {
                  return {
                    async limit(_limit: number) {
                      return selectResponses.shift() ?? [];
                    }
                  };
                },
                async limit(_limit: number) {
                  return selectResponses.shift() ?? [];
                }
              };
            }
          };
          return result;
        }
      };
    },
    update(_table: unknown) {
      return {
        set(_values: Record<string, unknown>) {
          return {
            async where(_condition: unknown) {
              return options.updateResults?.shift() ?? { affectedRows: 1 };
            }
          };
        }
      };
    },
    insert(_table: unknown) {
      return {
        async values(value: Record<string, unknown>) {
          inserts.push(value);
        }
      };
    },
    async transaction(callback?: (tx: any) => Promise<unknown>) {
      if (!callback) throw new Error("Transaction should not run for guard-failure tests");
      return callback(this);
    }
  };
}

void main();
