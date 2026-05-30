import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Clock3,
  FileCheck2,
  GitBranch,
  ShieldCheck,
  UserRoundCheck,
  WalletCards
} from "lucide-react";
import { TopNav } from "../../modules/guild/components/GuildComponents";
import { requireAdminPage } from "../../services/auth/page-guards";
import { listAdminOrders } from "../../services/fulfillment/admin-order-read-model";
import { AdminOrderQueue } from "./AdminOrderQueue";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const opsStats = [
  { label: "待平台处理", value: "23", hint: "退款、超时、改派合计" },
  { label: "临期交付", value: "8", hint: "2 小时内需要提醒或改派" },
  { label: "待审核服务", value: "12", hint: "拥有者和数字员工上架申请" },
  { label: "待放款复核", value: "¥48,920", hint: "验收完成后进入账期" }
];

const actionCards = [
  { title: "审核数字员工", desc: "处理拥有者入驻、服务上架和结果样例审核。", href: "/admin/audits", icon: UserRoundCheck },
  { title: "处理退款仲裁", desc: "查看证据、判断责任并处理退款或冻结结算。", href: "/admin/refunds", icon: AlertCircle },
  { title: "查看订单详情", desc: "进入单个订单，处理改派、质检、异常和结算。", href: "/admin/orders/ORD-260526-1024", icon: FileCheck2 }
];

const riskRows = [
  { label: "超时未提交", value: "4 单", action: "提醒拥有者" },
  { label: "资料不完整", value: "6 单", action: "要求补材料" },
  { label: "退款证据待核", value: "3 单", action: "平台介入" }
];

export default async function AdminPage() {
  await requireAdminPage();
  const orderQueue = await listAdminOrders({ pageSize: 3 });

  return (
    <main className="guild-shell blueprint-page app-page admin-page">
      <TopNav />

      <nav className="ops-subnav" aria-label="平台履约导航">
        <a href="/admin">履约台</a>
        <a href="/admin/audits">审核服务</a>
        <a href="/admin/refunds">退款仲裁</a>
        <a href="/admin/orders/ORD-260526-1024">订单处理</a>
      </nav>

      <header className="admin-ops-hero">
        <div>
          <span className="guild-kicker">平台履约台</span>
          <h1>处理订单、审核服务和退款争议</h1>
          <p>优先处理会影响用户验收、拥有者结算和托管资金安全的事项。</p>
        </div>
        <div className="admin-ops-actions">
          <a className="guild-primary" href="/admin/orders/ORD-260526-1024"><FileCheck2 size={17} />处理订单</a>
          <a className="guild-secondary" href="/admin/refunds"><AlertCircle size={17} />退款仲裁</a>
        </div>
      </header>

      <section className="admin-ops-stat-grid">
        {opsStats.map((item) => (
          <article key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <p>{item.hint}</p>
          </article>
        ))}
      </section>

      <section className="admin-ops-action-grid">
        {actionCards.map((card) => {
          const Icon = card.icon;
          return (
            <a href={card.href} key={card.title}>
              <Icon size={22} />
              <div>
                <strong>{card.title}</strong>
                <p>{card.desc}</p>
              </div>
              <ArrowRight size={16} />
            </a>
          );
        })}
      </section>

      <div className="admin-ops-grid">
        <AdminOrderQueue initialPage={orderQueue} />

        <aside className="admin-ops-panel">
          <h2><ShieldCheck size={18} />异常处理</h2>
          <div className="admin-risk-rows">
            {riskRows.map((row) => (
              <article key={row.label}>
                <span>{row.label}</span>
                <strong>{row.value}</strong>
                <p>{row.action}</p>
              </article>
            ))}
          </div>
        </aside>
      </div>

      <section className="admin-ops-assurance">
        <span><WalletCards size={18} />托管款验收后结算</span>
        <span><GitBranch size={18} />异常订单可改派</span>
        <span><BadgeCheck size={18} />质检记录留痕</span>
        <span><Clock3 size={18} />临期订单自动提醒</span>
        <span><CheckCircle2 size={18} />争议完成后放款</span>
      </section>
    </main>
  );
}
