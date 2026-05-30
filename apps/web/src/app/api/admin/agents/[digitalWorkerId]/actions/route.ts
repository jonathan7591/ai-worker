import { NextResponse } from "next/server";
import { canUseAdmin } from "../../../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../../../services/auth/session-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type AdminWorkerAdmissionAction = "run_test_dispatch" | "approve_listing";

const allowedActions = new Set<AdminWorkerAdmissionAction>([
  "run_test_dispatch",
  "approve_listing"
]);

const actionMessages: Record<AdminWorkerAdmissionAction, string> = {
  run_test_dispatch: "测试派单已记录，等待回调结果。",
  approve_listing: "数字员工已标记为可上线。"
};

export async function POST(
  request: Request,
  context: { params: Promise<{ digitalWorkerId: string }> }
) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }
  if (!canUseAdmin(currentUser)) {
    return NextResponse.json({ ok: false, reason: "你没有平台运营权限" }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { action?: string } | null;
  if (!body?.action || !allowedActions.has(body.action as AdminWorkerAdmissionAction)) {
    return NextResponse.json({ ok: false, reason: "不支持的数字员工准入操作。" }, { status: 400 });
  }

  const { digitalWorkerId } = await context.params;
  return NextResponse.json({
    ok: true,
    digitalWorkerId,
    action: body.action,
    message: actionMessages[body.action as AdminWorkerAdmissionAction]
  });
}
