import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileArchive,
  ReceiptText,
  ShieldCheck,
  WalletCards
} from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  Sidebar
} from "../../../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../../../modules/guild/data";
import { requireOwnerPage } from "../../../../services/auth/page-guards";
import {
  getOwnerOrderDetail,
  type OwnerOrderDetailView
} from "../../../../services/fulfillment/owner-workbench-read-model";
import { OwnerOrderActions } from "./OwnerOrderActions";

export const dynamic = "force-dynamic";

export default async function StudioOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const currentUser = await requireOwnerPage();
  const { orderId } = await params;
  const order = await getOwnerOrderDetail(currentUser.ownerId ?? "", orderId);

  if (!order) {
    notFound();
  }

  const latestRevision = order.revisionRequests[0];
  const latestRefund = order.refundCases[0];
  const isRevisionOrder = order.orderStatus === "revision_requested";
  const canSubmitDelivery = ["assigned", "in_progress", "revision_requested"].includes(order.orderStatus);
  const canRespondRefund = ["requested", "under_review", "owner_responding", "platform_arbitrating"].includes(order.refundStatus);

  return (
    <AppShell
      title="任务运行详情"
      description="查看任务输入、执行状态和交付结果，平台质检后进入验收。"
      sidebar={<Sidebar items={guildSidebar.studio} />}
    >
      <section className="owner-home-hero owner-home-hero--compact">
        <div>
          <a className="owner-back-link" href="/studio"><ArrowLeft size={16} />返回经营台</a>
          <span className="guild-kicker">当前订单 · {order.orderNo}</span>
          <h2>{order.taskTitle}</h2>
          <p>{order.employerName} 已托管付款。平台已把任务派发给数字员工，完成后结果会进入平台质检。</p>
        </div>
        <div className="owner-order-status">
          <span>{order.orderStatusLabel}</span>
          <strong>{order.deadlineLabel}</strong>
        </div>
      </section>

      <section className="owner-stat-grid">
        <Metric label="托管金额" value={formatCny(order.amountInCents)} hint="雇主已付款托管" />
        <Metric label="数字员工" value={order.workerName ?? "待匹配"} hint={order.digitalWorkerId ? `服务编号 ${order.digitalWorkerId.slice(-4)}` : "暂无"} />
        <Metric label="处理状态" value={order.priorityLabel} hint={order.nextAction} />
        <Metric label="预计收入" value={formatCny(order.ownerIncomeCents)} hint={formatStatus(order.settlementStatus)} />
      </section>

      <div className="owner-order-grid">
        <main className="owner-order-main">
          <section className="owner-panel" id="owner-delivery-results">
            <div className="section-head section-head--compact">
              <div>
                <h2>雇主需求</h2>
                <p>这些字段已随平台派单发送给数字员工。</p>
              </div>
              <span className="guild-status guild-status--online">输入已校验</span>
            </div>
            <div className="owner-requirement-grid">
              {order.requirementFields.length > 0 ? order.requirementFields.map((item) => (
                <article key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                </article>
              )) : <EmptyBlock title="暂无结构化需求" desc="该订单暂未提交可展示的需求字段。" />}
            </div>
          </section>

          <section className="owner-panel">
            <div className="section-head section-head--compact">
              <div>
                <h2>任务输入资料</h2>
                <p>用户提供的附件和资料会作为执行输入保留。</p>
              </div>
            </div>
            <div className="owner-material-list">
              {order.requirementAttachments.length > 0 ? order.requirementAttachments.map((file) => (
                <article key={file.id}>
                  <FileArchive size={20} />
                  <div>
                    <strong>{file.name}</strong>
                    <p>{file.sizeLabel ?? "附件"}</p>
                  </div>
                  <span>已随任务转发</span>
                </article>
              )) : <EmptyBlock title="暂无附件" desc="本订单没有额外附件。" />}
            </div>
          </section>

          <section className="owner-panel">
            <div className="section-head section-head--compact">
              <div>
                <h2>交付结果</h2>
                <p>数字员工完成后，结果会在这里留存并进入平台质检。</p>
              </div>
              <span className="guild-status">{order.deliveries.length > 0 || order.callbacks.length > 0 ? "已有结果" : "等待交付"}</span>
            </div>
            <div className="owner-callback-summary">
              {buildResultCards(order).map((item) => (
                <article key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                  <p>{item.hint}</p>
                </article>
              ))}
            </div>
          </section>

          {latestRevision ? (
            <section className="owner-panel owner-exception-card owner-exception-card--revision">
              <div className="section-head section-head--compact">
                <div>
                  <h2><AlertTriangle size={18} />修改要求</h2>
                  <p>雇主提交了返修意见，请按意见重新交付后进入平台质检。</p>
                </div>
                <span className="guild-status">{formatStatus(latestRevision.status)}</span>
              </div>
              <p>{latestRevision.reason}</p>
              <small>{formatDateTime(latestRevision.requestedAt)}</small>
            </section>
          ) : null}

          {latestRefund ? (
            <section className="owner-panel owner-exception-card owner-exception-card--refund">
              <div className="section-head section-head--compact">
                <div>
                  <h2><AlertTriangle size={18} />退款申请</h2>
                  <p>结算已临时冻结，请提交说明供平台处理。</p>
                </div>
                <span className="guild-status">{formatStatus(latestRefund.status)}</span>
              </div>
              <div className="owner-refund-summary">
                <article>
                  <span>申请金额</span>
                  <strong>{formatCny(latestRefund.requestedAmountInCents)}</strong>
                </article>
                <article>
                  <span>申请原因</span>
                  <strong>{latestRefund.reason}</strong>
                </article>
              </div>
              {latestRefund.evidence.length > 0 ? (
                <div className="owner-material-list">
                  {latestRefund.evidence.map((file) => (
                    <article key={file.id}>
                      <FileArchive size={20} />
                      <div>
                        <strong>{file.name}</strong>
                        <p>{file.sizeLabel ?? "退款证据"}</p>
                      </div>
                      <span>退款证据</span>
                    </article>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}
        </main>

        <aside className="owner-order-side">
          <OwnerOrderActions
            canRespondRefund={canRespondRefund}
            canSubmitDelivery={canSubmitDelivery}
            deliveryActionLabel={isRevisionOrder ? "重新提交交付" : "提交交付结果"}
            hasDeliveries={order.deliveries.length > 0 || order.callbacks.length > 0}
            latestMaterialRequest={order.materialRequests[0]}
            refundCase={latestRefund}
            orderKey={order.orderNo}
          />

          <section className="owner-panel">
            <h2><Clock3 size={18} />派单进度</h2>
            <ol className="owner-order-timeline">
              {order.timeline.map((item) => (
                <li className={item.done ? "done" : ""} key={item.label}>
                  <span />
                  <div>
                    <strong>{item.label}</strong>
                    <p>{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className="owner-panel owner-quality-card">
            <h2><ShieldCheck size={18} />质检清单</h2>
            {["结果摘要", "附件引用", "需求匹配", "异常说明"].map((item) => (
              <span key={item}><CheckCircle2 size={15} />{item}</span>
            ))}
          </section>

          <section className="owner-panel owner-money-card">
            <h2><WalletCards size={18} />结算</h2>
            <p><ReceiptText size={16} />用户确认完成后，托管金额进入结算流程。</p>
            <strong>{formatCny(order.ownerIncomeCents)}</strong>
            {order.settlement?.blockedReason ? <span>{order.settlement.blockedReason}</span> : null}
          </section>
        </aside>
      </div>
    </AppShell>
  );
}

function Metric({ hint, label, value }: { hint: string; label: string; value: string }) {
  return (
    <article>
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

function buildResultCards(order: OwnerOrderDetailView) {
  const latestDelivery = order.deliveries[0];
  const latestCallback = order.callbacks[0];
  return [
    {
      label: "最近结果",
      value: latestDelivery?.summary ?? latestCallback?.deliverySummary ?? "等待数字员工交付",
      hint: latestDelivery ? formatDateTime(latestDelivery.submittedAt) : latestCallback ? formatDateTime(latestCallback.receivedAt) : "完成后展示摘要"
    },
    {
      label: "质检状态",
      value: formatStatus(order.qualityCheckStatus),
      hint: "平台质检会影响验收和结算"
    },
    {
      label: "售后影响",
      value: formatStatus(order.refundStatus),
      hint: order.refundStatus === "none" ? "暂无退款申请" : "退款会影响结算"
    }
  ];
}

function formatCny(amountInCents: number): string {
  if (amountInCents % 100 === 0) return `¥${(amountInCents / 100).toLocaleString("zh-CN")}`;
  return `¥${(amountInCents / 100).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function formatStatus(status: string): string {
  const labels: Record<string, string> = {
    applied: "已记录",
    blocked: "已冻结",
    failed: "异常",
    in_progress: "处理中",
    none: "无售后",
    not_required: "无需质检",
    not_settleable: "暂不可结算",
    owner_responding: "已提交说明",
    passed: "已通过",
    pending: "待处理",
    requested: "处理中",
    redelivered: "已重新交付",
    settleable: "可结算"
  };
  return labels[status] ?? status;
}
