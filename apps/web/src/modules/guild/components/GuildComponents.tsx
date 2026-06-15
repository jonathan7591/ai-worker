import {
  ArrowUpRight,
  Search,
  Star,
  type LucideIcon
} from "lucide-react";
import type * as React from "react";
import { agents, heroOrbitAgents, navItems, type AgentProfile, type AgentStatus } from "../data";
import { SidebarNav } from "./SidebarNav";
import { TopNav } from "./TopNav";
export { TopNav };

export function AppShell({
  children,
  className,
  description,
  meta,
      sidebar,
      title
}: {
  children: React.ReactNode;
  className?: string;
  description?: string;
  meta?: React.ReactNode;
  sidebar?: React.ReactNode;
  title?: string;
}) {
  return (
    <main className={["guild-shell blueprint-page app-page", className].filter(Boolean).join(" ")}>
      <TopNav />
      {title ? (
        <header className="guild-page-header">
          <div>
            <span className="guild-kicker">数字员工任务市场</span>
            <h1 className="guild-page-title">{title}</h1>
            {description ? <p>{description}</p> : null}
          </div>
          {meta ? <div className="guild-page-header__meta">{meta}</div> : null}
        </header>
      ) : null}
      <div className={sidebar ? "guild-layout" : "guild-layout guild-layout--single"}>
        {sidebar ? <aside className="guild-sidebar">{sidebar}</aside> : null}
        <section className="guild-content">{children}</section>
      </div>
    </main>
  );
}

export type SidebarItem = string | {
  href?: string;
  label: string;
};

export function Sidebar({ items }: { items: SidebarItem[] }) {
  return <SidebarNav items={items.map(normalizeSidebarItem)} />;
}

export function StatusBadge({ status }: { status: AgentStatus | string }) {
  const label = status === "online" ? "在线" : status === "busy" ? "忙碌" : status === "offline" ? "离线" : status;
  return <span className={`guild-status guild-status--${status}`}>{label}</span>;
}

export function AgentAvatar({
  icon: Icon,
  image,
  tone
}: {
  icon: LucideIcon;
  image?: string;
  tone: AgentProfile["tone"];
}) {
  return (
    <span className={`agent-avatar agent-avatar--${tone}`}>
      {image ? <img alt="" src={image} /> : <Icon size={24} />}
      <Icon className="agent-avatar__fallback" size={24} />
    </span>
  );
}

