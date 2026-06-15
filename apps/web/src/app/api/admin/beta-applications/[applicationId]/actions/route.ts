import { NextResponse } from "next/server";
import { canUseAdmin } from "../../../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../../../services/auth/session-service";
import {
  updateBetaApplicationStatus,
  type BetaApplicationAction
} from "../../../../../../services/beta-applications/beta-application-service";
import { withApiErrorBoundary } from "../../../../../../services/api/api-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ applicationId: string }> };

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

  const body = await request.json().catch(() => null) as {
    action?: string;
    note?: string;
  } | null;

  if (body?.action !== "approve" && body?.action !== "reject") {
    return NextResponse.json({ ok: false, reason: "不支持的审核操作。" }, { status: 400 });
  }

  const { applicationId } = await context.params;
  try {
    const application = await updateBetaApplicationStatus(applicationId, {
      action: body.action as BetaApplicationAction,
      operatorId: currentUser.userId,
      note: body.note
    });
    return NextResponse.json({ ok: true, application });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      reason: error instanceof Error ? error.message : "审核操作失败。"
    }, { status: 404 });
  }
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
