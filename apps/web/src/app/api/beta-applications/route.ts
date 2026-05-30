import { NextResponse } from "next/server";
import { createBetaApplication } from "../../../services/beta-applications/beta-application-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as {
    name?: string;
    contact?: string;
    role?: string;
    scenario?: string;
    inviteCode?: string;
    password?: string;
    confirmPassword?: string;
  } | null;

  try {
    const application = await createBetaApplication(body ?? {});
    return NextResponse.json({ ok: true, application });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      reason: error instanceof Error ? error.message : "申请提交失败。"
    }, { status: 400 });
  }
}
