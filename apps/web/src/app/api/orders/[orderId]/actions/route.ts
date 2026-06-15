import { NextResponse } from "next/server";
import {
  applyRuntimeAdminOrderAction,
  applyUserOrderAction,
  getDispatchOrderByKey,
  mapUserOrderDetail
} from "../../../../../services/fulfillment/dispatch-orchestrator";
import {
  adminOrderActions,
  applyAdminOrderAction,
  type AdminOrderAction
} from "../../../../../services/fulfillment/admin-order-action-service";
import {
  userOrderActions,
  type UserOrderAction
} from "../../../../../services/fulfillment/user-order-action-service";
import { getCurrentUser } from "../../../../../services/auth/session-service";
import {
  canMutateUserOrder,
  canPerformAdminOrderAction,
  canUseAdmin
} from "../../../../../services/auth/rbac";
import { withApiErrorBoundary } from "../../../../../services/api/api-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ orderId: string }> };

async function postHandler(
  request: Request,
  context: RouteContext
) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as {
    action?: string;
    reason?: string;
    requestedAmountInCents?: number;
    rating?: number;
    comment?: string;
  } | null;

  const isUserAction = Boolean(body?.action && userOrderActions.includes(body.action as UserOrderAction));
  const isAdminAction = Boolean(body?.action && adminOrderActions.includes(body.action as AdminOrderAction));

  if (!body?.action || (!isUserAction && !isAdminAction)) {
    return NextResponse.json({ ok: false, reason: "不支持的订单操作。" }, { status: 400 });
  }

  const { orderId } = await context.params;

  if (isAdminAction) {
    if (!canUseAdmin(currentUser)) {
      return NextResponse.json({ ok: false, reason: "当前身份不能执行该操作" }, { status: 403 });
    }
    if (!canPerformAdminOrderAction(currentUser, body.action as AdminOrderAction)) {
      return NextResponse.json({ ok: false, reason: "当前身份不能执行该操作" }, { status: 403 });
    }

    const result = await applyRuntimeAdminOrderAction({
      orderKey: orderId,
      action: body.action as AdminOrderAction,
      reason: body.reason,
      actorUserId: currentUser.userId,
      refundAmountInCents: body.requestedAmountInCents
    });

    if (!result.ok) {
      const fallback = result.reason === "Order not found"
        ? await applyAdminOrderAction({
            orderKey: orderId,
            action: body.action as AdminOrderAction,
            reason: body.reason,
            actorUserId: currentUser.userId,
            refundAmountInCents: body.requestedAmountInCents
          })
        : result;
      if (!fallback.ok) {
        return NextResponse.json(fallback, { status: fallback.reason === "Order not found" ? 404 : 409 });
      }

      return NextResponse.json({
        ok: true,
        action: fallback.action,
        message: fallback.message,
        statuses: {
          orderStatus: fallback.snapshot.orderStatus,
          paymentStatus: fallback.snapshot.paymentStatus,
          workOrderStatus: fallback.snapshot.workOrderStatus,
          qualityCheckStatus: fallback.snapshot.qualityCheckStatus,
          refundStatus: fallback.snapshot.refundStatus,
          settlementStatus: fallback.snapshot.settlementStatus
        },
        counts: {
          revisionRequestCount: fallback.snapshot.revisionRequests.length,
          refundCaseCount: fallback.snapshot.refundCases.length,
          deliveryCount: fallback.snapshot.deliveries.length
        }
      });
    }

    return NextResponse.json({
      ok: true,
      action: result.action,
      message: result.message,
      statuses: {
        orderStatus: result.order.orderStatus,
        paymentStatus: result.order.paymentStatus,
        workOrderStatus: result.order.workOrderStatus,
        qualityCheckStatus: result.order.qualityCheckStatus,
        refundStatus: result.order.refundStatus,
        settlementStatus: result.order.settlementStatus
      },
      counts: {
        revisionRequestCount: result.order.revisionRequests.length,
        refundCaseCount: result.order.refundCases.length,
        deliveryCount: result.order.deliveries.length
      }
    });
  }

  const liveOrder = await getDispatchOrderByKey(orderId);
  if (!liveOrder) {
    return NextResponse.json({ ok: false, reason: "订单不存在或你无权查看。" }, { status: 404 });
  }

  if (!canMutateUserOrder(currentUser, liveOrder)) {
    return NextResponse.json({ ok: false, reason: "订单不存在或你无权查看。" }, { status: 403 });
  }

  const result = await applyUserOrderAction({
    orderKey: orderId,
    action: body.action as UserOrderAction,
    reason: body.reason,
    requestedAmountInCents: body.requestedAmountInCents,
    actorUserId: currentUser.userId,
    rating: body.rating,
    comment: body.comment
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 409 });
  }

  return NextResponse.json({
    ok: true,
    action: body.action,
    message: result.message,
    order: mapUserOrderDetail(result.order),
    statuses: {
      orderStatus: result.order.orderStatus,
      paymentStatus: result.order.paymentStatus,
      workOrderStatus: result.order.workOrderStatus,
      qualityCheckStatus: result.order.qualityCheckStatus,
      refundStatus: result.order.refundStatus,
      settlementStatus: result.order.settlementStatus
    },
    counts: {
      revisionRequestCount: result.order.revisionRequests.length,
      refundCaseCount: result.order.refundCases.length,
      deliveryCount: result.order.deliveries.length
    }
  });
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
