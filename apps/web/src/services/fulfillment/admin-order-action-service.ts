import { randomUUID } from "node:crypto";
import { and, desc, eq, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  calculateSettlementAmount,
  transitionOrderSnapshot,
  type MarketplaceActorRole,
  type OrderLifecycleEvent,
  type OrderLifecycleSnapshot
} from "@ai-worker-market/shared";
import {
  auditLogEntries,
  fulfillmentOrders,
  refundCases,
  settlementRecords
} from "../../db/schema";
import { seedOrderSnapshots } from "../../db/seed-data";

export type AdminOrderAction =
  | "dispatch"
  | "quality_passed"
  | "quality_failed"
  | "start_arbitration"
  | "freeze_settlement"
  | "request_reassignment"
  | "approve_full_refund"
  | "approve_partial_refund"
  | "reject_refund"
  | "mark_settled";

export interface ApplyAdminOrderActionInput {
  orderKey: string;
  action: AdminOrderAction;
  actorUserId?: string;
  reason?: string;
  refundAmountInCents?: number;
}

export interface ApplyAdminOrderActionResult {
  ok: true;
  simulated: boolean;
  orderId: string;
  orderNo: string;
  action: AdminOrderAction;
  message: string;
  snapshot: OrderLifecycleSnapshot;
}

export interface ApplyAdminOrderActionFailure {
  ok: false;
  reason: string;
}

export type ApplyAdminOrderActionOutcome = ApplyAdminOrderActionResult | ApplyAdminOrderActionFailure;

const actionLabels: Record<AdminOrderAction, string> = {
  dispatch: "后台派单",
  quality_passed: "质检通过",
  quality_failed: "标记异常",
  start_arbitration: "平台介入",
  freeze_settlement: "冻结结算",
  request_reassignment: "改派数字员工",
  approve_full_refund: "全额退款",
  approve_partial_refund: "部分退款",
  reject_refund: "驳回退款",
  mark_settled: "标记结算"
};

export interface AdminOrderActionOption {
  action: AdminOrderAction;
  label: string;
  enabled: boolean;
  recommended: boolean;
  requiresReason: boolean;
  reasonPlaceholder: string;
  riskTone: "normal" | "warning" | "critical";
  disabledReason?: string;
}

export const adminOrderActions: AdminOrderAction[] = [
  "dispatch",
  "request_reassignment",
  "quality_failed",
  "quality_passed",
  "start_arbitration",
  "freeze_settlement",
  "approve_full_refund",
  "approve_partial_refund",
  "reject_refund",
  "mark_settled"
];

const reasonRequiredActions = new Set<AdminOrderAction>([
  "quality_failed",
  "start_arbitration",
  "freeze_settlement",
  "request_reassignment",
  "approve_full_refund",
  "approve_partial_refund",
  "reject_refund",
  "mark_settled"
]);

const criticalActions = new Set<AdminOrderAction>([
  "approve_full_refund",
  "approve_partial_refund",
  "reject_refund",
  "mark_settled"
]);

const reasonPlaceholders: Record<AdminOrderAction, string> = {
  dispatch: "可选：记录本次派单依据",
  quality_passed: "可选：记录质检通过依据",
  quality_failed: "说明质检异常点、影响范围和下一步处理",
  start_arbitration: "说明平台介入原因和需要核对的证据",
  freeze_settlement: "说明冻结结算原因和解除条件",
  request_reassignment: "说明改派原因、原执行问题和交接要求",
  approve_full_refund: "说明全额退款依据、责任归属和结算处理",
  approve_partial_refund: "说明部分退款金额依据、责任归属和结算处理",
  reject_refund: "说明驳回退款依据和已核对证据",
  mark_settled: "说明结算确认依据和风险复核结果"
};

let adminActionDb: any;

class AdminActionConflictError extends Error {
  constructor() {
    super("Admin action changed before update");
    this.name = "AdminActionConflictError";
  }
}

