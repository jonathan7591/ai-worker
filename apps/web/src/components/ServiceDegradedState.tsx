import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { TopNav } from "../modules/guild/components/GuildComponents";

type ServiceDegradedStateProps = {
  title: string;
  description: string;
  requestId?: string;
  retryHref?: string;
};

export function ServiceDegradedState({
  description,
  requestId,
  retryHref = "/talent",
  title
}: ServiceDegradedStateProps) {
  return (
    <main className="guild-shell blueprint-page app-page market-page">
      <TopNav />
      <header className="market-header" style={{ alignItems: "start" }}>
        <div>
          <span className="guild-kicker">服务暂不可用</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <dl>
          <div>
            <dt>可恢复</dt>
            <dd>数据恢复后可重新加载</dd>
          </div>
          <div>
            <dt>安全降级</dt>
            <dd>不展示底层异常细节</dd>
          </div>
          <div>
            <dt>请求标识</dt>
            <dd>{requestId ?? "未提供"}</dd>
          </div>
        </dl>
      </header>

      <section className="market-search-panel" aria-label="服务降级提示">
        <div className="market-empty-state" style={{ gridTemplateColumns: "auto minmax(0, 1fr)", alignItems: "start" }}>
          <AlertTriangle size={22} />
          <div>
            <strong>当前页面读取失败</strong>
            <p>你可以稍后重试，或者返回上一层继续浏览其他页面。系统不会在这里暴露底层异常细节。</p>
            {requestId ? <p>请求 ID：{requestId}</p> : null}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
              <a className="guild-primary" href={retryHref}>
                <RefreshCw size={16} />
                重试加载
              </a>
              <a className="guild-secondary" href="/">
                <ArrowLeft size={16} />
                返回首页
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
