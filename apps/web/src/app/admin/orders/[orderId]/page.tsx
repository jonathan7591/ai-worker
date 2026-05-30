import {
  AlertTriangle,
  ArrowLeft,
  Clock3,
  FileCheck2,
  HandCoins,
  LockKeyhole,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  UserRoundCheck,
  WalletCards
} from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  Sidebar
} from "../../../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../../../modules/guild/data";
import { requireAdminPage } from "../../../../services/auth/page-guards";
import {
  getAdminOrderDetail,
  type AdminOrderDetailView
} from "../../../../services/fulfillment/admin-order-detail-read-model";
import { AdminOrderActions } from "./AdminOrderActions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  await requireAdminPage();
  const { orderId } = await params;
  const order = await getAdminOrderDetail(orderId);

  if (!order) {
    notFound();
  }

  return (
    <AppShell
      title="订单履约处理"
      description="处理订单托管、派单、质检、验收、退款和结算节点。"
      sidebar={<Sidebar items={guildSidebar.ops} />}
    >
      <nav className="ops-subnav" aria-label="平台履约导航">
        <a href="/admin">履约台</a>
        <a href="/admin/audits">审核服务</a>
        <a href="/admin/refunds">退款仲裁</a>
        <a href={`/admin/orders/${order.orderNo}`}>订单处理</a>
      </nav>

      <section className="admin-order-detail-hero">
        <div>
          <a className="admin-order-detail-back" href="/admin"><ArrowLeft size={16} />返回订单后台</a>
          <span className="guild-kicker">平台订单 · {order.orderNo}</span>
          <h2>{order.taskTitle ?? order.taskProductId}</h2>
          <p>{buildStatusHint(order)}</p>
        </div>
        <aside className="admin-order-detail-status">
          <span>{formatStatus(order.orderStatus)}</span>
          <strong>{order.priorityReason}</strong>
          <em>{formatRisk(order.riskLevel)}</em>
        </aside>
      </section>

      <section className="admin-order-detail-metrics">
        <Metric label="付款托管" value={formatCny(order.amountInCents)} hint={formatPaymentHint(order)} primary />
        <Metric label="数字员工" value={order.workerName ?? "待匹配"} hint={`${order.ownerName ?? order.ownerId ?? "待匹配拥有者"} · ${order.digitalWorkerId ?? "未派单"}`} />
        <Metric label="履约状态" value={formatStatus(order.workOrderStatus)} hint={`质检：${formatStatus(order.qualityCheckStatus)}`} />
        <Metric label="结算状态" value={formatStatus(order.settlementStatus)} hint={order.settlement?.blockedReason ?? "按验收结果处理"} />
      </section>

      <div className="admin-order-detail-grid">
        <main className="admin-order-detail-main">
          <section className="admin-order-detail-card admin-order-detail-card--task">
            <div className="section-head section-head--compact">
              <div>
                <h2>雇主需求</h2>
                <p>{order.employerName ?? order.employerId} · {formatDateTime(order.createdAt)}</p>
              </div>
              <span className="guild-status guild-status--online">{formatStatus(order.paymentStatus)}</span>
            </div>
            {order.requirementFields.length > 0 ? (
              <div className="admin-order-detail-requirements">
                {order.requirementFields.map((item) => (
                  <article key={item.label}>
                    <span>{item.label}</span>
                    <p>{item.value}</p>
                  </article>
                ))}
              </div>
            ) : <EmptyBlock title="暂无结构化需求" desc="该订单还没有可展示的需求字段。" />}
          </section>

          <section className="admin-order-detail-card">
            <div className="section-head section-head--compact">
              <div>
                <h2>数字员工与派单</h2>
                <p>当前派单关系、交付进度和执行时限。</p>
              </div>
              <span className="admin-order-detail-head-status">{order.dispatch ? "已派单" : "待派单"}</span>
            </div>
            <div className="admin-order-detail-worker">
              <UserRoundCheck size={24} />
              <div>
                <strong>{order.workerName ?? "待匹配数字员工"}</strong>
                <p>{order.ownerName ?? order.ownerId ?? "暂无拥有者"} · {order.dispatch?.workOrderId ?? "未生成工单"}</p>
              </div>
              <span>{formatStatus(order.workOrderStatus)}</span>
              <span>{order.dispatch ? formatDateTime(order.dispatch.deadlineAt) : "待派单"}</span>
            </div>
          </section>

          <section className="admin-order-detail-card">
            <div className="section-head section-head--compact">
              <div>
                <h2>交付结果</h2>
                <p>来自数字员工的可验收结果摘要。</p>
              </div>
              <button className="guild-secondary" type="button"><FileCheck2 size={16} />查看结果明细</button>
            </div>
            <div className="admin-order-detail-files">
              {order.deliveries.length > 0 ? order.deliveries.map((delivery) => (
                <article key={delivery.id}>
                  <FileCheck2 size={20} />
                  <div>
                    <strong>{delivery.summary}</strong>
                    <p>{formatDateTime(delivery.submittedAt)} · {delivery.attachments.length} 条结果引用</p>
                  </div>
                  <span>{delivery.isRevisionDelivery ? "修改回传" : "首次回传"}</span>
                  <button type="button">查看</button>
                </article>
              )) : order.callbacks.map((callback) => (
                <article key={callback.callbackId}>
                  <FileCheck2 size={20} />
                  <div>
                    <strong>{callback.deliverySummary ?? callback.logSummary ?? "已收到数字员工交付"}</strong>
                    <p>{formatDateTime(callback.receivedAt)} · {formatStatus(callback.status)}</p>
                  </div>
                  <span>{callback.appliedAt ? "已应用" : "待处理"}</span>
                  <button type="button">查看</button>
                </article>
              ))}
              {order.deliveries.length === 0 && order.callbacks.length === 0 ? (
                <EmptyBlock title="暂无交付结果" desc="数字员工完成任务后，结果摘要会出现在这里。" />
              ) : null}
            </div>
          </section>

          <section className="admin-order-detail-card">
            <div className="section-head section-head--compact">
              <div>
                <h2>质检与交付记录</h2>
                <p>平台质检结论会影响验收、退款和结算处理。</p>
              </div>
              <span className="admin-order-detail-head-status">{formatStatus(order.qualityCheckStatus)}</span>
            </div>
            <div className="admin-order-detail-quality">
              <article>
                <FileCheck2 size={20} />
                <div>
                  <strong>当前质检状态</strong>
                  <p>{order.priorityReason}</p>
                </div>
                <span>{formatStatus(order.qualityCheckStatus)}</span>
                <em>{formatDateTime(order.updatedAt)}</em>
              </article>
              {order.callbacks.map((callback) => (
                <article key={callback.callbackId}>
                  <RefreshCw size={20} />
                  <div>
                    <strong>{callback.callbackId}</strong>
                    <p>{callback.failureReason ?? callback.logSummary ?? callback.deliverySummary ?? "交付已记录"}</p>
                  </div>
                  <span>{formatStatus(callback.status)}</span>
                  <em>{formatDateTime(callback.receivedAt)}</em>
                </article>
              ))}
            </div>
          </section>

          <section className="admin-order-detail-card">
            <div className="section-head section-head--compact">
              <div>
                <h2>验收 / 退款 / 结算记录</h2>
                <p>交易后续处理结果保留在当前订单。</p>
              </div>
            </div>
            <div className="admin-order-detail-records">
              {buildServiceRecords(order).map((record) => (
                <article key={record.type}>
                  <RefreshCw size={19} />
                  <div>
                    <strong>{record.type}</strong>
                    <p>{record.detail}</p>
                  </div>
                  <span>{record.status}</span>
                </article>
              ))}
            </div>
          </section>
        </main>

        <aside className="admin-order-detail-side">
          <AdminOrderActions
            actionOptions={order.actionOptions}
            amountInCents={order.amountInCents}
            canDispatchOrder={order.orderStatus === "awaiting_dispatch"}
            nextAction={order.nextAction}
            orderNo={order.orderNo}
          />

          <section className="admin-order-detail-card admin-order-detail-escrow">
            <h2><WalletCards size={19} />付款托管</h2>
            <div>
              <span>托管金额</span>
              <strong>{formatCny(order.amountInCents)}</strong>
            </div>
            <div>
              <span>支付记录</span>
              <strong>{order.payments[0] ? `${order.payments[0].provider} ${order.payments[0].providerTradeNo ?? ""}` : "暂无"}</strong>
            </div>
            <div>
              <span>退款状态</span>
              <strong>{formatStatus(order.refundStatus)}</strong>
            </div>
            <p><LockKeyhole size={16} />质检和验收完成前不释放托管款。</p>
          </section>

          <section className="admin-order-detail-card">
            <h2><Clock3 size={18} />履约进度</h2>
            <ol className="admin-order-detail-timeline">
              {buildTimeline(order).map((item) => (
                <li className={item.done ? "done" : ""} key={item.label}>
                  <span />
                  <div>
                    <strong>{item.label}</strong>
                    <p>{item.detail}</p>
                  </div>
                  <em>{item.time}</em>
                </li>
              ))}
            </ol>
          </section>

          <section className="admin-order-detail-card admin-order-detail-warning">
            <h2><AlertTriangle size={18} />审计记录</h2>
            {order.auditLogs.length > 0 ? order.auditLogs.map((entry) => (
              <span key={entry.auditLogId}>
                <ShieldCheck size={16} />
                {entry.action} · {entry.statusSummary ?? entry.reason ?? formatDateTime(entry.createdAt)}
              </span>
            )) : (
              <span><ShieldCheck size={16} />暂无审计记录</span>
            )}
            <span><HandCoins size={16} />结算冻结会影响拥有者收款</span>
            <span><PackageCheck size={16} />改派前需确认执行责任归属</span>
          </section>
        </aside>
      </div>
    </AppShell>
  );
}

