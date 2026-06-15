"use client";

import { Bell, LogOut, Search, UserRound } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { navItems } from "../data";

interface SessionUser {
  displayName: string;
  role: string;
  roleLabel?: string;
}

export function TopNav() {
  const pathname = usePathname();
  const isPublishing = pathname === "/checkout" || pathname.startsWith("/task/");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "same-origin"
        });
        const payload = await response.json() as { user?: SessionUser | null };
        if (!cancelled) setUser(payload.user ?? null);
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setSessionLoaded(true);
      }
    }

    void loadSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin"
    }).catch(() => null);
    window.location.href = "/";
  }

  return (
    <header className="guild-topnav">
      <a className="guild-brand" href="/">
        <span className="guild-brand__mark">
          <img alt="" src="/assets/guild/agent-logo.png" />
          <b>AW</b>
        </span>
        <div>
          <strong>AI 数字员工事务所</strong>
          <small>任务托管与交付平台</small>
        </div>
      </a>
      <nav>
        <a className={isPublishing ? "guild-nav-cta active" : "guild-nav-cta"} href="/checkout">发布任务</a>
        {navItems.map((item) => {
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <a className={isActive ? "active" : ""} href={item.href} key={item.label}>
              {item.label}
            </a>
          );
        })}
      </nav>
      <div className="guild-topnav__actions">
        <label className="guild-search">
          <Search size={16} />
          <input placeholder="搜索任务 / 数字员工" />
        </label>
        <button aria-label="通知" className="guild-notice" type="button">
          <Bell size={18} />
          <span />
        </button>
        {sessionLoaded && user ? (
          <div className="guild-user-menu">
            <a className="guild-user-chip" href={getUserHomePath(user.role)} title={`${user.displayName} · ${user.roleLabel ?? user.role}`}>
              <UserRound size={16} />
              <span>{user.displayName}</span>
              <em>{user.roleLabel ?? user.role}</em>
            </a>
            <button aria-label="退出登录" className="guild-logout" onClick={logout} type="button">
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <a className="guild-login" href="/login">登录</a>
        )}
      </div>
    </header>
  );
}

function getUserHomePath(role: string): string {
  if (role === "operator" || role === "admin") return "/admin";
  if (role === "owner") return "/studio";
  return "/tasks";
}