export async function applyAdminOrderAction(
  input: ApplyAdminOrderActionInput,
  db?: any
): Promise<ApplyAdminOrderActionOutcome> {
  const normalizedReason = normalizeReason(input.reason);
  if (isAdminActionReasonRequired(input.action) && !normalizedReason) {
    return { ok: false, reason: "请填写处理原因后再提交。" };
  }

  if (!process.env.DATABASE_URL && !db) {
    return applySeedAdminOrderAction({ ...input, reason: normalizedReason });
  }

  const queryDb = db ?? getAdminActionDb();
  const rows = await queryDb.select({
    orderId: fulfillmentOrders.orderId,
    orderNo: fulfillmentOrders.orderNo,
    snapshot: fulfillmentOrders.snapshot
  })
    .from(fulfillmentOrders)
    .where(or(eq(fulfillmentOrders.orderId, input.orderKey), eq(fulfillmentOrders.orderNo, input.orderKey)))
    .limit(1);

  const row = rows[0];
  if (!row?.snapshot) {
    return { ok: false, reason: "Order not found" };
  }

  const snapshot = row.snapshot as OrderLifecycleSnapshot;
  const latestSnapshot = await getCurrentSnapshotForAdminAction(queryDb, snapshot.orderId);
  if (!latestSnapshot) {
    return { ok: false, reason: "Order not found" };
  }

  if (hasAdminSnapshotChanged(snapshot, latestSnapshot)) {
    return { ok: false, reason: "订单状态已更新，请刷新后再操作。" };
  }

  const openRefundCaseId = needsOpenRefundCase(input.action)
    ? await getCurrentOpenRefundCaseId(queryDb, snapshot.orderId)
    : undefined;
  if (needsOpenRefundCase(input.action) && !openRefundCaseId) {
    return { ok: false, reason: "未找到待处理的退款申请。" };
  }
  const targetRefundCaseId = openRefundCaseId as string | undefined;

  if (needsSettlementRecord(input.action)) {
    const settlementId = await getCurrentSettlementId(queryDb, snapshot.orderId);
    if (!settlementId) {
      return { ok: false, reason: "未找到结算记录，请先补齐结算信息后再处理。" };
    }
  }

  const result = reduceAdminAction(latestSnapshot, input.action, {
    refundAmountInCents: input.refundAmountInCents
  });
  if (!result.ok) return result;

  const auditLogId = `audit-${Date.now()}-${randomUUID().slice(0, 8)}`;
  try {
    await queryDb.transaction(async (tx: any) => {
      await assertUpdated(tx.update(fulfillmentOrders)
        .set(mapSnapshotToOrderUpdate(result.snapshot))
        .where(and(
          eq(fulfillmentOrders.orderId, snapshot.orderId),
          eq(fulfillmentOrders.orderStatus, latestSnapshot.orderStatus),
          eq(fulfillmentOrders.paymentStatus, latestSnapshot.paymentStatus),
          eq(fulfillmentOrders.workOrderStatus, latestSnapshot.workOrderStatus),
          eq(fulfillmentOrders.qualityCheckStatus, latestSnapshot.qualityCheckStatus),
          eq(fulfillmentOrders.refundStatus, latestSnapshot.refundStatus),
          eq(fulfillmentOrders.settlementStatus, latestSnapshot.settlementStatus)
        )));

      if (input.action === "freeze_settlement") {
        await assertUpdated(tx.update(settlementRecords)
        .set({
          status: "blocked",
          blockedReason: normalizedReason || "平台手动冻结结算",
          updatedAt: new Date()
        })
          .where(and(
            eq(settlementRecords.orderId, latestSnapshot.orderId),
            eq(settlementRecords.status, latestSnapshot.settlementStatus)
          )));
      }

      if (input.action === "approve_full_refund" || input.action === "approve_partial_refund") {
        const refundAmountInCents = input.action === "approve_full_refund"
          ? snapshot.amountInCents
          : Math.max(1, Math.min(input.refundAmountInCents ?? 0, snapshot.amountInCents - 1));
        const settlement = calculateSettlementAmount({
          grossAmountInCents: snapshot.amountInCents,
          refundAmountInCents
        });
        await assertUpdated(tx.update(settlementRecords)
        .set({
          refundAmountCents: refundAmountInCents,
          platformFeeCents: settlement.platformFeeInCents,
          ownerIncomeCents: settlement.ownerAmountInCents,
          status: result.snapshot.settlementStatus,
          blockedReason: normalizedReason ?? null,
          updatedAt: new Date()
        })
          .where(and(
            eq(settlementRecords.orderId, latestSnapshot.orderId),
            eq(settlementRecords.status, latestSnapshot.settlementStatus)
          )));

        await assertUpdated(tx.update(refundCases)
        .set({
          approvedAmountCents: refundAmountInCents,
          status: input.action === "approve_full_refund" ? "refunded" : "partial_refunded",
          updatedAt: new Date()
        })
          .where(and(
            eq(refundCases.orderId, latestSnapshot.orderId),
            eq(refundCases.refundCaseId, targetRefundCaseId ?? ""),
            or(eq(refundCases.status, "requested"), eq(refundCases.status, "platform_arbitrating"))
          )));
      }

      if (input.action === "reject_refund") {
        await assertUpdated(tx.update(settlementRecords)
        .set({
          status: result.snapshot.settlementStatus,
          blockedReason: null,
          updatedAt: new Date()
        })
          .where(and(
            eq(settlementRecords.orderId, latestSnapshot.orderId),
            eq(settlementRecords.status, latestSnapshot.settlementStatus)
          )));

        await assertUpdated(tx.update(refundCases)
        .set({
          status: "rejected",
          updatedAt: new Date()
        })
          .where(and(
            eq(refundCases.orderId, latestSnapshot.orderId),
            eq(refundCases.refundCaseId, targetRefundCaseId ?? ""),
            or(eq(refundCases.status, "requested"), eq(refundCases.status, "platform_arbitrating"))
          )));
      }

      if (input.action === "mark_settled") {
        await assertUpdated(tx.update(settlementRecords)
        .set({
          status: result.snapshot.settlementStatus,
          blockedReason: null,
          settledAt: new Date(),
          updatedAt: new Date()
        })
          .where(and(
            eq(settlementRecords.orderId, latestSnapshot.orderId),
            or(eq(settlementRecords.status, "settleable"), eq(settlementRecords.status, "after_sale"))
          )));
      }

      await tx.insert(auditLogEntries).values({
      auditLogId,
      orderId: latestSnapshot.orderId,
      actorUserId: input.actorUserId ?? "user-admin-001",
      actorRole: getActorRoleForAction(input.action),
      action: input.action,
      beforeState: summarizeSnapshot(latestSnapshot),
      afterState: summarizeSnapshot(result.snapshot),
      reason: normalizedReason || actionLabels[input.action]
      });
    });
  } catch (error) {
    if (error instanceof AdminActionConflictError) {
      return { ok: false, reason: "订单状态已更新，请刷新后再操作。" };
    }
    throw error;
  }

  return {
    ok: true,
    simulated: false,
    orderId: result.snapshot.orderId,
    orderNo: result.snapshot.orderNo,
    action: input.action,
    message: `${actionLabels[input.action]}已处理`,
    snapshot: result.snapshot
  };
}

