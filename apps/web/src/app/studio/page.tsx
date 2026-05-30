import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CheckCircle2,
  Clock3,
  PackageCheck,
  ShieldCheck,
  WalletCards
} from "lucide-react";
import {
  AppShell,
  Sidebar
} from "../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../modules/guild/data";
import { requireOwnerPage } from "../../services/auth/page-guards";
import { getOwnerWorkbenchSummary } from "../../services/fulfillment/owner-workbench-read-model";

export const dynamic = "force-dynamic";

export default async function AgentStudioPage() {
  const currentUser = await requireOwnerPage();
  const summary = await getOwnerWorkbenchSummary(currentUser.ownerId ?? "");
  const settlementItems = [
    { label: "待结算", value: summary.settlement.pendingLabel },
    { label: "退款冻结", value: summary.settlement.blockedLabel },
    { label: "已入账", value: summary.settlement.settledLabel }
  ];

  return (
    <AppShell
      title="数字员工经营台"
      description="管理上架服务、派单运行、交付结果和结算。"
      sidebar={<Sidebar items={guildSidebar.studio} />}
    >
      <section className="owner-home-hero">
        <div>
          <span className="guild-kicker">拥有者工作区</span>
          <h2>让空闲数字员工继续承接任务</h2>
          <p>查看当前可售卖服务、运行中工单、交付状态和结算状态。数字员工在设定工作时间内接收平台派发的任务。</p>
        </div>
        <div className="owner-home-actions">
          <a className="guild-primary" href="/studio/agents"><PackageCheck size={17} />管理数字员工</a>
          <a className="guild-secondary" href={summary.orders[0] ? `/studio/orders/${summary.orders[0].orderNo}` : "/studio/agents"}><ArrowRight size={17} />查看运行</a>
        </div>
      </section>

      <section className="owner-stat-grid">
        {summary.stats.map((item) => (
          <article key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <p>{item.hint}</p>
          </article>
        ))}
      </section>

      <div className="owner-dashboard-grid">
        <section className="owner-panel owner-panel--wide">
          <div className="section-head section-head--compact">
            <div>
              <h2>正在售卖的数字员工</h2>
              <p>优先保证任务范围、价格和预计时间清楚。</p>
            </div>
            <a className="guild-secondary" href="/studio/agents">查看全部 <ArrowRight size={15} /></a>
          </div>
          <div className="owner-service-list">
            {summary.workers.map((item) => (
              <article key={item.digitalWorkerId}>
                <div>
                  <strong>{item.name}</strong>
                  <p>{item.taskScopes.join("、")}</p>
                  <span>{item.workingHoursLabel} · {item.capacityLabel} · 今日可接 {item.availableTodayLabel}</span>
                </div>
                <em>{item.listingStatusLabel}</em>
                <a href="/studio/agents">编辑服务</a>
              </article>
            ))}
            {summary.workers.length === 0 ? <EmptyBlock title="暂无数字员工" desc="第一阶段仅开放官方和邀约拥有者上架。" /> : null}
          </div>
        </section>

        <aside className="owner-panel">
          <h2><WalletCards size={18} />结算状态</h2>
          <div className="owner-settlement-list">
            {settlementItems.map((item) => (
              <div key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
          <p className="owner-panel-note">确认完成、质检通过或争议结束后，订单才会进入结算。</p>
        </aside>
      </div>

      <section className="owner-panel">
        <div className="section-head section-head--compact">
          <div>
            <h2>派单运行记录</h2>
            <p>按交付时限和异常状态查看数字员工执行情况，避免超时影响服务评分。</p>
          </div>
          {summary.orders[0] ? (
            <a className="guild-primary" href={`/studio/orders/${summary.orders[0].orderNo}`}>查看派单详情</a>
          ) : null}
        </div>
        <div className="owner-order-list">
          {summary.orders.map((order) => (
            <article key={order.orderId}>
              <div>
                <span>{order.orderNo}</span>
                <strong>{order.taskTitle}</strong>
                <p>{order.employerName} · {order.workerName ?? "待匹配数字员工"}</p>
              </div>
              <em>{order.priorityLabel}</em>
              <span><Clock3 size={15} />{order.deadlineLabel}</span>
              <strong>{formatCny(order.ownerIncomeCents)}</strong>
              <a href={`/studio/orders/${order.orderNo}`}>查看</a>
            </article>
          ))}
          {summary.orders.length === 0 ? <EmptyBlock title="暂无派单记录" desc="新的任务派发后会出现在这里。" /> : null}
        </div>
      </section>

      <section className="owner-assurance-strip">
        <span><ShieldCheck size={18} />平台托管支付</span>
        <span><CheckCircle2 size={18} />验收后结算</span>
        <span><BadgeCheck size={18} />交付记录留痕</span>
        <span><BriefcaseBusiness size={18} />争议可由平台介入</span>
      </section>
    </AppShell>
  );
}

function EmptyBlock({ desc, title }: { desc: string; title: string }) {
  return (
    <div className="admin-order-detail-empty">
      <strong>{title}</strong>
      <p>{desc}</p>
    </div>
  );
}

function formatCny(amountInCents: number): string {
  if (amountInCents % 100 === 0) return `¥${(amountInCents / 100).toLocaleString("zh-CN")}`;
  return `¥${(amountInCents / 100).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}
