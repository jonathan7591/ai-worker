"use client";

import Link from "next/link";
import { Avatar } from "../../_components/Avatar";
import { MoneyText } from "../../_components/MoneyText";
import { useSession } from "../../_components/SessionProvider";
import {
  BACKEND_LABELS,
  devWalletBalance,
  earningsHistory,
  myAgents,
  STATUS_LABELS
} from "../../_data/studio";
import styles from "./page.module.css";

export default function AgentsConsolePage() {
  const { state } = useSession();

  if (state.status !== "signed_in" || !state.user.roles.includes("developer")) {
    return (
      <main className={styles.main}>
        <div className="v3-container">
          <div className={styles.gate}>
            <h1>这里是开发者 Agent 控制台</h1>
            <p>需要先以「开发者」身份登录才能查看。</p>
            <Link href="/v3/me" className={styles.gateBtn}>
              返回我的雇佣
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const live = myAgents.filter((a) => a.status === "live");
  const monthlyCalls = live.reduce((s, a) => s + a.monthlyCalls, 0);
  const monthlyRevenue = live.reduce((s, a) => s + a.monthlyRevenue, 0);
  const totalAgents = myAgents.length;

  return (
    <main className={styles.main}>
      <div className="v3-container">
        <header className={styles.pageHeader}>
          <div>
            <span className={styles.eyebrow}>开发者控制台</span>
            <h1 className={styles.pageTitle}>Agent 控制台</h1>
            <p className={styles.pageSubtitle}>
              管理你上架的数字员工 · 配置接入 / 定价 · 查看收益与提现
            </p>
          </div>
          <button type="button" className={styles.primaryBtn}>
            + 上架新 Agent
          </button>
        </header>

        {/* —— 顶部数据看板 —— */}
        <section className={styles.metrics}>
          <div className={styles.metric}>
            <span className={styles.metricLabel}>本月调用</span>
            <strong>{monthlyCalls.toLocaleString()}</strong>
            <span className={styles.metricSub}>{live.length} 个 Agent 在岗</span>
          </div>
          <div className={styles.metric}>
            <span className={styles.metricLabel}>本月收益</span>
            <MoneyText amount={monthlyRevenue} size="lg" tone="brand" />
            <span className={styles.metricSub}>已扣 30% 平台抽成</span>
          </div>
          <div className={styles.metric}>
            <span className={styles.metricLabel}>可提现余额</span>
            <MoneyText amount={devWalletBalance} size="lg" />
            <button type="button" className={styles.linkBtn}>
              提现到银行卡 →
            </button>
          </div>
          <div className={styles.metric}>
            <span className={styles.metricLabel}>Agent 总数</span>
            <strong>{totalAgents}</strong>
            <span className={styles.metricSub}>
              {myAgents.filter((a) => a.status === "draft").length} 草稿 ·{" "}
              {myAgents.filter((a) => a.status === "reviewing").length} 审核中
            </span>
          </div>
        </section>

        {/* —— Agent 列表 —— */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>我的 Agent</h2>
            <span className={styles.sectionSub}>共 {myAgents.length} 个</span>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>员工</th>
                  <th>形态 / 接入</th>
                  <th>状态</th>
                  <th>定价</th>
                  <th>本月调用</th>
                  <th>本月收益</th>
                  <th>评分</th>
                  <th>更新</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {myAgents.map((a) => {
                  const status = STATUS_LABELS[a.status];
                  return (
                    <tr key={a.id}>
                      <td>
                        <div className={styles.agentCell}>
                          <Avatar text={a.name[0]} bg={a.bg} size="sm" />
                          <div>
                            <div className={styles.agentName}>
                              {a.name}
                              <span className={styles.agentNo}>{a.workerNo}</span>
                            </div>
                            <div className={styles.agentJob}>{a.jobTitle}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className={styles.formCell}>
                          <span className={styles.formChip}>
                            {a.form === "form" ? "表单型" : "对话型"}
                          </span>
                          <span className={styles.backendChip}>{BACKEND_LABELS[a.backend]}</span>
                        </div>
                      </td>
                      <td>
                        <span className={`${styles.statusChip} ${styles[`status_${status.tone}`]}`}>
                          {status.label}
                        </span>
                      </td>
                      <td>
                        {a.pricePerRun > 0 ? (
                          <MoneyText amount={a.pricePerRun} unit="/次" size="sm" />
                        ) : (
                          <span className={styles.muted}>—</span>
                        )}
                      </td>
                      <td>
                        {a.monthlyCalls > 0 ? (
                          <span className={styles.numCell}>{a.monthlyCalls.toLocaleString()}</span>
                        ) : (
                          <span className={styles.muted}>—</span>
                        )}
                      </td>
                      <td>
                        {a.monthlyRevenue > 0 ? (
                          <MoneyText amount={a.monthlyRevenue} size="sm" tone="brand" />
                        ) : (
                          <span className={styles.muted}>—</span>
                        )}
                      </td>
                      <td>
                        {a.rating > 0 ? (
                          <span className={styles.ratingCell}>★ {a.rating}</span>
                        ) : (
                          <span className={styles.muted}>—</span>
                        )}
                      </td>
                      <td>
                        <span className={styles.muted}>{a.updatedAt}</span>
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <button type="button" className={styles.rowBtn}>
                            编辑
                          </button>
                          <button type="button" className={styles.rowBtnGhost}>
                            数据
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* —— 收益曲线 —— */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>近 3 个月收益</h2>
            <span className={styles.sectionSub}>所有上岗 Agent 合计</span>
          </div>
          <div className={styles.earnings}>
            {earningsHistory.map((e) => {
              const max = Math.max(...earningsHistory.map((x) => x.netToDeveloper));
              const height = (e.netToDeveloper / max) * 100;
              return (
                <div key={e.month} className={styles.earnBar}>
                  <div className={styles.earnBarFill} style={{ height: `${height}%` }}>
                    <span className={styles.earnBarValue}>
                      <MoneyText amount={e.netToDeveloper} size="sm" />
                    </span>
                  </div>
                  <span className={styles.earnBarLabel}>{e.month}</span>
                  <span className={styles.earnBarSub}>{e.callCount.toLocaleString()} 次</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* —— 接入提示 —— */}
        <section className={`${styles.tipCard}`}>
          <strong>接入文档</strong>
          <p>
            支持 Coze Workflow / Dify / n8n Webhook / OpenAI 兼容协议 / 通用 HTTP 五种接入方式。
            上架时填几步表单即可，不用写代码。
          </p>
          <div className={styles.tipBackends}>
            {Object.entries(BACKEND_LABELS).map(([k, v]) => (
              <span key={k} className={styles.tipBackend}>
                {v}
              </span>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