export function reduceAdminAction(
  snapshot: OrderLifecycleSnapshot,
  action: AdminOrderAction,
  options: { refundAmountInCents?: number } = {}
): ApplyAdminOrderActionOutcome {
  if (action === "dispatch") {
    if (!["awaiting_dispatch", "in_progress"].includes(snapshot.orderStatus)) {
      return { ok: false, reason: "当前订单状态不支持后台派单" };
    }

    if (snapshot.refundStatus !== "none" && snapshot.refundStatus !== "rejected") {
      return { ok: false, reason: "退款处理中的订单不支持后台派单" };
    }

    if (!["awaiting_dispatch", "reassignment_pending", "in_progress"].includes(snapshot.workOrderStatus)) {
      return { ok: false, reason: "当前工单状态不支持后台派单" };
    }

    const externalRunId = snapshot.externalRunId ?? `run-admin-${Date.now()}`;
    return {
      ok: true,
      simulated: false,
      orderId: snapshot.orderId,
      orderNo: snapshot.orderNo,
      action,
      message: "后台派单已处理",
      snapshot: {
        ...snapshot,
        orderStatus: "assigned",
        workOrderStatus: "assigned",
        ownerId: snapshot.ownerId ?? "official-owner",
        digitalWorkerId: snapshot.digitalWorkerId ?? "dw-official-copy-001",
        externalRunId
      }
    };
  }

  if (action === "freeze_settlement") {
    if (snapshot.settlementStatus === "settled" || snapshot.settlementStatus === "cancelled") {
      return { ok: false, reason: "当前结算状态不可冻结" };
    }

    return {
      ok: true,
      simulated: false,
      orderId: snapshot.orderId,
      orderNo: snapshot.orderNo,
      action,
      message: "结算已冻结",
      snapshot: {
        ...snapshot,
        settlementStatus: "blocked"
      }
    };
  }

  if (action === "request_reassignment") {
    if (!["assigned", "in_progress", "delivered_to_platform", "quality_checking", "awaiting_acceptance"].includes(snapshot.orderStatus)) {
      return { ok: false, reason: "当前订单状态不支持改派" };
    }

    if (snapshot.refundStatus !== "none" && snapshot.refundStatus !== "rejected") {
      return { ok: false, reason: "退款处理中的订单不支持改派" };
    }

    if (!["assigned", "accepted", "in_progress", "delivered"].includes(snapshot.workOrderStatus)) {
      return { ok: false, reason: "当前工单状态不支持改派" };
    }

    return {
      ok: true,
      simulated: false,
      orderId: snapshot.orderId,
      orderNo: snapshot.orderNo,
      action,
      message: "已标记为待改派",
      snapshot: {
        ...snapshot,
        orderStatus: "awaiting_dispatch",
        workOrderStatus: "reassignment_pending",
        settlementStatus: "blocked"
      }
    };
  }

  if (action === "approve_partial_refund") {
    const amount = options.refundAmountInCents;
    if (!Number.isInteger(amount) || (amount ?? 0) <= 0 || (amount ?? 0) >= snapshot.amountInCents) {
      return { ok: false, reason: "部分退款金额必须大于 0 且小于订单金额" };
    }
  }

  if (action === "mark_settled" && snapshot.settlementStatus !== "settleable" && snapshot.settlementStatus !== "after_sale") {
    return { ok: false, reason: "当前结算状态不可标记结算" };
  }

  const event = mapActionToEvent(action);
  const actorRole = getActorRoleForAction(action);
  const transition = transitionOrderSnapshot(snapshot, event, actorRole);
  if (!transition.ok) {
    return { ok: false, reason: formatAdminActionFailureReason(action, transition.reason) };
  }

  return {
    ok: true,
    simulated: false,
    orderId: transition.snapshot.orderId,
    orderNo: transition.snapshot.orderNo,
    action,
    message: `${actionLabels[action]}已处理`,
    snapshot: transition.snapshot
  };
}

