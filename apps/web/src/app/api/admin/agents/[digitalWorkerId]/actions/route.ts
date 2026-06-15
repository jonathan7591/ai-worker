import { NextResponse } from "next/server";
import { canUseAdmin } from "../../../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../../../services/auth/session-service";
import { withApiErrorBoundary } from "../../../../../../services/api/api-error";
import {
  applyAdminWorkerReviewAction,
  type AdminWorkerReviewAction,
  type AdminWorkerReviewOutcome
} from "../../../../../../services/fulfillment/admin-worker-review-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const allowedActions = new Set<AdminWorkerReviewAction | "run_test_dispatch">([
  "run_test_dispatch",
  "approve_listing",
  "reject",
  "request_changes"
]);

type RouteContext = { params: Promise<{ digitalWorkerId: string }> };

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

  const body = await request.json().catch(() => null) as { action?: string; reason?: string; manualPass?: boolean } | null;
  if (!body?.action || !allowedActions.has(body.action as AdminWorkerReviewAction | "run_test_dispatch")) {
    return NextResponse.json({ ok: false, reason: "不支持的数字员工准入操作。" }, { status: 400 });
  }

  const { digitalWorkerId } = await context.params;
  const result = await applyAdminWorkerReviewAction({
    digitalWorkerId,
    actorUserId: currentUser.userId,
    actorRole: currentUser.role === "admin" ? "admin" : "operator",
    action: body.action as AdminWorkerReviewAction,
    reason: body.reason,
    manualPass: body.manualPass === true
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: result.status });
  }

  return NextResponse.json(serializeAdminWorkerReviewOutcome(result));
}

function serializeAdminWorkerReviewOutcome(result: Extract<AdminWorkerReviewOutcome, { ok: true }>) {
  return {
    ...result,
    digitalWorker: {
      digitalWorkerId: result.digitalWorker.digitalWorkerId,
      ownerId: result.digitalWorker.ownerId,
      name: result.digitalWorker.name,
      serviceCategory: result.digitalWorker.serviceCategory,
      listingStatus: result.digitalWorker.listingStatus,
      verificationStatus: result.digitalWorker.verificationStatus,
      adapterStatus: getAdapterStatus(result.digitalWorker.adapterConfig)
    }
  };
}

function getAdapterStatus(adapterConfig: Record<string, unknown>): string {
  return typeof adapterConfig.testStatus === "string" ? adapterConfig.testStatus : "untested";
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
