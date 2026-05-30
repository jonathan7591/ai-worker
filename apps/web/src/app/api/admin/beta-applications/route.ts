import { NextResponse } from "next/server";
import { canUseAdmin } from "../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { listBetaApplications } from "../../../../services/beta-applications/beta-application-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }
  if (!canUseAdmin(currentUser)) {
    return NextResponse.json({ ok: false, reason: "你没有平台运营权限" }, { status: 403 });
  }

  const list = await listBetaApplications();
  return NextResponse.json({
    ok: true,
    items: list.items,
    stats: list.stats
  });
}
