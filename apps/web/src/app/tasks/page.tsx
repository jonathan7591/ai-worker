import {
  CheckCircle2,
  Clock3,
  MessageSquareText,
  ShieldCheck
} from "lucide-react";
import {
  AppShell,
  Sidebar,
  WorkLog
} from "../../modules/guild/components/GuildComponents";
import { guildSidebar, taskTimeline, workLogs } from "../../modules/guild/data";
import { seedOrderSnapshots } from "../../db/seed-data";
import {
  listEmployerDispatchOrders,
  mapUserOrderListItem,
  type UserOrderListItem
} from "../../services/fulfillment/dispatch-orchestrator";
import { seedEmployerId } from "../../services/fulfillment/demo-session";
import type { CurrentUser } from "../../services/auth/session-service";
import { requireEmployerPage } from "../../services/auth/page-guards";

export const dynamic = "force-dynamic";

export default async function TaskCockpitPage({
  searchParams
}: {
  searchParams?: Promise<{ orderNo?: string }>;
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const currentUser = await requireEmployerPage();

  const focusedOrderNo = resolvedSearchParams?.orderNo;
  const orders = await getUserTaskOrders(currentUser);
  const taskStats = buildTaskStats(orders);
  const currentOrder = orders.find((item) => item.orderNo === focusedOrderNo) ?? orders[0];

  if (!currentOrder) {
    return (
      <AppShell title="我的任务" description="查看当前任务进度、任务结果和下一步操作。" sidebar={<Sidebar items={guildSidebar.tasks} />}>
        <section className="workspace-summary task-summary">
          <div>
            <span>暂无任务</span>
            <strong>发布第一个任务，让数字员工开始处理</strong>
            <p>提交任务需求后，平台会安排合适的数字员工处理，并在这里展示进度、结果和售后入口。</p>
          </div>
          <div className="task-summary-actions">
            <a className="guild-primary" href="/checkout">发布任务</a>
            <a className="guild-secondary" href="/">浏览可交付任务</a>
          </div>
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell title="我的任务" description="查看当前任务进度、任务结果和下一步操作。" sidebar={<Sidebar items={guildSidebar.tasks} />}>
      <section className="workspace-summary task-summary">
        <div>
          <span>当前订单 · {currentOrder.orderNo}</span>
          <strong>{currentOrder.title}</strong>
          <p>平台已记录需求、资料、第一期内测模拟托管支付和预计完成时间。你可以用订单号查看状态、结果内容和后续处理。</p>
        </div>
        <div className="task-summary-actions">
          <a className="guild-primary" href={`/tasks/${currentOrder.orderNo}`}>查看订单详情</a>
          <a className="guild-secondary" href="/checkout">再发布一个任务</a>
        </div>
      </section>

      <section className="task-stat-grid">
        {taskStats.map((item) => (
          <article key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <p>{item.hint}</p>
          </article>
        ))}
      </section>

      <div className="task-cockpit-grid">
        <section className="task-card task-current-card">
          <div className="task-card-head">
            <div>
              <span className="guild-kicker">{currentOrder.statusLabel}</span>
              <h2>{currentOrder.title}</h2>
              <p className="task-meta">订单号：{currentOrder.orderNo} · 数字员工：{currentOrder.workerLabel} · 预计完成：{currentOrder.etaLabel}</p>
            </div>
            <strong><Clock3 size={17} /> {currentOrder.nextStep}</strong>
          </div>
          <ol className="task-flow-grid">
            {buildOrderTimeline(currentOrder.statusLabel).map((item) => (
              <li className={item.done ? "done" : ""} key={item.label}>
                <span />
                <strong>{item.label}</strong>
              </li>
            ))}
          </ol>
        </section>

        <div className="task-side-stack">
          <section className="task-card">
            <h2>最新进度</h2>
            <WorkLog items={workLogs} />
          </section>

          <section className="task-card task-action-card">
            <h2>下一步操作</h2>
            <p>{getTaskActionHint(currentOrder.statusLabel)}</p>
            <div>
              <a className="guild-primary" href={`/tasks/${currentOrder.orderNo}`}>查看状态</a>
              <a className="guild-secondary" href={`/tasks/${currentOrder.orderNo}`}>{currentOrder.statusLabel === "待验收" || currentOrder.statusLabel === "已完成" ? "查看结果" : "查看详情"}</a>
            </div>
          </section>
        </div>
      </div>

      <section className="profile-section">
        <div className="section-head">
          <div>
            <h2>全部任务</h2>
            <p>按状态查看你发布过的任务，平台会保留结果记录、验收状态和售后入口。</p>
          </div>
          <a className="guild-secondary" href="/checkout">发布新任务</a>
        </div>
        <div className="task-order-list">
          {orders.map((item) => (
            <article className={item.orderNo === currentOrder.orderNo ? "is-current" : ""} key={item.orderId}>
              <div>
                <span>{item.orderNo}</span>
                <strong>{item.title}</strong>
                <p>{item.workerLabel}</p>
              </div>
              <em>{item.statusLabel}</em>
              <span>{item.etaLabel}</span>
              <strong>{item.amountLabel}</strong>
              <a href={`/tasks/${item.orderNo}`}>{item.nextStep}</a>
            </article>
          ))}
        </div>
      </section>

      <section className="task-assurance-strip">
        <span><ShieldCheck size={18} />内测模拟托管支付</span>
        <span><CheckCircle2 size={18} />任务结果可验收</span>
        <span><MessageSquareText size={18} />异常可申请处理</span>
      </section>
    </AppShell>
  );
}

async function getUserTaskOrders(currentUser: CurrentUser): Promise<UserOrderListItem[]> {
  const liveOrders = await listEmployerDispatchOrders(currentUser.userId, 20);
  const fallbackOrders = currentUser.userId === seedEmployerId
    ? seedOrderSnapshots.filter((order) => order.employerId === seedEmployerId)
    : [];
  const source = liveOrders.length > 0 ? liveOrders : fallbackOrders;
  return source.map(mapUserOrderListItem);
}

function buildOrderTimeline(statusLabel: string) {
  const doneCount = statusLabel === "待托管支付" ? 1
    : statusLabel === "待提交需求" ? 2
      : statusLabel === "平台安排中" || statusLabel === "已安排处理" ? 3
        : statusLabel === "处理中" ? 4
          : statusLabel === "平台质检中" ? 5
            : 6;
  return taskTimeline.map((item, index) => ({
    ...item,
    done: index < doneCount
  }));
}

function getTaskActionHint(statusLabel: string): string {
  if (statusLabel === "待验收") return "任务结果已可验收，进入订单详情查看结果并处理。";
  if (statusLabel === "已完成") return "订单已完成，进入详情查看结果记录或提交评价。";
  if (statusLabel === "平台质检中") return "结果正在质检，通过后会开放验收入口。";
  if (statusLabel === "退款处理中" || statusLabel === "平台处理中") return "平台正在处理售后申请，进入详情查看处理记录。";
  if (statusLabel === "修改中") return "修改申请已提交，进入详情查看处理进度。";
  return "进入订单详情查看状态，结果生成并通过质检后会开放验收入口。";
}

function buildTaskStats(orders: UserOrderListItem[]) {
  return [
    { label: "进行中", value: String(orders.filter((item) => item.statusLabel === "处理中").length), hint: "数字员工正在处理" },
    { label: "待验收", value: String(orders.filter((item) => item.statusLabel === "待验收").length), hint: "结果已生成，等待处理" },
    { label: "已完成", value: String(orders.filter((item) => item.statusLabel === "已完成").length), hint: "已完成任务" },
    { label: "退款/争议", value: String(orders.filter((item) => item.statusLabel === "退款处理中").length), hint: "当前异常任务" }
  ];
}
