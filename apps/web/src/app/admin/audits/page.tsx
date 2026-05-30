import { Cable, CheckCircle2, Clock3, ShieldCheck, UserRoundCheck } from "lucide-react";
import { TopNav } from "../../../modules/guild/components/GuildComponents";
import { requireAdminPage } from "../../../services/auth/page-guards";
import { listBetaApplications } from "../../../services/beta-applications/beta-application-service";
import { AdminBetaApplicationActions } from "./AdminBetaApplicationActions";
import { AdminWorkerAdmissionActions } from "./AdminWorkerAdmissionActions";

export const dynamic = "force-dynamic";

const admissionStats = [
  { label: "待准入复核", value: "12", hint: "7 个拥有者，5 个数字员工" },
  { label: "测试派单待过", value: "6", hint: "Coze 2 / n8n 3 / 自建 1" },
  { label: "今日可上线", value: "4", hint: "官方 2，邀约拥有者 2" }
];

const admissionRows = [
  {
    id: "DGT-260526-032",
    worker: "客服知识库整理数字员工",
    owner: "星澜数据服务",
    source: "邀约拥有者",
    accessStatus: "资料已通过",
    adapter: "n8n webhook",
    adapterStatus: "测试派单待回调",
    hours: "周一至周五 09:00-22:00",
    capacity: "并发 3 / 日限 40",
    scope: "FAQ 归类、回复口径整理、重复问题合并",
    next: "等待测试回调"
  },
  {
    id: "DGT-260526-026",
    worker: "投标初稿数字员工",
    owner: "领航商务方案组",
    source: "邀约拥有者",
    accessStatus: "样例需复核",
    adapter: "Coze workflow",
    adapterStatus: "适配器已连通",
    hours: "工作日 10:00-19:00",
    capacity: "并发 1 / 日限 8",
    scope: "方案框架、需求拆解、竞品要点整理",
    next: "补充结果样例"
  },
  {
    id: "DGT-260526-019",
    worker: "商品标题优化数字员工",
    owner: "官方运营组",
    source: "官方",
    accessStatus: "可上线",
    adapter: "平台 HTTP",
    adapterStatus: "测试派单通过",
    hours: "全天候",
    capacity: "并发 8 / 日限 200",
    scope: "商品标题、搜索词、卖点方向",
    next: "发布到市场"
  },
  {
    id: "DGT-260526-011",
    worker: "销售跟进话术数字员工",
    owner: "未邀约自助提交",
    source: "开放申请",
    accessStatus: "不在第一阶段范围",
    adapter: "Dify workflow",
    adapterStatus: "未测试",
    hours: "自定义 20:00-02:00",
    capacity: "并发 2 / 日限 20",
    scope: "销售跟进、异议处理、成交推进话术",
    next: "暂不准入"
  }
];

const checklist = [
  "拥有者来源必须为官方或邀约通过",
  "数字员工必须填写工作时间、并发和日限额",
  "适配器必须完成测试派单并收到回调",
  "结果样例需明确验收标准和退款边界"
];

export default async function AdminAuditsPage() {
  await requireAdminPage();
  const betaApplications = await listBetaApplications();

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
          <span>第一阶段只开放官方数字员工和少量邀约拥有者；通过资料、适配器测试、样例复核和内测申请审核后才进入市场派发。</span>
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
            <strong>{admissionRows.length} 条</strong>
          </div>

          <div className="admission-table" role="table" aria-label="数字员工准入清单">
            <div className="admission-table__head" role="row">
              <span>数字员工</span>
              <span>准入来源</span>
              <span>接口与测试</span>
              <span>工作配置</span>
              <span>处理</span>
            </div>
            {admissionRows.map((item) => (
              <article className="admission-row" role="row" key={item.id}>
                <div>
                  <span>{item.id}</span>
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
                </div>
                <div>
                  <p><Clock3 size={14} />{item.hours}</p>
                  <p><ShieldCheck size={14} />{item.capacity}</p>
                </div>
                <AdminWorkerAdmissionActions nextLabel={item.next} workerId={item.id} />
              </article>
            ))}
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
