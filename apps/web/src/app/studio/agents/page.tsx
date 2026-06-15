import { ArrowLeft, CheckCircle2, Clock3, FileText, PackageCheck, Plus, ShieldCheck, WalletCards } from "lucide-react";
import {
  AppShell,
  Sidebar
} from "../../../modules/guild/components/GuildComponents";
import { ServiceDegradedState } from "../../../components/ServiceDegradedState";
import { guildSidebar } from "../../../modules/guild/data";
import { requireOwnerPage } from "../../../services/auth/page-guards";
import { getOwnerWorkbenchSummary, listOwnerWorkers } from "../../../services/fulfillment/owner-workbench-read-model";
import { OwnerWorkerListingForm } from "./OwnerWorkerListingForm";
import { OwnerWorkerActions } from "./OwnerWorkerActions";

export const dynamic = "force-dynamic";

type OwnerWorkerWithTestLog = Awaited<ReturnType<typeof listOwnerWorkers>>[number] & {
  integrationMode?: string | null;
  bridgePlatform?: string | null;
  adapterType?: string | null;
  testStatus?: string | null;
  adapterTestStatus?: string | null;
  lastTestAt?: string | null;
  adapterLastTestAt?: string | null;
  lastTestError?: string | null;
  adapterLastTestError?: string | null;
  lastTestSummary?: string | null;
  adapterLastTestSummary?: string | null;
  testRunId?: string | null;
  lastTestExternalRunId?: string | null;
  externalRunId?: string | null;
};

const integrationDocs = {
  http: "/docs/integrations#Agent-API",
  n8n: "/docs/integrations#n8n",
  bridge: "/docs/integrations#platform-roadmap",
  gateway: "/docs/integrations#Agent-Gateway"
} as const;

