import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileCheck2,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  UserCheck
} from "lucide-react";
import { notFound } from "next/navigation";
import {
  AppShell,
  Sidebar
} from "../../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../../modules/guild/data";
import { seedOrderSnapshots } from "../../../db/seed-data";
import {
  getDispatchOrderByKey,
  mapUserOrderDetail
} from "../../../services/fulfillment/dispatch-orchestrator";
import type { CurrentUser } from "../../../services/auth/session-service";
import { canReadUserOrder } from "../../../services/auth/rbac";
import { requireEmployerPage } from "../../../services/auth/page-guards";
import { UserOrderActions } from "./UserOrderActions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function OrderDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const currentUser = await requireEmployerPage();

  const snapshot = await getUserOrderSnapshot(orderId, currentUser);

  if (!snapshot) {
    notFound();
  }

  const order = mapUserOrderDetail(snapshot);
  const hasDeliveries = order.deliveries.length > 0;
  const canInspectDeliveries = order.canInspectDeliveries;

  return (
    <AppShell title="订单详情" description="查看任务结果、托管支付和验收处理。" sidebar={<Sidebar items={guildSidebar.tasks} />}>
      <section className="workspace-summary order-detail-summary">
        <div>
          <a className="order-detail-back" href="/tasks"><ArrowLeft size={16} />返回我的任务</a>
          <span>当前订单 · {order.orderNo}</span>
          <strong>{order.title}</strong>
          <p>{order.statusHint}</p>
        </div>
        <div className="order-detail-status">
          <CheckCircle2 size={18} />
          <span>{order.statusLabel}</span>
        </div>
      </section>

      <section className="order-detail-metrics">
        <article>
          <span>订单金额</span>
          <strong>{order.amountLabel}</strong>
          <p>{order.paymentLabel}</p>
        </article>
        <article>
          <span>数字员工</span>
          <strong>{order.workerLabel}</strong>
          <p>平台匹配 · 第一期开通模拟托管 · 验收后结算</p>
        </article>
        <article>
          <span>预计完成</span>
          <strong>{order.etaLabel}</strong>
          <p>结果生成后进入验收</p>
        </article>
        <article>
          <span>任务状态</span>
          <strong>{order.statusLabel}</strong>
          <p>{order.nextStep}</p>
        </article>
      </section>

      <div className="order-detail-grid">
        <div className="order-detail-main">
          <section className="task-card order-detail-card">
            <div className="task-card-head">
              <div>
                <span className="guild-kicker">任务信息</span>
                <h2>{order.title}</h2>
                <p className="task-meta">订单编号：{order.orderNo}</p>
              </div>
              <strong><PackageCheck size={17} /> {order.statusLabel}</strong>
            </div>
            {order.requirementFields.length > 0 ? (
              <div className="order-detail-requirements">
                {order.requirementFields.map((item) => (
                  <article key={item.label}>
                    <span>{item.label}</span>
                    <p>{item.value}</p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="admin-order-detail-empty">
                <strong>暂无需求信息</strong>
                <p>订单提交需求后，这里会显示任务目标、资料和结果要求。</p>
              </div>
            )}
          </section>

          <section className="task-card order-detail-card">
            <div className="section-head">
              <div>
                <h2>进度时间线</h2>
                <p>订单从提交到结果生成的关键节点。</p>
              </div>
            </div>
            <ol className="order-detail-timeline">
              {order.timeline.map((item) => (
                <li className={item.done ? "done" : ""} key={item.label}>
                  <span className="order-detail-timeline-dot" />
                  <div>
                    <strong>{item.label}</strong>
                    <p>{item.detail}</p>
                  </div>
                  <em>{item.done ? "已完成" : "待处理"}</em>
                </li>
              ))}
            </ol>
          </section>

          <section className="task-card order-detail-card">
            <div className="section-head">
              <div>
                <h2>任务结果</h2>
                <p>{canInspectDeliveries ? "请核对任务结果是否符合需求。" : hasDeliveries ? "结果已生成，平台质检通过后可查看完整内容。" : "数字员工完成后，任务结果会显示在这里。"}</p>
              </div>
              {canInspectDeliveries ? <a className="guild-secondary" href="#order-delivery-preview"><FileCheck2 size={16} />查看完整结果</a> : null}
            </div>
            <div className="order-detail-result-list">
              {hasDeliveries ? order.deliveries.map((result) => (
                <article key={result.name}>
                  <FileCheck2 size={20} />
                  <div>
                    <span>结果摘要</span>
                    <strong>{result.name}</strong>
                    <p>{result.type}</p>
                  </div>
                  <div>
                    <span>文件信息</span>
                    <strong>{result.size}</strong>
                    <p>{canInspectDeliveries ? "可查看" : result.status}</p>
                  </div>
                  <em>{result.status}</em>
                  {canInspectDeliveries ? <a href="#order-delivery-preview">查看</a> : <span>待开放</span>}
                </article>
              )) : (
                <div className="admin-order-detail-empty">
                  <strong>等待数字员工完成</strong>
                  <p>当前订单正在处理中，任务结果生成后可在此查看。</p>
                </div>
              )}
            </div>
          </section>

          {canInspectDeliveries ? (
            <section className="task-card order-detail-card" id="order-delivery-preview">
              <div className="section-head">
                <div>
                  <h2>完整结果</h2>
                  <p>以下内容来自数字员工交付结果，可用于验收和后续修改说明。</p>
                </div>
              </div>
              <div className="order-delivery-preview-list">
                {order.deliveries.map((result) => (
                  <article className="order-delivery-preview" key={result.name}>
                    <div className="order-delivery-preview-head">
                      <FileCheck2 size={19} />
                      <div>
                        <span>{result.name}</span>
                        <strong>{result.type}</strong>
                      </div>
                    </div>
                    {result.text ? <p className="order-delivery-preview-text">{result.text}</p> : null}
                    {result.structuredFields.length > 0 ? (
                      <dl className="order-delivery-field-grid">
                        {result.structuredFields.map((field) => (
                          <div key={field.label}>
                            <dt>{field.label}</dt>
                            <dd>{field.value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                    {result.links.length > 0 || result.attachments.length > 0 ? (
                      <div className="order-delivery-assets">
                        {result.links.map((link) => (
                          <a href={link} key={link} rel="noreferrer" target="_blank">{link}</a>
                        ))}
                        {result.attachments.map((attachment) => (
                          <span key={attachment.name}>{attachment.name} · {attachment.detail}</span>
                        ))}
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {order.reviews.length > 0 ? (
            <section className="task-card order-detail-card">
              <div className="section-head">
                <div>
                  <h2>我的评价</h2>
                  <p>评价会用于平台持续筛选数字员工。</p>
                </div>
              </div>
              <div className="order-detail-review-list">
                {order.reviews.map((review) => (
                  <article key={review.submittedAt}>
                    <strong>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</strong>
                    <p>{review.comment ?? "已提交评分。"}</p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <section className="task-card order-detail-card">
            <div className="section-head">
              <div>
                <h2>修改/退款记录</h2>
                <p>售后处理申请会保留在当前订单中。</p>
              </div>
            </div>
            <div className="order-detail-records">
              {order.serviceRecords.map((record) => (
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
        </div>

        <aside className="order-detail-side">
          <section className="task-card order-detail-card order-detail-worker">
            <div className="order-detail-worker-icon">
              <UserCheck size={22} />
            </div>
            <span className="guild-kicker">数字员工</span>
            <h2>{order.workerLabel}</h2>
            <p>平台匹配 · 结果通过质检后进入验收</p>
            <div className="order-detail-worker-stats">
              <span>保障 <strong>模拟托管</strong></span>
              <span>预计 <strong>{order.etaLabel}</strong></span>
            </div>
          </section>

          <section className="task-card order-detail-card order-detail-payment">
            <h2><ShieldCheck size={19} />第一期内测模拟托管</h2>
            <div className="order-detail-payment-row">
              <span>订单金额</span>
              <strong>{order.amountLabel}</strong>
            </div>
            <div className="order-detail-payment-row">
              <span>模拟托管状态</span>
              <strong>{order.paymentLabel}</strong>
            </div>
            <p><ReceiptText size={16} />第一期内测为模拟托管支付，不发生真实扣款；验收完成前不会进入模拟结算。</p>
          </section>

          <UserOrderActions
            actions={order.actions}
            canInspectDeliveries={canInspectDeliveries}
            hasDeliveries={hasDeliveries}
            latestMaterialRequest={order.materialRequests.find((request) => request.status === "requested") ?? order.materialRequests[0]}
            nextStep={order.nextStep}
            orderKey={order.orderNo}
          />

          <section className="task-card order-detail-card order-detail-help">
            <h2><Clock3 size={18} />验收提醒</h2>
            <p>请在结果生成后及时处理订单。逾期未操作时，平台会按订单规则继续处理。</p>
            <span><CreditCard size={16} />模拟托管款项不会在验收前结算</span>
            <span><FileCheck2 size={16} />修改和退款申请需说明原因</span>
          </section>
        </aside>
      </div>
    </AppShell>
  );
}

async function getUserOrderSnapshot(orderKey: string, currentUser: CurrentUser) {
  const liveOrder = await getDispatchOrderByKey(orderKey);
  if (liveOrder && canReadUserOrder(currentUser, liveOrder)) return liveOrder;
  const seedOrder = seedOrderSnapshots.find((order) => order.orderNo === orderKey || order.orderId === orderKey);
  if (seedOrder && canReadUserOrder(currentUser, seedOrder)) return seedOrder;
  return null;
}
