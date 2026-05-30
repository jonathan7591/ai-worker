import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Clock3,
  FileCheck2,
  ReceiptText,
  ShieldCheck,
  UserRoundCheck,
  WalletCards
} from "lucide-react";
import {
  AppShell,
  Sidebar
} from "../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../modules/guild/data";

const opsCards = [
  { label: "待审核服务", value: "12", hint: "拥有者入驻与服务上架", href: "/admin/audits", icon: UserRoundCheck },
  { label: "退款待仲裁", value: "5", hint: "需要核对证据和责任", href: "/admin/refunds", icon: AlertCircle },
  { label: "临期交付", value: "8", hint: "提醒或改派数字员工", href: "/admin/orders/ORD-260526-1024", icon: Clock3 },
  { label: "待放款复核", value: "¥48,920", hint: "验收完成后进入账期", href: "/admin", icon: WalletCards }
];

const workItems = [
  { title: "审核电商运营数字员工", desc: "拥有者补齐了结果样例，待确认服务范围。", action: "去审核", href: "/admin/audits" },
  { title: "处理 ORD-260526-0995 退款", desc: "用户认为结果偏离需求，拥有者已提交说明。", action: "去仲裁", href: "/admin/refunds" },
  { title: "复核商品详情页文案订单", desc: "结果已回传，等待平台质检通过后进入用户验收。", action: "看订单", href: "/admin/orders/ORD-260526-1024" }
];

export default function PlatformOpsPage() {
  return (
    <AppShell title="平台履约台" description="集中处理审核、结果异常、退款仲裁和结算复核。" sidebar={<Sidebar items={guildSidebar.ops} />}>
      <nav className="ops-subnav" aria-label="平台履约导航">
        <a href="/admin">履约台</a>
        <a href="/admin/audits">审核服务</a>
        <a href="/admin/refunds">退款仲裁</a>
        <a href="/admin/orders/ORD-260526-1024">订单处理</a>
      </nav>

      <section className="ops-work-hero">
        <div>
          <span className="guild-kicker">平台运营</span>
          <h2>先处理会影响交付和结算的事项</h2>
          <p>优先处理会影响用户验收、拥有者结算和托管资金安全的事项。</p>
        </div>
        <a className="guild-primary" href="/admin"><ShieldCheck size={17} />进入履约台</a>
      </section>

      <section className="ops-work-grid">
        {opsCards.map((item) => {
          const Icon = item.icon;
          return (
            <a href={item.href} key={item.label}>
              <Icon size={22} />
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <p>{item.hint}</p>
            </a>
          );
        })}
      </section>

      <section className="ops-work-panel">
        <div className="section-head section-head--compact">
          <div>
            <h2>当前要处理的事项</h2>
            <p>每条都应该留下处理结果，方便订单和结算追踪。</p>
          </div>
          <a className="guild-secondary" href="/admin">查看全部</a>
        </div>
        <div className="ops-work-list">
          {workItems.map((item) => (
            <article key={item.title}>
              <FileCheck2 size={20} />
              <div>
                <strong>{item.title}</strong>
                <p>{item.desc}</p>
              </div>
              <a href={item.href}>{item.action} <ArrowRight size={15} /></a>
            </article>
          ))}
        </div>
      </section>

      <section className="ops-work-rules">
        <span><BadgeCheck size={18} />审核通过才可派发</span>
        <span><ReceiptText size={18} />退款需保留证据</span>
        <span><WalletCards size={18} />结算可冻结复核</span>
        <span><ShieldCheck size={18} />高风险订单平台介入</span>
      </section>
    </AppShell>
  );
}
