import { Cable, CheckCircle2, Clock3, ShieldCheck, UserRoundCheck } from "lucide-react";
import { TopNav } from "../../../modules/guild/components/GuildComponents";
import { requireAdminPage } from "../../../services/auth/page-guards";
import { listBetaApplications } from "../../../services/beta-applications/beta-application-service";
import { listAdminWorkerReviewQueue } from "../../../services/fulfillment/admin-worker-review-service";
import { AdminBetaApplicationActions } from "./AdminBetaApplicationActions";
import { AdminWorkerAdmissionActions } from "./AdminWorkerAdmissionActions";

export const dynamic = "force-dynamic";

const checklist = [
  "拥有者来源必须为官方或邀约通过",
  "数字员工必须填写工作时间、并发和日限额",
  "HTTP、n8n 或桥接服务必须完成测试派单；Gateway 需要专项联调复核",
  "结果样例需明确验收标准和退款边界"
];

export default async function AdminAuditsPage() {
  await requireAdminPage();
  const [betaApplications, workerQueue] = await Promise.all([
    listBetaApplications(),
    listAdminWorkerReviewQueue()
  ]);
  const admissionStats = [
    { label: "待准入复核", value: String(workerQueue.stats.pending), hint: `${workerQueue.stats.total} 个申请在队列中` },
    { label: "待补材料", value: String(workerQueue.stats.needsChanges), hint: `${workerQueue.stats.rejected} 个已驳回` },
    { label: "今日可上线", value: String(workerQueue.stats.canApprove), hint: "资料完整后可通过上线" }
  ];

  return (
    <main className="guild-shell blueprint-page app-page admin-shell admin-queue-page audit-page">
      <TopNav />

      <nav className="ops-subnav" aria-label="平台履约导航">
        <a href="/admin">履约台</a>
        <a href="/admin/audits">审核服务</a>
        <a href="/admin/refunds">退款仲裁</a>
        <a href="/admin/orders/ORD-260526-1024">订单处理</a>
      </nav>

      <header className="admin-queue-header admission-header">
        <div>
          <p>运营处理 / 数字员工准入</p>
          <h1>审核可上架和可派发的数字员工</h1>
          <span>第一阶段只开放官方数字员工和少量邀约拥有者；通过资料、接入测试、样例复核和内测申请审核后才进入市场派发。</span>
        </div>
        <div className="admin-header__actions admin-queue-header__actions" aria-label="审核快捷入口">
          <a href="#worker-admission-queue">数字员工准入</a>
          <a className="primary" href="#beta-application-review">
            <CheckCircle2 size={15} />内测审核
          </a>
        </div>
      </header>

      <section className="admin-metrics admin-queue-metrics audit-metrics" aria-label="准入处理概览">
        {admissionStats.map((stat) => (
          <article className="admin-metric admin-queue-metric" key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
            <em>{stat.hint}</em>
          </article>
        ))}
      </section>

      <section className="admin-panel admission-beta-panel" id="beta-application-review" aria-label="内测申请审核">
        <div className="admin-panel__head admin-queue-panel__head">
          <div>
            <span>内测名单</span>
            <h2>第一期内测申请审核</h2>
            <p>来自注册页的申请会进入这里。通过或驳回会调用真实审核 API，并刷新当前页面。</p>
          </div>
          <strong>{betaApplications.stats.pendingReview} 待审 / {betaApplications.stats.total} 总计</strong>
        </div>
        <div className="admission-beta-list">
          {betaApplications.items.length > 0 ? betaApplications.items.map((item) => (
            <article className="admission-beta-row" key={item.applicationId}>
              <div>
                <span>{item.applicationId}</span>
                <h3>{item.name}</h3>
                <p>{item.contact} · {item.roleLabel}</p>
                <em>{item.scenario}</em>
              </div>
              <strong className={`admission-tag admission-tag--${item.status}`}>
                {formatBetaStatus(item.status)}
              </strong>
              <AdminBetaApplicationActions applicationId={item.applicationId} status={item.status} />
            </article>
          )) : (
            <div className="admin-order-detail-empty">
              <strong>暂无内测申请</strong>
              <p>用户在注册页提交申请后，会显示在这里供后台审核。</p>
            </div>
          )}
        </div>
      </section>

      <section className="admission-layout" id="worker-admission-queue" aria-label="数字员工准入处理">
        <div className="admin-panel admission-table-panel">
          <div className="admin-panel__head admin-queue-panel__head">
            <div>
              <span>上架队列</span>
              <h2>数字员工准入清单</h2>
              <p>确认来源、接口、工作时间和测试回调状态后，再允许进入市场派发。</p>
            </div>
            <strong>{workerQueue.items.length} 条</strong>
          </div>

          <div className="admission-table" role="table" aria-label="数字员工准入清单">
            <div className="admission-table__head" role="row">
              <span>数字员工</span>
              <span>准入来源</span>
              <span>接入方式与测试</span>
              <span>工作配置</span>
              <span>处理</span>
            </div>
            {workerQueue.items.map((item) => (
              <article className="admission-row" role="row" key={item.digitalWorkerId}>
                <div>
                  <span>{item.digitalWorkerId}</span>
                  <h3>{item.worker}</h3>
                  <p>{item.owner}</p>
                  <em>{item.scope}</em>
                </div>
                <div>
                  <strong className={item.source === "开放申请" ? "admission-tag admission-tag--muted" : "admission-tag"}>
                    <UserRoundCheck size={13} />{item.source}
                  </strong>
                  <p>{item.accessStatus}</p>
                </div>
                <div>
                  <strong className="admission-tag admission-tag--blue"><Cable size={13} />{item.adapter}</strong>
                  <p>{item.adapterStatus}</p>
                  <p>{item.adapterLastTestAt ? `最近测试：${formatCompactDateTime(item.adapterLastTestAt)}` : "尚未测试"}</p>
                  <em>{item.adapterLastTestSummary}</em>
                </div>
                <div>
                  <p><Clock3 size={14} />{item.hours}</p>
                  <p><ShieldCheck size={14} />{item.capacity}</p>
                </div>
                <AdminWorkerAdmissionActions
                  adapterTestStatus={item.adapterTestStatus}
                  nextLabel={item.next}
                  workerId={item.digitalWorkerId}
                  verificationStatus={item.verificationStatus}
                />
              </article>
            ))}
            {workerQueue.items.length === 0 ? (
              <div className="admin-order-detail-empty">
                <strong>暂无数字员工准入申请</strong>
                <p>拥有者在 Studio 提交上架申请后，会进入这里供平台审核。</p>
              </div>
            ) : null}
          </div>
        </div>

        <aside className="admin-panel admission-rules">
          <h2><ShieldCheck size={18} />准入门禁</h2>
          <p>这些规则会同时作用于后台审核和派单选择，避免未通过的 Agent 被派到真实订单。</p>
          <ul>
            {checklist.map((item) => (
              <li key={item}><CheckCircle2 size={16} />{item}</li>
            ))}
          </ul>
        </aside>
      </section>
    </main>
  );
}

function formatBetaStatus(status: string): string {
  if (status === "approved") return "已通过";
  if (status === "rejected") return "已驳回";
  return "待审核";
}

function formatCompactDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}
