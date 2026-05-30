import { NextResponse } from "next/server";
import {
  createDispatchOrder,
  createUserDispatchView
} from "../../../../services/fulfillment/dispatch-orchestrator";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { canUseEmployerFeatures } from "../../../../services/auth/rbac";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser(request);
    if (!currentUser) {
      return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
    }
    if (!canUseEmployerFeatures(currentUser)) {
      return NextResponse.json({ ok: false, reason: "当前身份不能发布任务" }, { status: 403 });
    }

    const body = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, reason: "请提交有效的任务信息" }, { status: 400 });
    }
    const requirementFields = body.requirementFields;
    if (!requirementFields || typeof requirementFields !== "object" || Array.isArray(requirementFields) || Object.keys(requirementFields).length === 0) {
      return NextResponse.json({ ok: false, reason: "请先填写任务需求" }, { status: 400 });
    }

    const result = await createDispatchOrder({
      taskProductId: body.taskProductId ?? "product-title",
      taskProductType: body.taskProductType ?? "商品标题优化",
      requirementFields,
      employerId: currentUser.userId
    });

    return NextResponse.json({
      ok: true,
      dispatch: createUserDispatchView(result)
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      reason: error instanceof SyntaxError ? "请求格式不正确" : error instanceof Error ? error.message : "Dispatch failed"
    }, { status: 400 });
  }
}
