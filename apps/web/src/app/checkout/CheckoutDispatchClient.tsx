"use client";

import {
  CheckCircle2,
  Clock3,
  FileText,
  FileUp,
  Link2,
  LockKeyhole,
  ShieldCheck,
  WalletCards
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type CheckoutState = "idle" | "creating_order" | "awaiting_payment" | "paying" | "awaiting_requirement" | "submitting_requirement" | "processing" | "error";

interface CheckoutOrderView {
  orderId: string;
  orderNo: string;
  taskProductId: string;
  amountInCents: number;
  orderStatus: string;
  paymentStatus: string;
}

interface PaymentView {
  paymentId: string;
  amountInCents: number;
  status: string;
  confirmUrl: string;
}

type CheckoutOrderResponse =
  | { ok: true; order: CheckoutOrderView; payment: PaymentView }
  | { ok: false; reason: string };

type PaymentConfirmResponse =
  | { ok: true; order: CheckoutOrderView; payment?: { paymentId: string; status: string; paidAt?: string } }
  | { ok: false; reason: string };

type RequirementResponse =
  | { ok: true; order: { orderId: string; orderNo: string; orderStatus: string; nextStep: string } }
  | { ok: false; reason: string };

interface CheckoutRequirementDraft {
  taskProductId: string;
  taskType: string;
  goal: string;
  format: string;
  tone: string;
  referenceLink: string;
  resultRequirement: string;
}

interface CheckoutTaskOption {
  taskProductId: string;
  taskType: string;
  worker: string;
  eta: string;
  amountInCents: number;
  resultSummary: string;
  deliverables: string[];
  requirementChecks: string[];
  defaultDraft: CheckoutRequirementDraft;
}

const materialTypes = ["商品链接", "参考图片", "竞品资料", "品牌语气"];

const taskOptions: CheckoutTaskOption[] = [
  {
    taskProductId: "product-detail-copy",
    taskType: "商品详情页文案生成",
    worker: "电商运营数字员工",
    eta: "30 分钟内",
    amountInCents: 3900,
    resultSummary: "卖点结构、标题建议、详情页段落",
    deliverables: ["卖点结构", "详情页分段文案", "标题优化建议", "主图短句方向"],
    requirementChecks: ["商品基础信息", "目标人群", "核心卖点", "参考风格", "禁用表达"],
    defaultDraft: {
      taskProductId: "product-detail-copy",
      taskType: "商品详情页文案生成",
      goal: "为一款便携式筋膜枪生成电商详情页文案，突出轻量、低噪音、长续航和送礼场景，语气专业但不夸张。",
      format: "结构化详情页文案",
      tone: "专业可信",
      referenceLink: "https://store.example.com/product/massage-gun",
      resultRequirement: "请按详情页模块输出：首屏标题、3 个核心卖点、使用场景、参数说明、购买理由。避免医疗功效承诺，不要使用夸张绝对化用语。"
    }
  },
  {
    taskProductId: "product-title",
    taskType: "商品标题优化",
    worker: "电商运营数字员工",
    eta: "15 分钟内",
    amountInCents: 3900,
    resultSummary: "标题方案、关键词拆解、使用建议",
    deliverables: ["5 组标题方案", "关键词拆解", "标题使用建议", "风险表达提醒"],
    requirementChecks: ["商品名称与规格", "核心卖点", "目标人群", "平台类目", "禁用词"],
    defaultDraft: {
      taskProductId: "product-title",
      taskType: "商品标题优化",
      goal: "为一款可折叠收纳箱优化电商商品标题，面向宿舍、租房和家庭整理场景，突出省空间、承重和易拿取。",
      format: "标题 + 卖点短句",
      tone: "专业可信",
      referenceLink: "https://store.example.com/product/storage-box",
      resultRequirement: "请输出 5 组标题方案，每组说明关键词组合、适合投放场景和需要避开的夸张表达。"
    }
  },
  {
    taskProductId: "product-proposal",
    taskType: "项目报价方案",
    worker: "商务方案数字员工",
    eta: "4 小时内",
    amountInCents: 19900,
    resultSummary: "报价结构、服务范围、交付周期",
    deliverables: ["报价结构", "服务范围", "交付周期", "客户确认要点"],
    requirementChecks: ["客户背景", "需求描述", "交付边界", "预算范围", "期望周期"],
    defaultDraft: {
      taskProductId: "product-proposal",
      taskType: "项目报价方案",
      goal: "为一个会员小程序项目整理初步报价方案，客户希望包含会员注册、积分、优惠券和后台数据看板。",
      format: "可复制到店铺后台的完整段落",
      tone: "专业可信",
      referenceLink: "https://example.com/project-brief",
      resultRequirement: "请输出报价分项、服务范围、交付周期、前提假设和需要客户确认的问题，报价仅作为方案参考。"
    }
  }
];

export function CheckoutDispatchClient({
  assuranceItems,
  initialTaskProductId
}: {
  assuranceItems: string[];
  initialTaskProductId?: string;
}) {
  const router = useRouter();
  const initialTask = findTaskOption(initialTaskProductId);
  const [draft, setDraft] = useState<CheckoutRequirementDraft>(initialTask.defaultDraft);
  const [state, setState] = useState<CheckoutState>("idle");
  const [order, setOrder] = useState<CheckoutOrderView | null>(null);
  const [payment, setPayment] = useState<PaymentView | null>(null);
  const [error, setError] = useState("");
  const selectedTask = findTaskOption(draft.taskProductId);
  const canEditTask = !order;

  function updateDraft(field: keyof CheckoutRequirementDraft, value: string) {
    if (field === "taskProductId") {
      const nextTask = findTaskOption(value);
      setDraft(nextTask.defaultDraft);
      setError("");
      return;
    }

    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function createOrder() {
    setState("creating_order");
    setError("");

    try {
      const response = await fetch("/api/checkout/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ taskProductId: draft.taskProductId })
      });
      const payload = await response.json() as CheckoutOrderResponse;
      if (!payload.ok) throw new Error(payload.reason);
      setOrder(payload.order);
      setPayment(payload.payment);
      setState("awaiting_payment");
    } catch (caught) {
      setState("error");
      setError(caught instanceof Error ? caught.message : "订单创建失败，请稍后重试");
    }
  }

  async function confirmPayment(outcome: "success" | "failed" = "success") {
    if (!order || !payment) return;
    setState("paying");
    setError("");

    try {
      const response = await fetch(payment.confirmUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderId: order.orderId, outcome })
      });
      const payload = await response.json() as PaymentConfirmResponse;
      if (!payload.ok) throw new Error(payload.reason);
      setOrder(payload.order);
      setState(payload.order.paymentStatus === "paid" ? "awaiting_requirement" : "awaiting_payment");
      if (payload.order.paymentStatus !== "paid") {
        setError("本次模拟托管未完成，请检查信息后重试。");
      }
    } catch (caught) {
      setState("error");
      setError(caught instanceof Error ? caught.message : "模拟托管支付没有完成，请稍后重试");
    }
  }

  async function submitRequirement() {
    if (!order || order.paymentStatus !== "paid") return;
    setState("submitting_requirement");
    setError("");

    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(order.orderId)}/requirements`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          taskProductType: draft.taskType,
          requirementFields: {
            taskGoal: draft.goal,
            resultFormat: draft.format,
            tone: draft.tone,
            referenceLink: draft.referenceLink,
            resultRequirement: draft.resultRequirement
          }
        })
      });
      const payload = await response.json() as RequirementResponse;
      if (!payload.ok) throw new Error(payload.reason);
      setState("processing");
      router.push(`/checkout/success?orderId=${encodeURIComponent(payload.order.orderId)}&orderNo=${encodeURIComponent(payload.order.orderNo)}`);
    } catch (caught) {
      setState("error");
      setError(caught instanceof Error ? caught.message : "需求提交失败，请稍后重试");
    }
  }

  const statusText = getStatusText(state, order);
  const primaryAction = getPrimaryAction(state, order);

  return (
    <>
      <div className="checkout-main">
        <section className="checkout-card">
          <div className="checkout-card__head">
            <div>
              <p>本次订单</p>
              <h2>{selectedTask.worker} · {selectedTask.taskType}</h2>
            </div>
            <span>
              <ShieldCheck size={15} />
              第一期开通服务
            </span>
          </div>
          <dl className="checkout-spec-list">
            <div>
              <dt>数字员工</dt>
              <dd>{selectedTask.worker}</dd>
            </div>
            <div>
              <dt>预计完成</dt>
              <dd>{selectedTask.eta}</dd>
            </div>
            <div>
              <dt>结果内容</dt>
              <dd>{selectedTask.resultSummary}</dd>
            </div>
            <div>
              <dt>保障规则</dt>
              <dd>支持 1 次合理修改，争议可由平台介入</dd>
            </div>
          </dl>
          <div className="checkout-deliverables" aria-label="预计结果内容">
            {selectedTask.deliverables.map((item) => (
              <span key={item}>
                <CheckCircle2 size={15} />
                {item}
              </span>
            ))}
          </div>
        </section>

        <section className="checkout-card">
          <div className="checkout-card__head">
            <div>
              <p>任务需求</p>
              <h2>把目标讲清楚，结果会更准</h2>
            </div>
            <span>
              <FileText size={15} />
              执行前会核对全部资料
            </span>
          </div>
          <div className="requirement-form">
            <label>
              <span>任务类型</span>
              <select
                disabled={!canEditTask}
                onChange={(event) => updateDraft("taskProductId", event.target.value)}
                value={draft.taskProductId}
              >
                {taskOptions.map((option) => (
                  <option key={option.taskProductId} value={option.taskProductId}>
                    {option.taskType}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>任务目标</span>
              <textarea
                onChange={(event) => updateDraft("goal", event.target.value)}
                placeholder="描述商品、目标人群、核心卖点、使用场景和期望语气。"
                value={draft.goal}
              />
            </label>
            <div className="checkout-form-row">
              <label>
                <span>期望结果格式</span>
                <select onChange={(event) => updateDraft("format", event.target.value)} value={draft.format}>
                  <option>结构化详情页文案</option>
                  <option>标题 + 卖点短句</option>
                  <option>可复制到店铺后台的完整段落</option>
                </select>
              </label>
              <label>
                <span>语气风格</span>
                <select onChange={(event) => updateDraft("tone", event.target.value)} value={draft.tone}>
                  <option>专业可信</option>
                  <option>年轻活泼</option>
                  <option>高端礼赠</option>
                </select>
              </label>
            </div>
            <div className="checkout-checklist" aria-label="资料清单">
              <strong>资料清单</strong>
              <div>
                {selectedTask.requirementChecks.map((item) => (
                  <span key={item}>
                    <CheckCircle2 size={14} />
                    {item}
                  </span>
                ))}
              </div>
            </div>
            <label>
              <span>参考资料</span>
              <div className="upload-placeholder">
                <FileUp size={18} />
                添加商品图、品牌资料、历史文案或参考图片
              </div>
            </label>
            <label>
              <span>参考链接</span>
              <div className="link-placeholder">
                <Link2 size={18} />
                <input
                  aria-label="参考链接"
                  onChange={(event) => updateDraft("referenceLink", event.target.value)}
                  placeholder="https://example.com/product-or-brief"
                  value={draft.referenceLink}
                />
              </div>
            </label>
            <div className="checkout-material-grid" aria-label="已附资料类型">
              {materialTypes.map((item) => (
                <button type="button" key={item}>
                  {item}
                </button>
              ))}
            </div>
            <label>
              <span>结果要求</span>
              <textarea
                onChange={(event) => updateDraft("resultRequirement", event.target.value)}
                placeholder="写清楚格式、字数、禁用表达、验收标准。"
                value={draft.resultRequirement}
              />
            </label>
          </div>
        </section>

        <section className="checkout-card checkout-assurance-card">
          <div className="checkout-card__head">
            <div>
              <p>平台保障</p>
              <h2>托管、质检、验收规则</h2>
            </div>
          </div>
          <div className="checkout-assurance-list">
            {assuranceItems.map((item) => (
              <span key={item}>
                <ShieldCheck size={16} />
                {item}
              </span>
            ))}
          </div>
        </section>
      </div>

      <aside className="pay-card checkout-dispatch-card">
        <div className="pay-card__head">
          <p>订单摘要</p>
          <span>
            <LockKeyhole size={15} />
            {order?.paymentStatus === "paid" ? "已托管" : "等待托管"}
          </span>
        </div>
        <strong>{formatCny(order?.amountInCents ?? selectedTask.amountInCents)}</strong>
        <small>第一期内测模拟托管金额，不发生真实扣款</small>
        <dl>
          <div>
            <dt>服务</dt>
            <dd>{selectedTask.taskType}</dd>
          </div>
          <div>
            <dt>预计完成</dt>
            <dd>{selectedTask.eta}</dd>
          </div>
          <div>
            <dt>修改次数</dt>
            <dd>1 次合理修改</dd>
          </div>
          <div>
            <dt>当前订单</dt>
            <dd>{order?.orderNo ?? "待创建"}</dd>
          </div>
        </dl>

        <div className={`pay-status pay-status--${state}`}>
          <ShieldCheck size={17} />
          {statusText}
        </div>

        {error ? <span className="checkout-error-text">{error}</span> : null}
        {state === "awaiting_requirement" ? <span>模拟托管支付已完成，请确认左侧需求内容后提交。</span> : null}
        {state === "processing" ? <span>需求已提交，平台正在安排处理。</span> : null}

        {primaryAction === "create_order" ? (
          <button disabled={state === "creating_order"} type="button" onClick={createOrder}>
            {state === "creating_order" ? "正在创建订单..." : "创建订单"}
          </button>
        ) : null}

        {primaryAction === "pay" ? (
          <button disabled={state === "paying"} type="button" onClick={() => confirmPayment("success")}>
            {state === "paying" ? "正在确认模拟托管..." : "完成模拟托管支付"}
          </button>
        ) : null}

        {primaryAction === "submit_requirement" ? (
          <button disabled={state === "submitting_requirement"} type="button" onClick={submitRequirement}>
            {state === "submitting_requirement" ? "正在提交需求..." : "提交需求并开始处理"}
          </button>
        ) : null}

        {order ? (
          <div className="checkout-next-actions" aria-label="订单下一步">
            <a className="guild-secondary" href={`/tasks/${order.orderNo}`}>查看订单</a>
            {order.paymentStatus !== "paid" ? (
              <button className="guild-secondary" disabled={state === "paying"} onClick={() => confirmPayment("failed")} type="button">
                模拟托管失败
              </button>
            ) : null}
          </div>
        ) : null}

        <ol className="checkout-dispatch-timeline" aria-label="订单状态">
          {buildTimeline(state).map((item) => (
            <li className={`checkout-dispatch-timeline__item checkout-dispatch-timeline__item--${item.state}`} key={item.label}>
              <span />
              <strong>{item.label}</strong>
            </li>
          ))}
        </ol>

        <div className="checkout-trust">
          <span><WalletCards size={17} />模拟托管</span>
          <span><Clock3 size={17} />超时处理</span>
          <span><FileText size={17} />结果验收</span>
        </div>
        <p className="pay-card__note">订单创建后先完成第一期内测模拟托管支付；不会发生真实扣款。模拟托管完成后提交需求，平台再安排数字员工处理。</p>
      </aside>
    </>
  );
}

function getStatusText(state: CheckoutState, order: CheckoutOrderView | null): string {
  if (state === "creating_order") return "正在创建订单";
  if (state === "awaiting_payment") return "订单已创建，等待模拟托管支付";
  if (state === "paying") return "正在确认模拟托管支付";
  if (state === "awaiting_requirement") return "模拟托管支付已完成";
  if (state === "submitting_requirement") return "正在提交任务需求";
  if (state === "processing") return "需求已提交，平台正在安排处理";
  if (state === "error") return order?.paymentStatus === "paid" ? "请继续提交需求" : "本次没有完成模拟托管";
  return "待创建订单";
}

function getPrimaryAction(state: CheckoutState, order: CheckoutOrderView | null): "create_order" | "pay" | "submit_requirement" | null {
  if (!order) return "create_order";
  if (order.paymentStatus !== "paid") return "pay";
  if (state !== "processing") return "submit_requirement";
  return null;
}

function buildTimeline(state: CheckoutState): Array<{ label: string; state: "done" | "current" | "pending" }> {
  const index = state === "idle" || state === "creating_order" ? 0
    : state === "awaiting_payment" || state === "paying" || state === "error" ? 1
      : state === "awaiting_requirement" || state === "submitting_requirement" ? 2
        : 3;
  return ["创建订单", "模拟托管", "提交需求", "开始处理"].map((label, itemIndex) => ({
    label,
    state: itemIndex < index ? "done" : itemIndex === index ? "current" : "pending"
  }));
}

function findTaskOption(taskProductId: string | undefined): CheckoutTaskOption {
  const normalizedTaskProductId = normalizeTaskProductId(taskProductId);
  return taskOptions.find((option) => option.taskProductId === normalizedTaskProductId) ?? taskOptions[0]!;
}

function normalizeTaskProductId(taskProductId: string | undefined): string | undefined {
  const taskProductAliases: Record<string, string> = {
    "proposal-quote": "product-proposal"
  };

  return taskProductId ? taskProductAliases[taskProductId] ?? taskProductId : undefined;
}

function formatCny(amountInCents: number): string {
  return `¥${Math.round(amountInCents / 100).toLocaleString("zh-CN")}`;
}
