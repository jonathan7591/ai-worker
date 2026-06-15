import { NextResponse } from "next/server";
import { canUseEmployerFeatures } from "../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { withApiErrorBoundary } from "../../../../services/api/api-error";
import {
  getIdempotencyKey,
  hashRequestBody,
  runIdempotentRequest
} from "../../../../services/api/idempotency";
import { createDefaultIdempotencyStore } from "../../../../services/api/idempotency-db-store";
import { assertCheckoutProductAvailable } from "../../../../services/fulfillment/checkout-product-gate";
import { createCheckoutOrder } from "../../../../services/fulfillment/dispatch-orchestrator";

export const runtime = "nodejs";

const checkoutOrderIdempotencyStore = createDefaultIdempotencyStore();

async function postHandler(request: Request) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }
  if (!canUseEmployerFeatures(currentUser)) {
    return NextResponse.json({ ok: false, reason: "当前身份不能发布任务" }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { taskProductId?: string } | null;
  const taskProductId = body?.taskProductId?.trim() ?? "";
  if (!taskProductId) {
    return NextResponse.json({ ok: false, reason: "请选择已上架的数字员工服务" }, { status: 400 });
  }

  const createOrder = () => createCheckoutOrderResponse(taskProductId, currentUser.userId);
  const idempotencyKey = getIdempotencyKey(request);
  if (idempotencyKey) {
    return runIdempotentRequest({
      store: checkoutOrderIdempotencyStore,
      scope: "checkout:create-order",
      idempotencyKey,
      requestHash: hashRequestBody({
        userId: currentUser.userId,
        taskProductId
      }),
      execute: createOrder
    });
  }

  return createOrder();
}

async function createCheckoutOrderResponse(taskProductId: string, employerId: string): Promise<Response> {
  const availability = await assertCheckoutProductAvailable(taskProductId);
  if (!availability.ok) {
    return NextResponse.json({ ok: false, reason: availability.reason }, { status: availability.status });
  }

  const result = await createCheckoutOrder({
    taskProductId,
    employerId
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

export const POST = withApiErrorBoundary(postHandler);