export function getAdminOrderActionOptions(
  snapshot: OrderLifecycleSnapshot
): AdminOrderActionOption[] {
  return adminOrderActions.map((action) => {
    const result = reduceAdminAction(snapshot, action, {
      refundAmountInCents: getDefaultPartialRefundAmount(snapshot.amountInCents)
    });
    return {
      action,
      label: actionLabels[action],
      enabled: result.ok,
      recommended: action === getRecommendedAdminAction(snapshot),
      requiresReason: isAdminActionReasonRequired(action),
      reasonPlaceholder: reasonPlaceholders[action],
      riskTone: getAdminActionRiskTone(action),
      disabledReason: result.ok ? undefined : result.reason
    };
  });
}

export function isAdminActionReasonRequired(action: AdminOrderAction): boolean {
  return reasonRequiredActions.has(action);
}

export function getDefaultPartialRefundAmount(amountInCents: number): number {
  return Math.max(1, Math.floor(amountInCents / 2));
}

function applySeedAdminOrderAction(input: ApplyAdminOrderActionInput): ApplyAdminOrderActionOutcome {
  const snapshot = seedOrderSnapshots.find((item) => item.orderId === input.orderKey || item.orderNo === input.orderKey);
  if (!snapshot) {
    return { ok: false, reason: "Order not found" };
  }

  const result = reduceAdminAction(snapshot, input.action, {
    refundAmountInCents: input.refundAmountInCents
  });
  if (!result.ok) return result;

  return {
    ...result,
    simulated: true,
    message: `${result.message}（预览模式未写入数据库）`
  };
}

