"use client";

import { Bell, Search } from "lucide-react";
import { usePathname } from "next/navigation";
import { navItems } from "../data";

export function TopNav() {
  const pathname = usePathname();
  const isPublishing = pathname === "/checkout" || pathname.startsWith("/task/");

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
        <a className="guild-login" href="/login">登录</a>
      </div>
    </header>
  );
}
