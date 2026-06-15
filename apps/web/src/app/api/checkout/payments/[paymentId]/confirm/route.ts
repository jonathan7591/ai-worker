import { NextResponse } from "next/server";
import { getDispatchOrderByKey, markEscrowPaymentFailed, markEscrowPaymentSucceeded } from "../../../../../../services/fulfillment/dispatch-orchestrator";
import { getCurrentUser } from "../../../../../../services/auth/session-service";
import { canReadUserOrder } from "../../../../../../services/auth/rbac";
import { withApiErrorBoundary } from "../../../../../../services/api/api-error";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ paymentId: string }> };

async function postHandler(
  request: Request,
  context: RouteContext
) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }

  const { paymentId } = await context.params;
  const body = await request.json().catch(() => null) as { orderId?: string; outcome?: "success" | "failed" } | null;
  if (!body?.orderId) {
    return NextResponse.json({ ok: false, reason: "缺少订单信息" }, { status: 400 });
  }

  const order = await getDispatchOrderByKey(body.orderId);
  if (!order || !canReadUserOrder(currentUser, order)) {
    return NextResponse.json({ ok: false, reason: "订单不存在或你无权查看。" }, { status: 404 });
  }

  const result = body.outcome === "failed"
    ? await markEscrowPaymentFailed({ orderId: order.orderId, paymentId })
    : await markEscrowPaymentSucceeded({
      orderId: order.orderId,
      paymentId,
      providerTradeNo: `escrow-confirmed-${order.orderNo}`
    });

  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 409 });
  }

  return NextResponse.json({
    ok: true,
    order: {
      orderId: result.order.orderId,
      orderNo: result.order.orderNo,
      orderStatus: result.order.orderStatus,
      paymentStatus: result.order.paymentStatus,
      nextStep: result.order.paymentStatus === "paid" ? "提交任务需求" : "继续托管支付"
    },
    payment: result.payment ? {
      paymentId: result.payment.paymentId,
      status: result.payment.status,
      providerTradeNo: result.payment.providerTradeNo,
      paidAt: result.payment.paidAt
    } : undefined
  });
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
