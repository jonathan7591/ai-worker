import { ArrowLeft } from "lucide-react";
import { CheckoutDispatchClient } from "./CheckoutDispatchClient";
import { TopNav } from "../../modules/guild/components/GuildComponents";
import { ServiceDegradedState } from "../../components/ServiceDegradedState";
import { listMarketTaskProductCatalog } from "../../services/fulfillment/market-task-product-read-model";

const flowSteps = ["创建订单", "托管确认", "提交需求", "结果验收"];

const assuranceItems = [
  "第一期内测采用人工托管确认，支付凭证由平台线下核对",
  "平台先记录托管确认状态，验收确认后才进入结算处理",
  "结果不符合约定，可申请 1 次修改或发起争议处理",
  "超时未完成、明显跑偏或资料未使用，可进入质检"
];

export default async function CheckoutPage({
  searchParams
}: {
  searchParams?: Promise<{ taskId?: string }>;
}) {
  const params = await searchParams;
  let catalog: Awaited<ReturnType<typeof listMarketTaskProductCatalog>>;
  try {
    catalog = await listMarketTaskProductCatalog();
  } catch {
    return (
      <ServiceDegradedState
        description="可售数字员工服务当前无法加载，稍后重试即可恢复。"
        retryHref="/checkout"
        title="下单服务暂时不可用"
      />
    );
  }

  const availableProducts = catalog.products;
  if (availableProducts.length === 0) {
    return (
      <ServiceDegradedState
        description="当前没有可创建订单的数字员工服务，稍后再试或返回市场查看最新上架状态。"
        retryHref="/talent"
        title="暂无可下单服务"
      />
    );
  }

  const selectedProduct = availableProducts.find((product) => product.taskProductId === params?.taskId) ?? null;
  const initialProduct = selectedProduct ?? availableProducts[0] ?? null;
  const unavailableTaskId = params?.taskId && !selectedProduct ? params.taskId : undefined;
  const shouldShowFreshness = catalog.source === "cache" || catalog.source === "seed";
  const taskFacts = [
    { label: "提交任务", value: initialProduct?.title ?? "暂无可售服务" },
    { label: "数字员工", value: initialProduct?.workerName ?? "等待服务上架" },
    { label: "预计完成", value: initialProduct?.etaLabel ?? "待确认" },
    { label: "支付方式", value: "内测人工托管" }
  ];

  return (
    <main className="guild-shell blueprint-page app-page checkout-shell checkout-page">
      <TopNav />
      <header className="checkout-topbar">
        <a className="checkout-back-link" href="/">
          <ArrowLeft size={16} />
          返回数字员工市场
        </a>
        <div>
          <span>订单创建与内测人工托管确认</span>
          <strong>先创建订单并完成托管确认，完成后提交需求</strong>
        </div>
      </header>

      <section className="checkout-hero">
        <div className="checkout-hero__copy">
          <p>创建订单 · 内测人工托管 · 验收后结算</p>
          <h1>先完成托管确认，再提交任务需求。</h1>
          <span>
            确认服务和托管金额后创建订单。第一期内测由平台人工核对托管凭证；托管确认完成后，再提交任务目标、资料和结果要求。
          </span>
          {shouldShowFreshness ? (
            <small className="checkout-market-freshness">当前展示备用服务目录，创建订单前会再次校验服务是否可用。</small>
          ) : null}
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
          initialTaskProductId={initialProduct?.taskProductId}
          products={availableProducts}
          unavailableTaskId={unavailableTaskId}
        />
      </section>
    </main>
  );
}
