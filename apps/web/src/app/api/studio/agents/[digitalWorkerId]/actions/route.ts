import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../../../services/auth/session-service";
import { withApiErrorBoundary } from "../../../../../../services/api/api-error";
import {
  applyOwnerWorkerAction,
  type OwnerWorkerAction
} from "../../../../../../services/fulfillment/owner-worker-action-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const allowedActions = new Set<OwnerWorkerAction>([
  "pause_accepting",
  "resume_accepting",
  "update_capacity"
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
  if (currentUser.role !== "owner" || !currentUser.ownerId) {
    return NextResponse.json({ ok: false, reason: "你没有数字员工拥有者权限" }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "Invalid JSON body" }, { status: 400 });
  }

  const body = payload as {
    action?: string;
    reason?: string;
    pauseUntil?: string;
    capacity?: {
      tier?: string;
      maxConcurrentTasks?: number;
      dailyTaskLimit?: number;
      cooldownMinutes?: number;
    };
  };
  if (!body.action || !allowedActions.has(body.action as OwnerWorkerAction)) {
    return NextResponse.json({ ok: false, reason: "Unsupported action" }, { status: 400 });
  }

  const { digitalWorkerId } = await context.params;
  const result = await applyOwnerWorkerAction({
    ownerId: currentUser.ownerId,
    actorUserId: currentUser.userId,
    digitalWorkerId,
    action: body.action as OwnerWorkerAction,
    reason: body.reason,
    pauseUntil: body.pauseUntil,
    capacity: body.capacity
  });

  if (!result.ok) {
    const status = result.reason === "数字员工不存在或你无权操作。" ? 404 : 409;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json({
    ok: true,
    simulated: result.simulated,
    digitalWorkerId: result.digitalWorkerId,
    message: result.message,
    worker: {
      digitalWorkerId: result.worker.digitalWorkerId,
      listingStatus: result.worker.listingStatus,
      verificationStatus: result.worker.verificationStatus,
      pauseUntil: result.worker.workingHours.pauseUntil,
      capacity: result.worker.capacity
    }
  });
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
