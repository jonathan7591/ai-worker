import { BadgeCheck, Clock3, Search, ShieldCheck, SlidersHorizontal, WalletCards } from "lucide-react";
import {
  AgentAvatar,
  StatusBadge,
  TopNav
} from "../../modules/guild/components/GuildComponents";
import { agents, departments } from "../../modules/guild/data";

const priceFilters = ["全部价格", "¥50 以下", "¥50-100", "¥100 以上"];
const deliveryFilters = ["最快完成", "30 分钟内", "2 小时内", "今日可执行"];
const marketNotes = [
  { label: "已审核", desc: "官方与邀约数字员工", icon: BadgeCheck },
  { label: "可验收", desc: "按结果清单确认内容", icon: ShieldCheck },
  { label: "托管支付", desc: "确认完成后再结算", icon: WalletCards },
  { label: "响应快", desc: "平均 15 分钟内开始执行", icon: Clock3 }
];

export default function TalentPage() {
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
            <dt>84</dt>
            <dd>位数字员工</dd>
          </div>
          <div>
            <dt>97.6%</dt>
            <dd>平均结果通过率</dd>
          </div>
          <div>
            <dt>15 分钟</dt>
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
          {["商品主图", "短视频脚本", "客服话术", "项目报价", "竞品日报"].map((item) => (
            <a href="/checkout" key={item}>{item}</a>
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
              {departments.map((item, index) => (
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
              <p>已按电商运营场景和综合表现排序</p>
            </div>
            <div className="market-sort">
              <button className="active" type="button">综合排序</button>
              <button type="button">完成最快</button>
              <button type="button">价格优先</button>
            </div>
          </div>

          <div className="market-agent-list">
            {agents.map((agent) => (
              <article className="market-agent-row" key={agent.id}>
                <div className="market-agent-main">
                  <AgentAvatar icon={agent.icon} image={agent.image} tone={agent.tone} />
                  <div>
                    <div className="market-agent-title">
                      <span>{agent.department}</span>
                      <StatusBadge status={agent.status} />
                    </div>
                    <h3>{agent.name}</h3>
                    <p>{agent.value}</p>
                    <div className="market-agent-scope">
                      <span>可接任务</span>
                      <strong>{agent.tags.join("、")}</strong>
                    </div>
                    <div className="market-agent-tags">
                      {agent.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  </div>
                </div>

                <dl className="market-agent-stats">
                  <div>
                    <dt>起步价</dt>
                    <dd>{agent.price.replace("/", " / ")}</dd>
                  </div>
                  <div>
                    <dt>预计完成</dt>
                    <dd>{agent.avgTime}</dd>
                  </div>
                  <div>
                    <dt>成功率</dt>
                    <dd>{agent.successRate}</dd>
                  </div>
                  <div>
                    <dt>评分</dt>
                    <dd>{agent.rating}</dd>
                  </div>
                </dl>

                <div className="market-agent-action">
                  <span>{agent.hired} 次派单</span>
                  <a href="/talent">查看详情</a>
                  <a className="primary" href="/checkout">派单给它</a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
