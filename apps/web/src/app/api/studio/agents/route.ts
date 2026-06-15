import { NextResponse } from "next/server";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { withApiErrorBoundary } from "../../../../services/api/api-error";
import { submitOwnerWorkerListing } from "../../../../services/fulfillment/owner-worker-listing-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function postHandler(request: Request) {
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
    return NextResponse.json({ ok: false, reason: "请求内容不是有效的 JSON。" }, { status: 400 });
  }

  const result = await submitOwnerWorkerListing({
    ownerId: currentUser.ownerId,
    actorUserId: currentUser.userId,
    payload: payload as Record<string, unknown>
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    simulated: result.simulated,
    message: result.message,
    digitalWorker: {
      digitalWorkerId: result.digitalWorker.digitalWorkerId,
      name: result.digitalWorker.name,
      listingStatus: result.digitalWorker.listingStatus,
      verificationStatus: result.digitalWorker.verificationStatus
    }
  }, { status: 201 });
}

export const POST = withApiErrorBoundary(postHandler);
