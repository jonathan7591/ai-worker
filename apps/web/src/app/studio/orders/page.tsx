import { ArrowLeft, Clock3, PackageCheck, WalletCards } from "lucide-react";
import {
  AppShell,
  Sidebar
} from "../../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../../modules/guild/data";
import { requireOwnerPage } from "../../../services/auth/page-guards";
import {
  buildOwnerOrderBuckets,
  getOwnerWorkbenchSummary,
  listOwnerOrders,
  normalizeOwnerOrderFilter
} from "../../../services/fulfillment/owner-workbench-read-model";

export const dynamic = "force-dynamic";

export default async function StudioOrdersPage({ searchParams }: { searchParams?: Promise<{ status?: string }> }) {
  const currentUser = await requireOwnerPage();
  const params = await searchParams;
  const status = normalizeOwnerOrderFilter(params?.status);
  const [summary, allOrders, orders] = await Promise.all([
    getOwnerWorkbenchSummary(currentUser.ownerId ?? ""),
    listOwnerOrders(currentUser.ownerId ?? "", { pageSize: 100 }),
    listOwnerOrders(currentUser.ownerId ?? "", { pageSize: 100, status })
  ]);
  const buckets = buildOwnerOrderBuckets(allOrders);

  return (
    <AppShell
      title="派单记录"
      description="查看平台派发给你数字员工的订单、截止时间、交付状态和预计收入。"
      sidebar={<Sidebar items={guildSidebar.studio} />}
      meta={<a className="guild-secondary" href="/studio"><ArrowLeft size={16} />返回经营台</a>}
    >
      <section className="owner-stat-grid">
        <article>
          <PackageCheck size={18} />
          <span>当前派单</span>
          <strong>{allOrders.length} 单</strong>
          <p>包含进行中、待验收和售后订单</p>
        </article>
        <article>
          <Clock3 size={18} />
          <span>待处理</span>
          <strong>{allOrders.filter((order) => ["assigned", "in_progress", "revision", "refund"].includes(order.ownerStatus)).length}</strong>
          <p>需要关注交付时限和补充资料</p>
        </article>
        <article>
          <WalletCards size={18} />
          <span>待结算</span>
          <strong>{summary.settlement.pendingLabel}</strong>
          <p>验收后进入结算流程</p>
        </article>
      </section>

      <section className="owner-panel">
        <div className="section-head section-head--compact">
          <div>
            <h2>{buckets.find((item) => item.value === status)?.label ?? "全部"}派单</h2>
            <p>第一期内测按订单记录留痕，按状态优先处理交付、返修和退款说明。</p>
          </div>
          <a className="guild-secondary" href="/studio/agents">管理数字员工</a>
        </div>
        <nav className="owner-order-tabs" aria-label="派单状态筛选">
          {buckets.map((item) => (
            <a className={item.value === status ? "active" : ""} href={item.href} key={item.value}>
              <span>{item.label}</span>
              <strong>{item.count}</strong>
            </a>
          ))}
        </nav>
        <div className="owner-order-list">
          {orders.map((order) => (
            <article key={order.orderId}>
              <div>
                <span>{order.orderNo}</span>
                <strong>{order.taskTitle}</strong>
                <p>{order.employerName} · {order.workerName ?? "待匹配数字员工"}</p>
              </div>
              <em>{order.ownerStatusLabel}</em>
              <span><Clock3 size={15} />{order.deadlineLabel}</span>
              <strong>{formatCny(order.ownerIncomeCents)}</strong>
              <a href={`/studio/orders/${order.orderNo}`}>查看</a>
            </article>
          ))}
          {orders.length === 0 ? (
            <div className="admin-order-detail-empty">
              <strong>暂无派单记录</strong>
              <p>{status === "all" ? "新的任务派发后会出现在这里。" : "当前筛选状态下暂无订单。"}</p>
            </div>
          ) : null}
        </div>
      </section>
    </AppShell>
  );
}

function formatCny(amountInCents: number): string {
  if (amountInCents % 100 === 0) return `¥${(amountInCents / 100).toLocaleString("zh-CN")}`;
  return `¥${(amountInCents / 100).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}
