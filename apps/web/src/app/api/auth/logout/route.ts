import { NextResponse } from "next/server";
import {
  authCookieName,
  getAuthCookieOptions
} from "../../../../services/auth/session-service";
import { withApiErrorBoundary } from "../../../../services/api/api-error";

export const runtime = "nodejs";

async function postHandler() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(authCookieName, "", {
    ...getAuthCookieOptions(),
    maxAge: 0
  });
  return response;
}

export const POST = withApiErrorBoundary(postHandler);