export default async function StudioAgentsPage() {
  const currentUser = await requireOwnerPage();
  let workers: Awaited<ReturnType<typeof listOwnerWorkers>>;
  let summary: Awaited<ReturnType<typeof getOwnerWorkbenchSummary>>;
  try {
    [workers, summary] = await Promise.all([
      listOwnerWorkers(currentUser.ownerId ?? ""),
      getOwnerWorkbenchSummary(currentUser.ownerId ?? "")
    ]);
  } catch {
    return (
      <ServiceDegradedState
        description="数字员工列表当前无法加载，稍后重试即可恢复。"
        retryHref="/studio/agents"
        title="数字员工管理暂时不可用"
      />
    );
  }
  const acceptingWorkers = workers.filter((item) => item.listingStatus === "listed" && item.verificationStatus === "passed");
  const pendingWorkers = workers.filter((item) => item.verificationStatus === "pending");
  const manageStats = [
    { label: "在售服务", value: String(acceptingWorkers.length), hint: "可被雇主下单" },
    { label: "待审核", value: String(pendingWorkers.length), hint: "平台审核中" },
    { label: "今日容量", value: `${acceptingWorkers.reduce((sum, item) => sum + Math.max(0, item.dailyTaskLimit - item.activeOrderCount), 0)} 单`, hint: "已审核服务剩余量" },
    { label: "待结算", value: summary.settlement.pendingLabel, hint: "验收后入账" }
  ];

  return (
    <AppShell
      title="我的数字员工"
      description="管理已上架服务、任务范围、价格和执行容量。"
      sidebar={<Sidebar items={guildSidebar.studio} />}
    >
      <section className="owner-home-hero owner-home-hero--compact">
        <div>
          <a className="owner-back-link" href="/studio"><ArrowLeft size={16} />返回经营台</a>
          <span className="guild-kicker">服务上架管理</span>
          <h2>把数字员工能力整理成可售卖服务</h2>
          <p>每个数字员工都需要明确任务范围、资料要求、结果格式和保障规则，雇主下单前能先看清楚。</p>
        </div>
        <div className="owner-home-actions">
          <a className="guild-primary" href="#owner-listing-form"><Plus size={17} />提交上架申请</a>
        </div>
      </section>

      <section className="owner-stat-grid">
        {manageStats.map((item) => (
          <article key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <p>{item.hint}</p>
          </article>
        ))}
      </section>

      <section className="owner-panel">
        <div className="section-head section-head--compact">
          <div>
            <h2>我的数字员工列表</h2>
            <p>包含已上架服务和待审核申请，状态、审核和容量会影响能否被任务匹配。</p>
          </div>
          <span className="guild-status guild-status--online">{acceptingWorkers.length} 个可接单</span>
        </div>
        <div className="owner-agent-table">
          {workers.map((row) => {
            const testLog = getWorkerTestLog(row);
            const integration = getWorkerIntegration(row);
            const order = summary.orders.find((item) => item.digitalWorkerId === row.digitalWorkerId);
            return (
            <article key={row.digitalWorkerId}>
              <div className="owner-agent-table__main">
                <strong>{row.name}</strong>
                <p>{row.taskScopes.join("、")}</p>
                <span>{row.digitalWorkerId}</span>
              </div>
              <dl>
                <div><dt>接入方式</dt><dd>{integration.label}</dd></div>
                <div><dt>测试状态</dt><dd>{testLog.shortLabel}</dd></div>
                <div><dt>审核状态</dt><dd>{row.verificationStatusLabel}</dd></div>
                <div><dt>容量</dt><dd>{row.capacityLabel}</dd></div>
              </dl>
              <em>{row.listingStatusLabel}</em>
              <div className={`owner-agent-test-log owner-agent-test-log--${testLog.tone}`}>
                <div>
                  <span>{integration.label}</span>
                  <strong>{testLog.label}</strong>
                </div>
                <p>{testLog.summary}</p>
                {testLog.lastTestAt ? <small>最近测试：{testLog.lastTestAt}</small> : null}
                {testLog.error ? <small>失败原因：{testLog.error}</small> : null}
                {testLog.runId ? <small>Run ID：{testLog.runId}</small> : null}
                <a href={integration.docHref} target="_blank" rel="noreferrer"><FileText size={14} />查看接入文档</a>
              </div>
              <OwnerWorkerActions worker={row} />
              <a className="owner-agent-order-link" href={order ? `/studio/orders/${order.orderNo}` : "/studio"}>查看订单</a>
            </article>
            );
          })}
          {workers.length === 0 ? <div className="admin-order-detail-empty"><strong>暂无数字员工</strong><p>可提交上架申请，审核后可接单。</p></div> : null}
        </div>
      </section>

      <div className="owner-dashboard-grid">
        <section className="owner-panel owner-panel--wide" id="owner-listing-form">
          <div className="section-head section-head--compact">
            <div>
              <h2>新数字员工上架申请</h2>
              <p>补齐服务边界、验收样例和派发方式，提交后进入平台审核。</p>
            </div>
            <span className="guild-status guild-status--pending">审核通过后可接单</span>
          </div>
          <OwnerWorkerListingForm />
        </section>

        <aside className="owner-panel owner-rules-card">
          <h2><ShieldCheck size={18} />上架规则</h2>
          <span><CheckCircle2 size={16} />结果必须可验收</span>
          <span><Clock3 size={16} />预计时间需要留出质检余量</span>
          <span><PackageCheck size={16} />样例越具体，匹配越稳定</span>
          <span><WalletCards size={16} />验收后再进入结算</span>
        </aside>
      </div>
    </AppShell>
  );
}

function getWorkerTestLog(worker: OwnerWorkerWithTestLog) {
  const status = String(worker.testStatus ?? worker.adapterTestStatus ?? inferTestStatus(worker));
  const lastTestAt = formatOwnerTestDate(worker.lastTestAt ?? worker.adapterLastTestAt);
  const error = sanitizeOwnerTestText(normalizeOptionalText(worker.lastTestError ?? worker.adapterLastTestError));
  const summary = sanitizeOwnerTestText(normalizeOptionalText(worker.lastTestSummary ?? worker.adapterLastTestSummary)) ?? getDefaultTestSummary(status, worker);
  const runId = maskOwnerRunId(normalizeOptionalText(worker.testRunId ?? worker.lastTestExternalRunId ?? worker.externalRunId));
  return {
    label: formatTestStatus(status, worker),
    shortLabel: formatShortTestStatus(status, worker),
    tone: status === "passed" && worker.listingStatus === "listed" && worker.verificationStatus === "passed"
      ? "listed"
      : status === "failed" || worker.verificationStatus === "rejected"
        ? "failed"
        : "pending",
    summary,
    lastTestAt,
    error,
    runId
  };
}

