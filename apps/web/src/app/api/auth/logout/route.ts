import { NextResponse } from "next/server";
import {
  authCookieName,
  getAuthCookieOptions
} from "../../../../services/auth/session-service";

export const runtime = "nodejs";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(authCookieName, "", {
    ...getAuthCookieOptions(),
    maxAge: 0
  });
  return response;
}
