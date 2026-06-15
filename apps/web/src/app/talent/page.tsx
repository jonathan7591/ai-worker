import { BadgeCheck, BriefcaseBusiness, Clock3, Headphones, PackageCheck, PenLine, Search, ShieldCheck, SlidersHorizontal, WalletCards } from "lucide-react";
import { headers } from "next/headers";
import {
  AgentAvatar,
  TopNav
} from "../../modules/guild/components/GuildComponents";
import { ServiceDegradedState } from "../../components/ServiceDegradedState";
import { listMarketTaskProductCatalog } from "../../services/fulfillment/market-task-product-read-model";

const priceFilters = ["全部价格", "¥50 以下", "¥50-100", "¥100 以上"];
const deliveryFilters = ["最快完成", "30 分钟内", "2 小时内", "今日可执行"];
const searchSuggestions = ["客服", "详情页文案", "小红书", "短视频脚本", "报价方案"];
const marketNotes = [
  { label: "已审核", desc: "官方与邀约数字员工", icon: BadgeCheck },
  { label: "可验收", desc: "按结果清单确认内容", icon: ShieldCheck },
  { label: "托管支付", desc: "确认完成后再结算", icon: WalletCards },
  { label: "响应快", desc: "平均 15 分钟内开始执行", icon: Clock3 }
];

export const dynamic = "force-dynamic";

