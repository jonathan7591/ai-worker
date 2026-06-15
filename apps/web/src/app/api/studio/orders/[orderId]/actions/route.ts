import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../../../services/auth/session-service";
import {
  applyOwnerOrderAction,
  ownerOrderActions,
  type OwnerOrderAction
} from "../../../../../../services/fulfillment/owner-order-action-service";
import { withApiErrorBoundary } from "../../../../../../services/api/api-error";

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
  if (currentUser.role !== "owner" || !currentUser.ownerId) {
    return NextResponse.json({ ok: false, reason: "你没有数字员工拥有者权限" }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as {
    action?: string;
    message?: string;
  } | null;

  if (!body?.action || !ownerOrderActions.includes(body.action as OwnerOrderAction)) {
    return NextResponse.json({ ok: false, reason: "不支持的任务操作。" }, { status: 400 });
  }

  const { orderId } = await context.params;
  const result = await applyOwnerOrderAction({
    ownerId: currentUser.ownerId,
    actorUserId: currentUser.userId,
    orderKey: orderId,
    action: body.action as OwnerOrderAction,
    message: body.message
  });

  if (!result.ok) {
    const status = result.reason === "任务不存在或你无权操作。" ? 404 : 409;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json({
    ok: true,
    message: result.message,
    order: {
      orderId: result.order.orderId,
      orderNo: result.order.orderNo,
      orderStatus: result.order.orderStatus,
      workOrderStatus: result.order.workOrderStatus,
      qualityCheckStatus: result.order.qualityCheckStatus,
      refundStatus: result.order.refundStatus,
      settlementStatus: result.order.settlementStatus,
      materialRequestCount: result.order.materialRequests?.length ?? 0,
      revisionRequestCount: result.order.revisionRequests.length,
      refundCaseCount: result.order.refundCases.length,
      deliveryCount: result.order.deliveries.length
    }
  });
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
