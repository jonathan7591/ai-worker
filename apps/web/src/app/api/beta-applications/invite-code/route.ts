import { NextResponse } from "next/server";
import { validateOwnerInviteCode } from "../../../../services/beta-applications/beta-application-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { inviteCode?: string } | null;
  return NextResponse.json({
    ok: true,
    valid: validateOwnerInviteCode(body?.inviteCode)
  });
}
