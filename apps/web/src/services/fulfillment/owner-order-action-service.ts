import { randomUUID } from "node:crypto";
import type { OrderLifecycleEvent, OrderLifecycleSnapshot } from "@ai-worker-market/shared";
import type { FulfillmentRepositories } from "./fulfillment-repositories";
import { OrderConflictError } from "./fulfillment-repositories";
import { createDefaultFulfillmentRepositories } from "./dispatch-orchestrator";
import { seedOrderSnapshots } from "../../db/seed-data";

export type OwnerOrderAction = "request_more_material" | "submit_delivery" | "respond_refund";

export interface ApplyOwnerOrderActionInput {
  ownerId: string;
  orderKey: string;
  actorUserId?: string;
  action: OwnerOrderAction;
  message?: string;
  now?: Date;
}

export type ApplyOwnerOrderActionOutcome =
  | { ok: true; order: OrderLifecycleSnapshot; message: string }
  | { ok: false; reason: string };

export const ownerOrderActions: OwnerOrderAction[] = ["request_more_material", "submit_delivery", "respond_refund"];

export async function applyOwnerOrderAction(
  input: ApplyOwnerOrderActionInput,
  repositories?: FulfillmentRepositories
): Promise<ApplyOwnerOrderActionOutcome> {
  const seedMode = !repositories && !process.env.DATABASE_URL;
  const activeRepositories = repositories ?? (seedMode ? undefined : createDefaultFulfillmentRepositories());
  const snapshot = seedMode
    ? seedOrderSnapshots.find((item) => item.orderId === input.orderKey || item.orderNo === input.orderKey) ?? null
    : (await activeRepositories!.orders.getById(input.orderKey))
      ?? (await activeRepositories!.orders.getByOrderNo(input.orderKey));

  if (!snapshot || snapshot.ownerId !== input.ownerId) {
    return { ok: false, reason: "任务不存在或你无权操作。" };
  }

  const result = reduceOwnerOrderAction(snapshot, input);
  if (!result.ok) return result;

  if (!seedMode) {
    try {
      await activeRepositories!.orders.save(result.order, {
        previousSnapshot: snapshot,
        actorUserId: input.actorUserId ?? input.ownerId,
        action: getLifecycleEventForOwnerAction(input.action)
      });
    } catch (error) {
      if (error instanceof OrderConflictError) {
        return { ok: false, reason: "任务状态已更新，请刷新后再操作。" };
      }
      throw error;
    }
  }

  return result;
}

function getLifecycleEventForOwnerAction(action: OwnerOrderAction): OrderLifecycleEvent {
  if (action === "respond_refund") return "request_refund";
  return action;
}

export function reduceOwnerOrderAction(
  snapshot: OrderLifecycleSnapshot,
  input: Pick<ApplyOwnerOrderActionInput, "ownerId" | "actorUserId" | "action" | "message" | "now">
): ApplyOwnerOrderActionOutcome {
  if (!ownerOrderActions.includes(input.action)) {
    return { ok: false, reason: "不支持的任务操作。" };
  }

  if (snapshot.ownerId !== input.ownerId) {
    return { ok: false, reason: "任务不存在或你无权操作。" };
  }

  if (input.action === "submit_delivery") {
    return reduceSubmitDelivery(snapshot, input);
  }

  if (input.action === "respond_refund") {
    return reduceRefundResponse(snapshot, input);
  }

  return reduceMaterialRequest(snapshot, input);
}

