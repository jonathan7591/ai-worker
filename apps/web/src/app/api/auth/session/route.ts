import { NextResponse } from "next/server";
import { getRoleLabel } from "../../../../services/auth/rbac";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { withApiErrorBoundary } from "../../../../services/api/api-error";

export const runtime = "nodejs";

async function getHandler(request: Request) {
  const user = await getCurrentUser(request);
  return NextResponse.json({
    ok: true,
    user: user ? {
      ...user,
      roleLabel: getRoleLabel(user.role)
    } : null
  });
}

export const GET = withApiErrorBoundary(getHandler);
