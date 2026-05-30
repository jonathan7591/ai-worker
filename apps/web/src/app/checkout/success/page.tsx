import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileText,
  ShieldCheck
} from "lucide-react";
import { TopNav } from "../../../modules/guild/components/GuildComponents";

const nextSteps = [
  {
    label: "查看订单状态",
    detail: "你可以在我的任务中查看进度和预计完成时间。"
  },
  {
    label: "等待数字员工完成",
    detail: "需求提交后，平台会安排数字员工处理。"
  },
  {
    label: "等待结果验收",
    detail: "结果生成后进入验收，你可以确认完成、申请修改或申请处理。"
  }
];

export default async function CheckoutSuccessPage({
  searchParams
}: {
  searchParams: Promise<{ orderId?: string; orderNo?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const orderNo = resolvedSearchParams.orderNo || resolvedSearchParams.orderId;
  const hasOrder = Boolean(orderNo);

  return (
    <main className="guild-shell blueprint-page app-page checkout-shell checkout-page checkout-success-page">
      <TopNav />

      <section className="checkout-success-hero">
        <div className="checkout-success-icon">
          <CheckCircle2 size={34} />
        </div>
        <div>
          <p>{hasOrder ? "需求已提交" : "订单状态待确认"}</p>
          <h1>{hasOrder ? "平台正在安排处理，请留意订单状态。" : "请回到我的任务查看最新订单。"}</h1>
          <span>{hasOrder ? `订单号：${orderNo}` : "未找到明确订单号"}</span>
        </div>
        <div className="checkout-success-actions">
          <a className="guild-primary" href={hasOrder ? `/tasks/${orderNo}` : "/tasks"}>
            查看订单
            <ArrowRight size={16} />
          </a>
          <a className="guild-secondary" href={hasOrder ? `/tasks?orderNo=${encodeURIComponent(orderNo!)}` : "/tasks"}>
            我的任务
          </a>
        </div>
      </section>

      <section className="checkout-success-grid">
        {nextSteps.map((item, index) => (
          <article key={item.label}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <strong>{item.label}</strong>
            <p>{item.detail}</p>
          </article>
        ))}
      </section>

      <section className="checkout-card checkout-success-summary">
        <div className="checkout-card__head">
          <div>
            <p>订单保障</p>
            <h2>平台托管中，结果检查后进入验收</h2>
          </div>
          <span>
            <ShieldCheck size={15} />
            验收前不结算
          </span>
        </div>
        <div className="checkout-success-summary__body">
          <article>
            <ClipboardList size={20} />
            <div>
              <strong>需求记录</strong>
              <p>你填写的任务目标、资料和结果要求已进入订单记录。</p>
            </div>
          </article>
          <article>
            <FileText size={20} />
            <div>
              <strong>结果查看</strong>
              <p>任务结果、状态时间线和售后处理入口会集中展示在订单详情页。</p>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
