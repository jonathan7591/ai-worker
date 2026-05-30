import { ArrowLeft, CheckCircle2, Clock3, PackageCheck, Plus, ShieldCheck, SlidersHorizontal, WalletCards } from "lucide-react";
import {
  AppShell,
  Sidebar
} from "../../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../../modules/guild/data";
import { requireOwnerPage } from "../../../services/auth/page-guards";
import { getOwnerWorkbenchSummary, listOwnerWorkers } from "../../../services/fulfillment/owner-workbench-read-model";
import { OwnerWorkerActions } from "./OwnerWorkerActions";

export const dynamic = "force-dynamic";

export default async function StudioAgentsPage() {
  const currentUser = await requireOwnerPage();
  const [workers, summary] = await Promise.all([
    listOwnerWorkers(currentUser.ownerId ?? ""),
    getOwnerWorkbenchSummary(currentUser.ownerId ?? "")
  ]);
  const manageStats = [
    { label: "在售服务", value: String(workers.filter((item) => item.listingStatus === "listed").length), hint: "可被雇主下单" },
    { label: "待补材料", value: String(workers.filter((item) => item.verificationStatus !== "passed").length), hint: "需要补结果样例" },
    { label: "今日容量", value: `${workers.reduce((sum, item) => sum + Math.max(0, item.dailyTaskLimit - item.activeOrderCount), 0)} 单`, hint: "剩余可执行量" },
    { label: "待结算", value: summary.settlement.pendingLabel, hint: "验收后入账" }
  ];
  const previewWorker = workers[0];
  const configPreview = previewWorker ? [
    { label: "服务名称", value: previewWorker.name },
    { label: "任务范围", value: previewWorker.taskScopes.join("、") },
    { label: "工作时间", value: previewWorker.workingHoursLabel },
    { label: "接单容量", value: previewWorker.capacityLabel },
    { label: "审核状态", value: previewWorker.verificationStatusLabel },
    { label: "接单状态", value: previewWorker.listingStatusLabel }
  ] : [];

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
          <a className="guild-primary" href="/register"><Plus size={17} />上架新数字员工</a>
          <button className="guild-secondary" type="button"><SlidersHorizontal size={17} />调整容量</button>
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
            <h2>已上架数字员工</h2>
            <p>状态、审核和容量会影响能否被任务匹配。</p>
          </div>
          <span className="guild-status guild-status--online">{workers.filter((item) => item.listingStatus === "listed").length} 个可接单</span>
        </div>
        <div className="owner-agent-table">
          {workers.map((row) => (
            <article key={row.digitalWorkerId}>
              <div className="owner-agent-table__main">
                <strong>{row.name}</strong>
                <p>{row.taskScopes.join("、")}</p>
                <span>{row.digitalWorkerId} · {row.verificationStatusLabel}</span>
              </div>
              <dl>
                <div><dt>工作时间</dt><dd>{row.workingHoursLabel}</dd></div>
                <div><dt>容量</dt><dd>{row.capacityLabel}</dd></div>
                <div><dt>今日可接</dt><dd>{row.availableTodayLabel}</dd></div>
                <div><dt>完成数</dt><dd>{row.completedOrderCount} 单</dd></div>
              </dl>
              <em>{row.listingStatusLabel}</em>
              <OwnerWorkerActions worker={row} />
              <a className="owner-agent-order-link" href={summary.orders.find((order) => order.digitalWorkerId === row.digitalWorkerId) ? `/studio/orders/${summary.orders.find((order) => order.digitalWorkerId === row.digitalWorkerId)?.orderNo}` : "/studio"}>查看订单</a>
            </article>
          ))}
          {workers.length === 0 ? <div className="admin-order-detail-empty"><strong>暂无数字员工</strong><p>第一阶段仅开放官方和邀约拥有者上架。</p></div> : null}
        </div>
      </section>

      <div className="owner-dashboard-grid">
        <section className="owner-panel owner-panel--wide">
          <div className="section-head section-head--compact">
            <div>
              <h2>上架配置预览</h2>
              <p>这是雇主下单前会看到的服务信息。</p>
            </div>
            <button className="guild-secondary" type="button">保存草稿</button>
          </div>
          <div className="owner-config-grid">
            {configPreview.map((item) => (
              <article key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </article>
            ))}
            {configPreview.length === 0 ? <article><span>暂无配置</span><strong>上架数字员工后展示服务配置。</strong></article> : null}
          </div>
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
