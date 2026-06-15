import { NextResponse } from "next/server";
import {
  applyUserOrderAction,
  getDispatchOrderByKey,
  mapUserOrderDetail
} from "../../../../services/fulfillment/dispatch-orchestrator";
import { withApiErrorBoundary } from "../../../../services/api/api-error";
import { seedOrderSnapshots } from "../../../../db/seed-data";
import {
  userOrderActions,
  type UserOrderAction
} from "../../../../services/fulfillment/user-order-action-service";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { canMutateUserOrder, canReadUserOrder } from "../../../../services/auth/rbac";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ orderId: string }> };

async function getHandler(
  request: Request,
  context: RouteContext
) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }

  const { orderId } = await context.params;
  const order = await getDispatchOrderByKey(orderId)
    ?? seedOrderSnapshots.find((item) => item.orderId === orderId || item.orderNo === orderId);

  if (!order || !canReadUserOrder(currentUser, order)) {
    return NextResponse.json({ ok: false, reason: "Order not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, order: mapUserOrderDetail(order) });
}

async function postHandler(
  request: Request,
  context: RouteContext
) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }

  const { orderId } = await context.params;
  const body = await request.json().catch(() => null) as {
    action?: string;
    reason?: string;
    requestedAmountInCents?: number;
    rating?: number;
    comment?: string;
  } | null;

  if (!body?.action || !userOrderActions.includes(body.action as UserOrderAction)) {
    return NextResponse.json({ ok: false, reason: "不支持的订单操作。" }, { status: 400 });
  }

  const liveOrder = await getDispatchOrderByKey(orderId);
  if (!liveOrder) {
    const seedOrder = seedOrderSnapshots.find((item) => item.orderId === orderId || item.orderNo === orderId);
    if (seedOrder && canReadUserOrder(currentUser, seedOrder)) {
      return NextResponse.json(
        { ok: false, reason: "预览订单暂不能操作，请先发布一个任务。" },
        { status: 409 }
      );
    }

    return NextResponse.json({ ok: false, reason: "订单不存在或你无权查看。" }, { status: 404 });
  }

  if (!canMutateUserOrder(currentUser, liveOrder)) {
    return NextResponse.json({ ok: false, reason: "订单不存在或你无权查看。" }, { status: 404 });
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
    message: result.message,
    order: mapUserOrderDetail(result.order)
  });
}

export const GET = withApiErrorBoundary<RouteContext>(getHandler);
export const POST = withApiErrorBoundary<RouteContext>(postHandler);
