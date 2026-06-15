import { TopNav } from "../../../modules/guild/components/GuildComponents";
import { requireAdminPage } from "../../../services/auth/page-guards";
import {
  getAdminOrderDetail,
  type AdminOrderDetailView
} from "../../../services/fulfillment/admin-order-detail-read-model";
import {
  adminRefundQueueOrderStatuses,
  listAdminOrders
} from "../../../services/fulfillment/admin-order-read-model";
import { AdminRefundActions } from "./AdminRefundActions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const evidenceRecords = [
  {
    time: "今日 11:20",
    operator: "平台运营",
    content: "退款队列优先处理高风险、已冻结和质检失败订单。"
  },
  {
    time: "今日 10:45",
    operator: "风控审核",
    content: "退款处理前需核对需求、交付结果、审计记录。"
  },
  {
    time: "昨日 18:10",
    operator: "结算处理",
    content: "全额或部分退款会同步影响拥有者结算状态。"
  }
];

export default async function AdminRefundsPage() {
  await requireAdminPage();
  const refundPage = await listAdminOrders({ orderStatuses: adminRefundQueueOrderStatuses, pageSize: 6 });
  const refundDetails = (await Promise.all(
    refundPage.items.map((order) => getAdminOrderDetail(order.orderNo))
  )).filter((item): item is AdminOrderDetailView => Boolean(item));

  const frozenAmount = refundDetails.reduce((sum, order) => sum + (order?.amountInCents ?? 0), 0);
  const refundStats = [
    { label: "待处理退款", value: String(refundDetails.length), hint: "来自真实订单状态" },
    { label: "冻结金额", value: formatCny(frozenAmount), hint: "退款订单托管金额" },
    { label: "今日结案", value: "0", hint: "等待操作 API 写入" }
  ];

  return (
    <main className="guild-shell blueprint-page app-page admin-shell admin-queue-page refund-page">
      <TopNav />

      <nav className="ops-subnav" aria-label="平台履约导航">
        <a href="/admin">履约台</a>
        <a href="/admin/audits">审核服务</a>
        <a href="/admin/refunds">退款仲裁</a>
        <a href={refundDetails[0] ? `/admin/orders/${refundDetails[0].orderNo}` : "/admin"}>订单处理</a>
      </nav>

      <header className="admin-header admin-queue-header refund-header">
        <div>
          <p>运营处理 / 退款仲裁队列</p>
          <h1>退款仲裁队列</h1>
        </div>
        <div className="admin-header__actions admin-queue-header__actions" aria-label="退款快捷操作">
          <a className="guild-secondary" href="/admin">返回履约台</a>
          <a className="guild-primary" href={refundDetails[0] ? `/admin/orders/${refundDetails[0].orderNo}` : "/admin"}>
            处理首单
          </a>
        </div>
      </header>

      <section className="admin-metrics admin-queue-metrics refund-metrics" aria-label="退款处理概览">
        {refundStats.map((stat) => (
          <article className="admin-metric admin-queue-metric refund-metric" key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
            <em>{stat.hint}</em>
          </article>
        ))}
      </section>

      <section className="admin-queue-grid refund-grid">
        <div className="admin-panel admin-queue-panel refund-queue-panel">
          <div className="admin-panel__head admin-queue-panel__head refund-queue-panel__head">
            <div>
              <span>退款申请</span>
              <h2>退款申请队列</h2>
            </div>
            <strong>{refundDetails.length} 单</strong>
          </div>

          <div className="admin-queue-list refund-list">
            {refundDetails.length > 0 ? refundDetails.map((request) => (
              <article className="admin-queue-item refund-item" key={request.orderNo}>
                <div className="refund-item__top">
                  <div className="admin-queue-item__main refund-item__main">
                    <span>{request.orderNo}</span>
                    <h3>{request.refunds[0]?.reason ?? request.priorityReason}</h3>
                    <p>{request.employerName ?? request.employerId}</p>
                  </div>
                  <div className="refund-amount">
                    <span>{request.riskLevel === "critical" ? "高" : "中"}优先级</span>
                    <strong>{formatCny(request.amountInCents)}</strong>
                  </div>
                </div>

                <dl className="admin-queue-fields refund-fields">
                  <div>
                    <dt>数字员工</dt>
                    <dd>{request.workerName ?? request.digitalWorkerId ?? "待匹配"}</dd>
                  </div>
                  <div>
                    <dt>证据</dt>
                    <dd>
                      {(request.refunds[0]?.evidence.length ? request.refunds[0].evidence.map((item) => item.name) : ["需求记录", "结果摘要", "审计记录"]).map((item) => (
                        <span className="refund-evidence-tag" key={item}>
                          {item}
                        </span>
                      ))}
                    </dd>
                  </div>
                  <div>
                    <dt>当前状态</dt>
                    <dd>
                      <span className="refund-status">{formatStatus(request.refundStatus)}</span>
                      <span className="refund-settlement">{formatStatus(request.settlementStatus)}</span>
                    </dd>
                  </div>
                </dl>

                <AdminRefundActions amountInCents={request.amountInCents} orderNo={request.orderNo} />
              </article>
            )) : (
              <div className="admin-order-detail-empty">
                <strong>暂无退款申请</strong>
                <p>新的退款订单会自动进入此队列。</p>
              </div>
            )}
          </div>
        </div>

        <aside className="admin-panel admin-queue-panel refund-record-panel">
          <div className="admin-panel__head admin-queue-panel__head refund-record-panel__head">
            <div>
              <span>证据 / 处理记录</span>
              <h2>处理记录</h2>
            </div>
          </div>

          <div className="refund-record-list">
            {evidenceRecords.map((record) => (
              <article className="refund-record" key={`${record.time}-${record.operator}`}>
                <span>{record.time}</span>
                <strong>{record.operator}</strong>
                <p>{record.content}</p>
              </article>
            ))}
          </div>

          <section className="refund-evidence-panel" aria-label="证据核对">
            <h3>证据核对</h3>
            <ul>
              <li>需求、交付结果、沟通记录需能对应同一订单。</li>
              <li>冻结结算后再给出退款或驳回结论。</li>
              <li>部分退款需写明金额、责任方和结算处理。</li>
            </ul>
          </section>
        </aside>
      </section>
    </main>
  );
}

function formatCny(amountInCents: number): string {
  return `¥${Math.round(amountInCents / 100).toLocaleString("zh-CN")}`;
}

function formatStatus(status: string): string {
  const labels: Record<string, string> = {
    blocked: "结算阻断",
    none: "无退款",
    platform_arbitrating: "平台仲裁中",
    rejected: "退款驳回",
    requested: "已申请退款"
  };
  return labels[status] ?? status;
}
