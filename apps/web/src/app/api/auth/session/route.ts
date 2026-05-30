import { NextResponse } from "next/server";
import { getRoleLabel } from "../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../services/auth/session-service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser(request);
  return NextResponse.json({
    ok: true,
    user: user ? {
      ...user,
      roleLabel: getRoleLabel(user.role)
    } : null
  });
}