export default async function TalentPage() {
  const requestId = (await headers()).get("x-request-id") ?? undefined;

  let catalog: Awaited<ReturnType<typeof listMarketTaskProductCatalog>>;
  try {
    catalog = await listMarketTaskProductCatalog();
  } catch {
    return (
      <ServiceDegradedState
        description="数字员工市场当前无法加载，稍后重试即可恢复。"
        requestId={requestId}
        retryHref="/talent"
        title="数字员工市场暂时不可用"
      />
    );
  }

  const products = catalog.products;
  const departmentFilters = buildDepartmentFilters(products);
  const shouldShowFreshness = catalog.source === "cache" || catalog.source === "seed";

  return (
    <main className="guild-shell blueprint-page app-page market-page">
      <TopNav />

      <header className="market-header">
        <div>
          <span className="guild-kicker">数字员工市场</span>
          <h1>派遣正在可用的数字员工</h1>
          <p>这里展示的是官方和受邀拥有者发布的现成数字员工，已通过审核，可直接按任务派遣。</p>
        </div>
        <dl>
          <div>
            <dt>{products.length}</dt>
            <dd>项可售服务</dd>
          </div>
          <div>
            <dt>{new Set(products.map((product) => product.workerId ?? product.workerName)).size}</dt>
            <dd>位已审核数字员工</dd>
          </div>
          <div>
            <dt>{products[0]?.etaLabel ?? "今日"}</dt>
            <dd>最快完成</dd>
          </div>
        </dl>
      </header>

      <section className="market-search-panel" aria-label="匹配数字员工">
        <div className="market-search-box">
          <Search size={18} />
          <input placeholder="描述你要完成的工作，例如：写 10 条小红书新品种草文" />
          <a href="/checkout">匹配数字员工</a>
        </div>
        <div className="market-suggestions">
          {searchSuggestions.map((item) => (
            <a href={`/checkout?query=${encodeURIComponent(item)}`} key={item}>{item}</a>
          ))}
        </div>
      </section>

      <section className="market-note-grid" aria-label="平台保障">
        {marketNotes.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.label}>
              <Icon size={20} />
              <div>
                <strong>{item.label}</strong>
                <span>{item.desc}</span>
              </div>
            </article>
          );
        })}
      </section>

      <section className="market-workspace">
        <aside className="market-filters">
          <div className="market-filter-head">
            <SlidersHorizontal size={17} />
            <strong>筛选数字员工</strong>
          </div>

          <div className="market-filter-group">
            <p>任务类型</p>
            <nav>
              {departmentFilters.map((item, index) => (
                <button className={index === 0 ? "active" : ""} type="button" key={item.label}>
                  <span>{item.label}</span>
                  <em>{item.count}</em>
                </button>
              ))}
            </nav>
          </div>

          <div className="market-filter-group">
            <p>价格</p>
            <div className="market-filter-chips">
              {priceFilters.map((item, index) => (
                <button className={index === 0 ? "active" : ""} type="button" key={item}>{item}</button>
              ))}
            </div>
          </div>

          <div className="market-filter-group">
            <p>完成时间</p>
            <div className="market-filter-chips">
              {deliveryFilters.map((item, index) => (
                <button className={index === 0 ? "active" : ""} type="button" key={item}>{item}</button>
              ))}
            </div>
          </div>
        </aside>

        <div className="market-results">
          <div className="market-results-head">
            <div>
              <h2>推荐数字员工</h2>
              <p>仅展示已上架、已审核且测试派单通过的可售服务</p>
              {shouldShowFreshness ? (
                <span className="market-freshness">当前展示备用服务目录，提交前会再次校验可用性。</span>
              ) : null}
            </div>
            <div className="market-sort">
              <button className="active" type="button">综合排序</button>
              <button type="button">完成最快</button>
              <button type="button">价格优先</button>
            </div>
          </div>

          <div className="market-agent-list">
            {products.map((product) => (
              <article className="market-agent-row" key={product.taskProductId}>
                <div className="market-agent-main">
                  <div className="market-agent-avatar-wrap">
                    <AgentAvatar icon={getProductIcon(product.departmentLabel)} tone={getProductTone(product.departmentLabel)} />
                    <span className="market-ready-dot" aria-label="在线待命" />
                  </div>
                  <div>
                    <div className="market-agent-title">
                      <span>{product.departmentLabel}</span>
                      <em><i />Ready</em>
                    </div>
                    <h3>{product.title}</h3>
                    <p>{product.workerName} · {formatBusinessSummary(product.departmentLabel)}</p>
                    <div className="market-agent-tags">
                      {product.taskScopes.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  </div>
                </div>

                <dl className="market-agent-stats">
                  <div>
                    <dt>起步价</dt>
                    <dd>
                      <strong>{formatPriceMain(product.priceLabel)}</strong>
                      <span>{formatPriceUnit(product.priceLabel)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>预计完成</dt>
                    <dd>{product.etaLabel}</dd>
                  </div>
                  <div>
                    <dt>成功率</dt>
                    <dd>100%（推荐）</dd>
                  </div>
                  <div>
                    <dt>评分</dt>
                    <dd>5.0 (首发)</dd>
                  </div>
                </dl>

                <div className="market-agent-action">
                  <span>{product.hiredLabel}</span>
                  <div>
                    <a className="secondary" href={`/checkout?taskId=${encodeURIComponent(product.taskProductId)}`}>查看服务</a>
                    <a className="primary" href={`/checkout?taskId=${encodeURIComponent(product.taskProductId)}`}>派单给它</a>
                  </div>
                </div>
              </article>
            ))}
            {products.length === 0 ? (
              <div className="market-empty-state">
                <strong>暂无可直接派单的数字员工服务</strong>
                <p>只有已上架、已审核并通过测试派单的服务会展示在这里。</p>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}

function buildDepartmentFilters(products: Awaited<ReturnType<typeof listMarketTaskProductCatalog>>["products"]) {
  const counts = products.reduce<Record<string, number>>((result, product) => {
    result[product.departmentLabel] = (result[product.departmentLabel] ?? 0) + 1;
    return result;
  }, {});
  return [
    { label: "全部服务", count: products.length },
    ...Object.entries(counts).map(([label, count]) => ({ label, count }))
  ];
}

function getProductIcon(departmentLabel: string) {
  if (departmentLabel === "内容创作") return PenLine;
  if (departmentLabel === "客服销售") return Headphones;
  if (departmentLabel === "商务方案") return BriefcaseBusiness;
  return PackageCheck;
}

function getProductTone(departmentLabel: string): "blue" | "violet" | "emerald" | "amber" | "rose" | "cyan" {
  if (departmentLabel === "内容创作") return "rose";
  if (departmentLabel === "客服销售") return "emerald";
  if (departmentLabel === "商务方案") return "amber";
  return "blue";
}

function formatPriceMain(priceLabel: string) {
  return priceLabel.split("/")[0]?.trim() ?? priceLabel;
}

function formatPriceUnit(priceLabel: string) {
  return priceLabel.includes("/") ? `/ ${priceLabel.split("/").slice(1).join("/").trim()}` : "";
}

function formatBusinessSummary(departmentLabel: string) {
  if (departmentLabel === "电商运营") return "专注于高转化率的商品文案与卖点提炼";
  if (departmentLabel === "内容创作") return "擅长种草内容、标题角度与发布建议";
  if (departmentLabel === "客服销售") return "面向客户沟通、异议处理与成交推进";
  if (departmentLabel === "商务方案") return "输出需求拆解、报价结构与客户确认材料";
  return "提供结构化任务处理、结果说明与验收支持";
}
