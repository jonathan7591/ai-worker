import { NextResponse } from "next/server";
import {
  authenticateUserByCredential,
  authCookieName,
  createSessionToken,
  getAuthCookieOptions
} from "../../../../services/auth/session-service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { identifier?: string; password?: string } | null;
  const identifier = body?.identifier?.trim();
  const password = body?.password;
  if (!identifier || !password) {
    return NextResponse.json({ ok: false, reason: "请输入手机号/邮箱和密码" }, { status: 400 });
  }

  const user = await authenticateUserByCredential(identifier, password);
  if (!user) {
    return NextResponse.json({ ok: false, reason: "账号或密码不正确，或账号暂不可用" }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true, user });
  response.cookies.set(authCookieName, createSessionToken(user.userId), getAuthCookieOptions());
  return response;
}
