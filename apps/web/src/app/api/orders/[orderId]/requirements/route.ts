import { NextResponse } from "next/server";
import { canMutateUserOrder } from "../../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../../services/auth/session-service";
import {
  createUserDispatchView,
  getDispatchOrderByKey,
  submitRequirementAndDispatch
} from "../../../../../services/fulfillment/dispatch-orchestrator";
import { withApiErrorBoundary } from "../../../../../services/api/api-error";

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

  const { orderId } = await context.params;
  const order = await getDispatchOrderByKey(orderId);
  if (!order || !canMutateUserOrder(currentUser, order)) {
    return NextResponse.json({ ok: false, reason: "订单不存在或你无权查看。" }, { status: 404 });
  }

  const body = await request.json().catch(() => null) as {
    taskProductType?: string;
    requirementFields?: Record<string, unknown>;
  } | null;
  const requirementFields = normalizeRequirementFields(body?.requirementFields);
  if (Object.keys(requirementFields).length === 0) {
    return NextResponse.json({ ok: false, reason: "请先填写任务需求" }, { status: 400 });
  }

  const result = await submitRequirementAndDispatch({
    orderId: order.orderId,
    taskProductType: body?.taskProductType?.trim() || "商品详情页文案生成",
    requirementFields
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 409 });
  }

  return NextResponse.json({
    ok: true,
    dispatch: createUserDispatchView(result),
    order: {
      orderId: result.order.orderId,
      orderNo: result.order.orderNo,
      orderStatus: result.order.orderStatus,
      workOrderStatus: result.order.workOrderStatus,
      nextStep: "查看订单状态"
    }
  });
}

function normalizeRequirementFields(fields: Record<string, unknown> | undefined): Record<string, string> {
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) return {};
  return Object.fromEntries(
    Object.entries(fields)
      .map(([key, value]) => [key, String(value ?? "").trim()] as const)
      .filter(([, value]) => value.length > 0)
  );
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