function Metric({ hint, label, primary, value }: { hint: string; label: string; primary?: boolean; value: string }) {
  return (
    <article className={primary ? "admin-order-detail-metric--primary" : undefined}>
      <span>{label}</span>
      <strong>{value}</strong>
      <p>{hint}</p>
    </article>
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

function buildServiceRecords(order: AdminOrderDetailView) {
  const refund = order.refunds[0];
  return [
    {
      type: "验收记录",
      status: formatStatus(order.aftersalesStatus),
      detail: order.qualityCheckStatus === "pending" ? "等待平台质检通过后进入雇主验收。" : "按当前订单状态继续处理验收节点。"
    },
    {
      type: "退款记录",
      status: refund ? formatStatus(refund.status) : "暂无退款",
      detail: refund ? `${refund.reason} · 申请 ${formatCny(refund.requestedAmountCents)}` : "当前订单无退款申请。"
    },
    {
      type: "结算记录",
      status: order.settlement ? formatStatus(order.settlement.status) : formatStatus(order.settlementStatus),
      detail: order.settlement?.blockedReason ?? `预计拥有者收入 ${formatCny(order.settlement?.ownerIncomeCents ?? 0)}`
    }
  ];
}

function buildTimeline(order: AdminOrderDetailView) {
  return [
    {
      label: "订单创建",
      time: formatTime(order.createdAt),
      detail: `${order.employerName ?? order.employerId} 提交订单`,
      done: true
    },
    {
      label: "付款托管",
      time: order.payments[0]?.paidAt ? formatTime(order.payments[0].paidAt) : "待付款",
      detail: order.payments[0] ? `托管金额 ${formatCny(order.payments[0].amountInCents)}` : "尚未找到支付记录",
      done: order.paymentStatus === "paid"
    },
    {
      label: "数字员工接单",
      time: order.dispatch ? formatTime(order.dispatch.acceptedAt) : "待派单",
      detail: order.dispatch ? `${order.workerName ?? order.dispatch.digitalWorkerId} 已接单` : "等待平台派单",
      done: Boolean(order.dispatch)
    },
    {
      label: "结果交付",
      time: order.callbacks[0] ? formatTime(order.callbacks[0].receivedAt) : "待交付",
      detail: order.callbacks[0]?.deliverySummary ?? order.callbacks[0]?.logSummary ?? "等待数字员工回传结果",
      done: order.callbacks.length > 0
    },
    {
      label: "平台质检",
      time: formatTime(order.updatedAt),
      detail: formatStatus(order.qualityCheckStatus),
      done: ["passed", "failed"].includes(order.qualityCheckStatus)
    },
    {
      label: "结算处理",
      time: order.settlement?.settledAt ? formatTime(order.settlement.settledAt) : "待结算",
      detail: order.settlement?.blockedReason ?? formatStatus(order.settlementStatus),
      done: order.settlementStatus === "settled"
    }
  ];
}

function buildStatusHint(order: AdminOrderDetailView): string {
  if (order.refundStatus !== "none") return "订单存在退款申请，平台需核对需求、交付结果和质检记录后处理托管款。";
  if (order.qualityCheckStatus === "pending") return "数字员工已回传结果，需平台完成质检后进入雇主验收。";
  if (order.workOrderStatus === "in_progress") return "数字员工正在处理任务，平台需关注截止时间和交付状态。";
  return "查看当前订单的派单、交付结果、验收、退款和结算上下文。";
}

function formatPaymentHint(order: AdminOrderDetailView): string {
  const payment = order.payments[0];
  if (!payment) return formatStatus(order.paymentStatus);
  return `${formatStatus(payment.status)} · ${payment.providerTradeNo ?? payment.provider}`;
}

function formatRisk(risk: AdminOrderDetailView["riskLevel"]): string {
  if (risk === "critical") return "高风险";
  if (risk === "warning") return "中风险";
  return "正常";
}

function formatStatus(status: string): string {
  const labels: Record<string, string> = {
    active: "处理中",
    applied: "已应用",
    blocked: "已阻断",
    delivered: "已回传",
    delivered_to_platform: "待平台质检",
    failed: "失败",
    in_progress: "处理中",
    none: "无",
    not_required: "无需质检",
    not_settleable: "不可结算",
    not_started: "未开始",
    paid: "已付款",
    passed: "已通过",
    pending: "待处理",
    received: "已收到",
    requested: "已申请",
    refund_requested: "退款中"
  };
  return labels[status] ?? status;
}

function formatCny(amountInCents: number): string {
  return `¥${Math.round(amountInCents / 100).toLocaleString("zh-CN")}`;
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(value));
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date(value));
}
