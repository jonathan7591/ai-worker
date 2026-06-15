import { NextResponse } from "next/server";
import { validateOwnerInviteCode } from "../../../../services/beta-applications/beta-application-service";
import { withApiErrorBoundary } from "../../../../services/api/api-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function postHandler(request: Request) {
  const body = await request.json().catch(() => null) as { inviteCode?: string } | null;
  return NextResponse.json({
    ok: true,
    valid: validateOwnerInviteCode(body?.inviteCode)
  });
}

export const POST = withApiErrorBoundary(postHandler);
