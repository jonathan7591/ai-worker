"use client";

import { LogIn } from "lucide-react";
import type { FormEvent } from "react";
import { useState } from "react";

interface LoginResponseUser {
  role?: string;
  roles?: string[];
}

export function LoginForm() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedIdentifier = identifier.trim();
    if (!normalizedIdentifier || !password) {
      setMessage("请输入手机号/邮箱和密码。");
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ identifier: normalizedIdentifier, password })
      });
      const result = await response.json() as { ok?: boolean; reason?: string; user?: LoginResponseUser };
      if (!response.ok || !result.ok) {
        setMessage(result.reason ?? "账号未开通或仍在审核中。");
        return;
      }
      window.location.href = getLandingPath(result.user);
    } catch {
      setMessage("登录失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="login-panel" onSubmit={login}>
      <div>
        <span className="guild-kicker">账号登录</span>
        <h1>登录账号</h1>
        <p>输入注册时使用的手机号或邮箱。</p>
      </div>
      <label className="login-field">
        <span>手机号或邮箱</span>
        <input
          autoComplete="username"
          name="identifier"
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder="例如 buyer@example.com"
          value={identifier}
        />
      </label>
      <label className="login-field">
        <span>密码</span>
        <input
          autoComplete="current-password"
          name="password"
          onChange={(event) => setPassword(event.target.value)}
          placeholder="输入账号密码"
          type="password"
          value={password}
        />
      </label>
      <div className="login-review-note" aria-label="账号状态提示">
        <strong>Owner 首次登录</strong>
        <span>请先使用邀请码注册拥有者账号，再进入 Studio。</span>
      </div>
      {message ? <p className="login-error">{message}</p> : null}
      <button className="guild-primary login-submit" disabled={!identifier.trim() || !password || loading} type="submit">
        <LogIn size={17} />
        {loading ? "正在登录..." : "登录"}
      </button>
      <p className="auth-switch">
        没有账号？<a href="/register">注册账号</a>
      </p>
    </form>
  );
}

function getLandingPath(user: LoginResponseUser | undefined): string {
  const roles = new Set([user?.role, ...(user?.roles ?? [])].filter(Boolean));
  if (roles.has("admin") || roles.has("operator")) return "/admin";
  if (roles.has("owner")) return "/studio";
  if (roles.has("employer")) return "/tasks";
  return "/";
}