async function getCurrentSnapshotForAdminAction(db: any, orderId: string): Promise<OrderLifecycleSnapshot | undefined> {
  const rows = await db.select({
    snapshot: fulfillmentOrders.snapshot
  })
    .from(fulfillmentOrders)
    .where(eq(fulfillmentOrders.orderId, orderId))
    .limit(1);

  return rows[0]?.snapshot as OrderLifecycleSnapshot | undefined;
}

async function getCurrentOpenRefundCaseId(db: any, orderId: string): Promise<string | undefined> {
  const rows = await db.select({
    refundCaseId: refundCases.refundCaseId
  })
    .from(refundCases)
    .where(and(
      eq(refundCases.orderId, orderId),
      or(eq(refundCases.status, "requested"), eq(refundCases.status, "platform_arbitrating"))
    ))
    .orderBy(desc(refundCases.createdAt), desc(refundCases.refundCaseId))
    .limit(1);

  return rows[0]?.refundCaseId ? String(rows[0].refundCaseId) : undefined;
}

async function getCurrentSettlementId(db: any, orderId: string): Promise<string | undefined> {
  const rows = await db.select({
    settlementId: settlementRecords.settlementId
  })
    .from(settlementRecords)
    .where(eq(settlementRecords.orderId, orderId))
    .limit(1);

  return rows[0]?.settlementId ? String(rows[0].settlementId) : undefined;
}

function needsOpenRefundCase(action: AdminOrderAction): boolean {
  return action === "approve_full_refund" || action === "approve_partial_refund" || action === "reject_refund";
}

function needsSettlementRecord(action: AdminOrderAction): boolean {
  return (
    action === "freeze_settlement" ||
    action === "approve_full_refund" ||
    action === "approve_partial_refund" ||
    action === "reject_refund" ||
    action === "mark_settled"
  );
}

function normalizeReason(reason: string | undefined): string | undefined {
  const trimmed = reason?.trim();
  return trimmed ? trimmed : undefined;
}

function hasAdminSnapshotChanged(
  previous: OrderLifecycleSnapshot,
  current: OrderLifecycleSnapshot
): boolean {
  return (
    previous.orderStatus !== current.orderStatus ||
    previous.paymentStatus !== current.paymentStatus ||
    previous.workOrderStatus !== current.workOrderStatus ||
    previous.qualityCheckStatus !== current.qualityCheckStatus ||
    previous.refundStatus !== current.refundStatus ||
    previous.aftersalesStatus !== current.aftersalesStatus ||
    previous.settlementStatus !== current.settlementStatus ||
    previous.deliveries.length !== current.deliveries.length ||
    previous.refundCases.length !== current.refundCases.length ||
    previous.revisionRequests.length !== current.revisionRequests.length
  );
}