function reduceMaterialRequest(
  snapshot: OrderLifecycleSnapshot,
  input: Pick<ApplyOwnerOrderActionInput, "ownerId" | "actorUserId" | "message" | "now">
): ApplyOwnerOrderActionOutcome {
  const message = input.message?.trim();
  if (!message) return { ok: false, reason: "请填写需要补充的资料。" };

  if ((snapshot.materialRequests ?? []).some((item) => item.status === "requested")) {
    return { ok: false, reason: "已有待补充资料，请等待雇主回复。" };
  }

  if (!["assigned", "in_progress", "delivered_to_platform", "quality_checking", "revision_requested"].includes(snapshot.orderStatus)) {
    return { ok: false, reason: "当前任务状态暂不能请求补充资料。" };
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const requestId = `material-${Date.now()}-${randomUUID().slice(0, 8)}`;
  const auditId = `audit-${Date.now()}-${randomUUID().slice(0, 8)}`;

  return {
    ok: true,
    message: "补充资料请求已发送。",
    order: {
      ...snapshot,
      materialRequests: [
        ...(snapshot.materialRequests ?? []),
        {
          id: requestId,
          requestedAt: nowIso,
          requestedByOwnerId: input.ownerId,
          message,
          status: "requested"
        }
      ],
      auditLogs: [
        ...snapshot.auditLogs,
        {
          id: auditId,
          actorRole: "owner",
          actorId: input.actorUserId ?? input.ownerId,
          action: "request_more_material",
          fromStatus: snapshot.orderStatus,
          toStatus: snapshot.orderStatus,
          reason: message,
          createdAt: nowIso
        }
      ]
    }
  };
}

function reduceSubmitDelivery(
  snapshot: OrderLifecycleSnapshot,
  input: Pick<ApplyOwnerOrderActionInput, "ownerId" | "actorUserId" | "message" | "now">
): ApplyOwnerOrderActionOutcome {
  const message = input.message?.trim();
  if (!message) return { ok: false, reason: "请填写交付结果。" };

  if (!["assigned", "in_progress", "revision_requested"].includes(snapshot.orderStatus)) {
    return { ok: false, reason: "当前任务状态暂不能提交交付结果。" };
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const deliveryId = `delivery-${Date.now()}-${randomUUID().slice(0, 8)}`;
  const auditId = `audit-${Date.now()}-${randomUUID().slice(0, 8)}`;
  const summary = getDeliverySummary(message);

  return {
    ok: true,
    message: "交付结果已提交，等待平台质检。",
    order: {
      ...snapshot,
      orderStatus: "delivered_to_platform",
      workOrderStatus: "delivered",
      qualityCheckStatus: "pending",
      revisionRequests: snapshot.revisionRequests.map((revision) =>
        revision.status === "pending" || revision.status === "in_progress"
          ? { ...revision, status: "redelivered" as const }
          : revision
      ),
      deliveries: [
        ...snapshot.deliveries,
        {
          id: deliveryId,
          submittedAt: nowIso,
          summary,
          text: message,
          isRevisionDelivery: snapshot.orderStatus === "revision_requested" ? true : undefined
        }
      ],
      auditLogs: [
        ...snapshot.auditLogs,
        {
          id: auditId,
          actorRole: "owner",
          actorId: input.actorUserId ?? input.ownerId,
          action: "submit_delivery",
          fromStatus: snapshot.orderStatus,
          toStatus: "delivered_to_platform",
          reason: summary,
          createdAt: nowIso
        }
      ]
    }
  };
}

function reduceRefundResponse(
  snapshot: OrderLifecycleSnapshot,
  input: Pick<ApplyOwnerOrderActionInput, "ownerId" | "actorUserId" | "message" | "now">
): ApplyOwnerOrderActionOutcome {
  const message = input.message?.trim();
  if (!message) return { ok: false, reason: "请填写退款说明。" };

  if (!["requested", "under_review", "owner_responding", "platform_arbitrating"].includes(snapshot.refundStatus)) {
    return { ok: false, reason: "当前任务没有待处理退款申请。" };
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const auditId = `audit-${Date.now()}-${randomUUID().slice(0, 8)}`;

  return {
    ok: true,
    message: "退款说明已提交，等待平台处理。",
    order: {
      ...snapshot,
      refundStatus: "owner_responding",
      settlementStatus: "blocked",
      auditLogs: [
        ...snapshot.auditLogs,
        {
          id: auditId,
          actorRole: "owner",
          actorId: input.actorUserId ?? input.ownerId,
          action: "request_refund",
          fromStatus: snapshot.orderStatus,
          toStatus: snapshot.orderStatus,
          reason: `Owner 退款说明：${message}`,
          createdAt: nowIso
        }
      ]
    }
  };
}

function getDeliverySummary(message: string): string {
  const firstLine = message.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
  return (firstLine ?? message).slice(0, 120);
}
