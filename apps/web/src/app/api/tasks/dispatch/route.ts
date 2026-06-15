import { NextResponse } from "next/server";
import {
  createDispatchOrder,
  createUserDispatchView
} from "../../../../services/fulfillment/dispatch-orchestrator";
import { assertCheckoutProductAvailable } from "../../../../services/fulfillment/checkout-product-gate";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { canUseEmployerFeatures } from "../../../../services/auth/rbac";
import { withApiErrorBoundary } from "../../../../services/api/api-error";
import {
  getIdempotencyKey,
  hashRequestBody,
  runIdempotentRequest
} from "../../../../services/api/idempotency";
import { createDefaultIdempotencyStore } from "../../../../services/api/idempotency-db-store";

export const runtime = "nodejs";

const dispatchIdempotencyStore = createDefaultIdempotencyStore();

async function postHandler(request: Request) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }
  if (!canUseEmployerFeatures(currentUser)) {
    return NextResponse.json({ ok: false, reason: "当前身份不能发布任务" }, { status: 403 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "请求格式不正确" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, reason: "请提交有效的任务信息" }, { status: 400 });
  }
  const requirementFields = body.requirementFields;
  if (!requirementFields || typeof requirementFields !== "object" || Array.isArray(requirementFields) || Object.keys(requirementFields).length === 0) {
    return NextResponse.json({ ok: false, reason: "请先填写任务需求" }, { status: 400 });
  }
  const taskProductId = typeof body.taskProductId === "string" ? body.taskProductId.trim() : "";
  if (!taskProductId) {
    return NextResponse.json({ ok: false, reason: "请选择已上架的数字员工服务" }, { status: 400 });
  }

  const taskProductType = typeof body.taskProductType === "string" && body.taskProductType.trim() ? body.taskProductType.trim() : taskProductId;
  const dispatch = () => createDispatchResponse({
    taskProductId,
    taskProductType,
    requirementFields,
    employerId: currentUser.userId
  });
  const idempotencyKey = getIdempotencyKey(request);
  if (idempotencyKey) {
    return runIdempotentRequest({
      store: dispatchIdempotencyStore,
      scope: "tasks:dispatch",
      idempotencyKey,
      requestHash: hashRequestBody({
        userId: currentUser.userId,
        taskProductId,
        taskProductType,
        requirementFields
      }),
      execute: dispatch
    });
  }

  return dispatch();
}

async function createDispatchResponse(input: {
  taskProductId: string;
  taskProductType: string;
  requirementFields: Record<string, string>;
  employerId: string;
}): Promise<Response> {
  const availability = await assertCheckoutProductAvailable(input.taskProductId);
  if (!availability.ok) {
    return NextResponse.json({ ok: false, reason: availability.reason }, { status: availability.status });
  }

  const result = await createDispatchOrder(input);

  return NextResponse.json({
    ok: true,
    dispatch: createUserDispatchView(result)
  });
}

export const POST = withApiErrorBoundary(postHandler);