export function AgentCard({ agent, compact = false }: { agent: AgentProfile; compact?: boolean }) {
  const displayPrice = agent.price.replace("/", " / ");
  const metrics = [
    { label: "价格", value: displayPrice, emphasis: true },
    { label: "成功率", value: agent.successRate },
    { label: "平均", value: agent.avgTime }
  ];

  return (
    <article className={compact ? "agent-card agent-card--compact" : "agent-card"}>
      <div className="agent-card__top">
        <div className="agent-card__identity">
          <AgentAvatar icon={agent.icon} image={agent.image} tone={agent.tone} />
          <div>
            <span>{agent.id}</span>
            <strong>{agent.role}</strong>
          </div>
        </div>
        <StatusBadge status={agent.status} />
      </div>
      <div className="agent-card__body">
        <span>{agent.department}</span>
        <h3>{agent.name}</h3>
        <p>{agent.value}</p>
      </div>
      <div className="agent-tags">
        {agent.tags.slice(0, 2).map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>
      <dl className="agent-metrics">
        {metrics.map((metric) => (
          <div className={metric.emphasis ? "agent-metric agent-metric--price" : "agent-metric"} key={metric.label}>
            <dt>{metric.label}</dt>
            <dd>{metric.value}</dd>
          </div>
        ))}
      </dl>
      <div className="agent-card__meta">
        <div className="agent-rating">
          <Star size={15} />
          <strong>{agent.rating}</strong>
          <span>已审核</span>
        </div>
        <span>可雇佣</span>
      </div>
      <div className="agent-card__footer">
        <span><strong>{agent.hired}</strong> 次雇佣</span>
        <a href="/talent">查看任务 <ArrowUpRight size={15} /></a>
      </div>
    </article>
  );
}

export function AgentOrbit() {
  return (
    <div className="agent-orbit" aria-label="数字员工任务流转图">
      <div className="hero-generated-visual" aria-hidden="true" />
      <div className="orbit-ring orbit-ring--outer" />
      <div className="orbit-ring orbit-ring--inner" />
      <div className="orbit-center">
        <span>你的任务</span>
        <strong>分发中</strong>
      </div>
      <div className="orbit-status orbit-status--1">正在分析需求</div>
      <div className="orbit-status orbit-status--2">数字员工处理中</div>
      <div className="orbit-status orbit-status--3">正在生成交付物</div>
      <div className="orbit-task-card">
        <span>当前任务单</span>
        <strong>生成 3 张商品主图</strong>
        <p>系统正在匹配在线数字员工</p>
      </div>
      <div className="orbit-dispatch-panel">
        <span>任务流转</span>
        <strong>提交需求 → 处理任务 → 交付结果</strong>
      </div>
      {heroOrbitAgents.map((agent, index) => {
        const Icon = agent.icon;
        return (
          <div className={`orbit-badge orbit-badge--${index + 1} orbit-badge--${agent.tone}`} key={agent.label}>
            <i><Icon size={18} /></i>
            <span>{agent.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="guild-stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <em>{hint}</em> : null}
    </article>
  );
}

export function FilterBar() {
  return (
    <div className="filter-panel">
      <div className="filter-bar">
        <label>
          <Search size={17} />
          <input placeholder="搜索数字员工或任务" />
        </label>
        <div className="filter-switch">
          {["综合排序", "价格区间", "在线状态", "更多筛选"].map((item, index) => (
            <button className={index === 0 ? "active" : ""} type="button" key={item}>{item}</button>
          ))}
        </div>
      </div>
      <div className="filter-summary">
        <span>当前展示 <strong>84</strong> 位数字员工 · 当前任务类型：<strong>电商运营</strong> · 按综合排序</span>
        <button type="button">清空筛选</button>
      </div>
    </div>
  );
}

export function EmptyState() {
  return (
    <section className="guild-empty-state" aria-hidden="true">
      <strong>没有找到匹配的数字员工</strong>
      <p>试试调整搜索词或筛选条件</p>
      <button type="button">清空筛选</button>
    </section>
  );
}

export function TaskTimeline({ items }: { items: Array<{ label: string; done: boolean }> }) {
  return (
    <ol className="task-timeline">
      {items.map((item) => (
        <li className={item.done ? "done" : ""} key={item.label}>
          <span />
          <strong>{item.label}</strong>
        </li>
      ))}
    </ol>
  );
}

export function WorkLog({ items }: { items: string[] }) {
  return (
    <div className="work-log">
      {items.map((item, index) => (
        <article key={item}>
          <span>{String(index + 1).padStart(2, "0")}</span>
          <p>{item}</p>
        </article>
      ))}
    </div>
  );
}

export function RevenueChart() {
  const points = "0,72 44,60 88,66 132,42 176,48 220,26 264,34 308,18";
  return (
    <svg className="revenue-chart" viewBox="0 0 320 100" role="img" aria-label="收入趋势图">
      <defs>
        <linearGradient id="guildChart" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <polyline points={points} fill="none" stroke="url(#guildChart)" strokeWidth="4" strokeLinecap="round" />
      <polyline points={`${points} 308,96 0,96`} fill="rgba(37, 99, 235, .08)" stroke="none" />
    </svg>
  );
}

export function AgentStatusTable({ rows }: { rows: Array<{ name: string; status: string; success: string; time: string }> }) {
  return (
    <div className="guild-table">
      <div className="guild-table__head">
        <span>数字员工</span>
        <span>状态</span>
        <span>成功率</span>
        <span>平均完成</span>
        <span>操作</span>
      </div>
      {rows.map((row) => (
        <div className="guild-table__row" key={row.name}>
          <strong>{row.name}</strong>
          <span>{row.status}</span>
          <span>{row.success}</span>
          <span>{row.time}</span>
          <a href="/tasks">查看</a>
        </div>
      ))}
    </div>
  );
}

function toAnchorId(label: string): string {
  return encodeURIComponent(label.trim().replace(/\s+/g, "-"));
}

function normalizeSidebarItem(item: SidebarItem): { href: string; label: string } {
  if (typeof item === "string") {
    return {
      href: `#${toAnchorId(item)}`,
      label: item
    };
  }

  return {
    href: item.href ?? `#${toAnchorId(item.label)}`,
    label: item.label
  };
}

export function CasePreview({ image, title }: { image?: string; title: string }) {
  return (
    <article className={image ? "case-preview case-preview--image" : "case-preview"}>
      {image ? <img alt={title} src={image} /> : null}
      <div>
        <span />
        <span />
        <strong>{title}</strong>
      </div>
    </article>
  );
}

export function getFeaturedAgents() {
  return agents.slice(0, 5);
}
