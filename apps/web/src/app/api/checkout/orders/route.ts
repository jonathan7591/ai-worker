import { NextResponse } from "next/server";
import { canUseEmployerFeatures } from "../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { createCheckoutOrder } from "../../../../services/fulfillment/dispatch-orchestrator";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }
  if (!canUseEmployerFeatures(currentUser)) {
    return NextResponse.json({ ok: false, reason: "当前身份不能发布任务" }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { taskProductId?: string } | null;
  const taskProductId = body?.taskProductId?.trim() || "product-detail-copy";
  const result = await createCheckoutOrder({
    taskProductId,
    employerId: currentUser.userId
  });

  return NextResponse.json({
    ok: true,
    order: {
      orderId: result.order.orderId,
      orderNo: result.order.orderNo,
      taskProductId: result.order.taskProductId,
      amountInCents: result.order.amountInCents,
      orderStatus: result.order.orderStatus,
      paymentStatus: result.order.paymentStatus,
      nextStep: "去托管支付"
    },
    payment: {
      paymentId: result.payment.paymentId,
      provider: result.payment.provider,
      providerTradeNo: result.payment.providerTradeNo,
      amountInCents: result.payment.amountInCents,
      status: result.payment.status,
      confirmUrl: `/api/checkout/payments/${result.payment.paymentId}/confirm`
    }
  });
}
