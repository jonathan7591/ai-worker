import { NextResponse } from "next/server";
import {
  applyAdminOrderAction,
  type AdminOrderAction
} from "../../../../../../services/fulfillment/admin-order-action-service";
import { getCurrentUser } from "../../../../../../services/auth/session-service";
import { canPerformAdminOrderAction, canUseAdmin } from "../../../../../../services/auth/rbac";
import { withApiErrorBoundary } from "../../../../../../services/api/api-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const allowedActions = new Set<AdminOrderAction>([
  "dispatch",
  "quality_passed",
  "quality_failed",
  "start_arbitration",
  "freeze_settlement",
  "request_reassignment",
  "approve_full_refund",
  "approve_partial_refund",
  "reject_refund",
  "mark_settled"
]);

type RouteContext = { params: Promise<{ orderId: string }> };

async function postHandler(
  request: Request,
  context: RouteContext
) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }
  if (!canUseAdmin(currentUser)) {
    return NextResponse.json({ ok: false, reason: "你没有平台运营权限" }, { status: 403 });
  }

  const { orderId } = await context.params;
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "Invalid JSON body" }, { status: 400 });
  }

  const body = payload as {
    action?: string;
    reason?: string;
    refundAmountInCents?: number;
  };
  if (!body.action || !allowedActions.has(body.action as AdminOrderAction)) {
    return NextResponse.json({ ok: false, reason: "Unsupported action" }, { status: 400 });
  }
  if (!canPerformAdminOrderAction(currentUser, body.action as AdminOrderAction)) {
    return NextResponse.json({ ok: false, reason: "当前身份不能执行该操作" }, { status: 403 });
  }

  const result = await applyAdminOrderAction({
    orderKey: orderId,
    action: body.action as AdminOrderAction,
    reason: body.reason,
    actorUserId: currentUser.userId,
    refundAmountInCents: body.refundAmountInCents
  });

  if (!result.ok) {
    const status = result.reason === "Order not found" ? 404 : 409;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json({
    ok: true,
    simulated: result.simulated,
    orderId: result.orderId,
    orderNo: result.orderNo,
    action: result.action,
    message: result.message,
    statuses: {
      orderStatus: result.snapshot.orderStatus,
      paymentStatus: result.snapshot.paymentStatus,
      workOrderStatus: result.snapshot.workOrderStatus,
      qualityCheckStatus: result.snapshot.qualityCheckStatus,
      refundStatus: result.snapshot.refundStatus,
      settlementStatus: result.snapshot.settlementStatus
    }
  });
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
