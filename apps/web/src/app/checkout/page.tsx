import { ArrowLeft } from "lucide-react";
import { CheckoutDispatchClient } from "./CheckoutDispatchClient";
import { TopNav } from "../../modules/guild/components/GuildComponents";

const flowSteps = ["创建订单", "模拟托管支付", "提交需求", "结果验收"];

const taskFacts = [
  { label: "提交任务", value: "商品详情页文案生成" },
  { label: "数字员工", value: "电商运营数字员工" },
  { label: "预计完成", value: "30 分钟内" },
  { label: "支付方式", value: "内测模拟托管" }
];

const assuranceItems = [
  "第一期内测模拟托管支付，不发生真实扣款",
  "平台先记录模拟托管款项，验收确认后才进入模拟结算",
  "结果不符合约定，可申请 1 次修改或发起争议处理",
  "超时未完成、明显跑偏或资料未使用，可进入质检"
];

export default async function CheckoutPage({
  searchParams
}: {
  searchParams?: Promise<{ taskId?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="guild-shell blueprint-page app-page checkout-shell checkout-page">
      <TopNav />
      <header className="checkout-topbar">
        <a className="checkout-back-link" href="/">
          <ArrowLeft size={16} />
          返回数字员工市场
        </a>
        <div>
          <span>订单创建与内测模拟托管支付</span>
          <strong>先创建订单并完成模拟托管，完成后提交需求</strong>
        </div>
      </header>

      <section className="checkout-hero">
        <div className="checkout-hero__copy">
          <p>创建订单 · 内测模拟托管 · 验收后结算</p>
          <h1>先完成模拟托管，再提交任务需求。</h1>
          <span>
            确认服务和模拟托管金额后创建订单。第一期内测不会发生真实扣款；模拟托管完成后，再提交任务目标、资料和结果要求。
          </span>
          <dl className="checkout-hero__facts">
            {taskFacts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="checkout-flow" aria-label="订单流程">
          {flowSteps.map((step, index) => (
            <article key={step}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{step}</strong>
            </article>
          ))}
        </div>
      </section>

      <section className="checkout-layout">
        <CheckoutDispatchClient
          assuranceItems={assuranceItems}
          initialTaskProductId={params?.taskId}
        />
      </section>
    </main>
  );
}