function getAdminActionRiskTone(action: AdminOrderAction): "normal" | "warning" | "critical" {
  if (criticalActions.has(action)) return "critical";
  if (isAdminActionReasonRequired(action)) return "warning";
  return "normal";
}

function mapActionToEvent(action: AdminOrderAction): OrderLifecycleEvent {
  if (action === "dispatch") return "dispatch";
  if (action === "quality_passed") return "quality_passed";
  if (action === "quality_failed") return "quality_failed";
  if (action === "start_arbitration") return "start_arbitration";
  if (action === "approve_full_refund") return "approve_full_refund";
  if (action === "approve_partial_refund") return "approve_partial_refund";
  if (action === "reject_refund") return "reject_refund";
  if (action === "mark_settled") return "mark_settled";
  throw new Error(`Unsupported state-machine action: ${action}`);
}

function getActorRoleForAction(action: AdminOrderAction): MarketplaceActorRole {
  return action === "mark_settled" ? "admin" : "operator";
}

function formatAdminActionFailureReason(action: AdminOrderAction, reason: string): string {
  if (reason.startsWith("Invalid order transition")) {
    return `当前订单状态不支持${actionLabels[action]}`;
  }

  return reason;
}

function getRecommendedAdminAction(snapshot: OrderLifecycleSnapshot): AdminOrderAction | undefined {
  if (snapshot.orderStatus === "awaiting_dispatch") return "dispatch";
  if (snapshot.orderStatus === "refund_requested") return "start_arbitration";
  if (snapshot.orderStatus === "arbitration") return "approve_full_refund";
  if (snapshot.orderStatus === "completed") return "mark_settled";
  if (snapshot.qualityCheckStatus === "pending" && ["delivered_to_platform", "quality_checking"].includes(snapshot.orderStatus)) {
    return "quality_passed";
  }
  if (["assigned", "in_progress"].includes(snapshot.orderStatus)) return "request_reassignment";
  return undefined;
}

function getAdminActionDb(): any {
  if (!adminActionDb) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to apply admin order actions.");
    }
    const pool = mysql.createPool(databaseUrl);
    adminActionDb = drizzle(pool, { mode: "default" });
  }

  return adminActionDb;
}

function mapSnapshotToOrderUpdate(snapshot: OrderLifecycleSnapshot): Record<string, unknown> {
  return {
    orderStatus: snapshot.orderStatus,
    paymentStatus: snapshot.paymentStatus,
    workOrderStatus: snapshot.workOrderStatus,
    qualityCheckStatus: snapshot.qualityCheckStatus,
    refundStatus: snapshot.refundStatus,
    aftersalesStatus: snapshot.aftersalesStatus,
    settlementStatus: snapshot.settlementStatus,
    snapshot,
    updatedAt: new Date()
  };
}

function summarizeSnapshot(snapshot: OrderLifecycleSnapshot): Record<string, string> {
  return {
    orderStatus: snapshot.orderStatus,
    paymentStatus: snapshot.paymentStatus,
    workOrderStatus: snapshot.workOrderStatus,
    qualityCheckStatus: snapshot.qualityCheckStatus,
    refundStatus: snapshot.refundStatus,
    settlementStatus: snapshot.settlementStatus
  };
}

async function assertUpdated(resultPromise: Promise<unknown>): Promise<void> {
  const result = await resultPromise;
  if (!didAffectRows(result)) {
    throw new AdminActionConflictError();
  }
}

function didAffectRows(result: unknown): boolean {
  if (typeof result !== "object" || result === null) return true;
  const maybe = result as {
    affectedRows?: number;
    rowsAffected?: number;
    rowCount?: number;
    changedRows?: number;
  };
  const affectedRows = maybe.affectedRows ?? maybe.rowsAffected ?? maybe.rowCount ?? maybe.changedRows;
  return affectedRows === undefined || affectedRows > 0;
}