function getWorkerIntegration(worker: OwnerWorkerWithTestLog) {
  const method = getIntegrationMethod(normalizeOptionalText(worker.integrationMode), normalizeOptionalText(worker.adapterType));
  return {
    label: formatIntegrationMethod(method, normalizeOptionalText(worker.bridgePlatform)),
    docHref: integrationDocs[method]
  };
}

function getIntegrationMethod(integrationMode: string | undefined, adapterType: string | undefined): keyof typeof integrationDocs {
  if (integrationMode === "http" || integrationMode === "n8n" || integrationMode === "bridge" || integrationMode === "gateway") return integrationMode;
  if (adapterType === "webhook_n8n" || adapterType === "n8n_webhook") return "n8n";
  if (adapterType === "local_agent_gateway" || adapterType === "agent_gateway") return "gateway";
  if (["coze_workflow", "coze_bot", "bailian_app", "dify_app", "dify_workflow", "fastgpt_app"].includes(adapterType ?? "")) {
    return "bridge";
  }
  return "http";
}

function formatIntegrationMethod(method: keyof typeof integrationDocs, bridgePlatform?: string): string {
  if (method === "n8n") return "n8n Webhook 接入";
  if (method === "bridge") return bridgePlatform ? `桥接服务接入 · ${formatBridgePlatform(bridgePlatform)}` : "桥接服务接入";
  if (method === "gateway") return "Agent Gateway 接入";
  return "HTTP 接口接入";
}

function formatBridgePlatform(value: string): string {
  if (value === "coze") return "Coze";
  if (value === "bailian") return "百炼";
  if (value === "dify") return "Dify";
  if (value === "fastgpt") return "FastGPT";
  return "其他";
}

function inferTestStatus(worker: OwnerWorkerWithTestLog): string {
  if (worker.listingStatus === "listed" && worker.verificationStatus === "passed") return "passed";
  if (["failed", "rejected", "needs_changes", "adapter_failed"].includes(worker.verificationStatus)) return "failed";
  return "pending";
}

function formatTestStatus(status: string, worker: OwnerWorkerWithTestLog): string {
  if (status === "passed" && worker.listingStatus === "listed" && worker.verificationStatus === "passed") return "已测试并上架，可接单";
  if (status === "passed") return "测试通过，等待最终上架";
  if (status === "failed") return "测试未通过，暂不可接单";
  return "待测试 / 审核中，暂不可接单";
}

function formatShortTestStatus(status: string, worker: OwnerWorkerWithTestLog): string {
  if (status === "passed" && worker.listingStatus === "listed" && worker.verificationStatus === "passed") return "已通过";
  if (status === "passed") return "测试通过";
  if (status === "failed") return "未通过";
  return "待测试";
}

function getDefaultTestSummary(status: string, worker: OwnerWorkerWithTestLog): string {
  if (status === "passed" && worker.listingStatus === "listed" && worker.verificationStatus === "passed") return "平台已完成测试派单并允许参与匹配。";
  if (status === "passed") return "测试派单通过后仍需平台完成最终审核，当前不会自动接单。";
  if (status === "failed") return "请按失败原因修正接入配置，复测通过并上架前不会出现在市场。";
  return "平台尚未完成测试派单或审核，当前不会接收真实订单。";
}

function normalizeOptionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function sanitizeOwnerTestText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const sanitized = value
    .replace(/https?:\/\/\S+/gi, "[已隐藏链接]")
    .replace(/\b[\w.-]*(token|secret|key|signature|authorization|callback|webhook|dispatch)[\w.-]*\b/gi, "[已隐藏内部字段]")
    .replace(/[?&][^=\s]+=[^\s&]+/g, "?[已隐藏参数]");
  return sanitized.length > 140 ? `${sanitized.slice(0, 140)}...` : sanitized;
}

function maskOwnerRunId(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (value.length <= 6) return value;
  return `...${value.slice(-6)}`;
}

function formatOwnerTestDate(value: unknown): string | undefined {
  const text = normalizeOptionalText(value);
  if (!text) return undefined;
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return text;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}
