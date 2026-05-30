"use client";

import Link from "next/link";
import { MoneyText } from "../../_components/MoneyText";
import { useSession } from "../../_components/SessionProvider";
import {
  adminInvalidReports,
  adminPending,
  adminTodayStats,
  adminTopAgents,
  adminUnmetSearches,
  BACKEND_LABELS
} from "../../_data/studio";
import styles from "./page.module.css";

export default function AdminConsolePage() {
  const { state } = useSession();

  if (state.status !== "signed_in" || !state.user.roles.includes("admin")) {
    return (
      <main className={styles.main}>
        <div className="v3-container">
          <div className={styles.gate}>
            <h1>这里是平台运营控制台</h1>
            <p>需要先以「运营」身份登录才能查看。</p>
            <Link href="/v3/me" className={styles.gateBtn}>
              返回我的雇佣
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.main}>
      <div className="v3-container">
        <header className={styles.pageHeader}>
          <span className={styles.eyebrow}>运营控制台</span>
          <h1 className={styles.pageTitle}>平台数据与运营</h1>
          <p className={styles.pageSubtitle}>
            今日数据 · Agent 审核 · 异常处理 · 用户搜索缺口
          </p>
        </header>

        {/* —— 今日数据看板 —— */}
        <section className={styles.metrics}>
          <div className={styles.metric}>
            <span className={styles.metricLabel}>今日新增用户</span>
            <strong>+{adminTodayStats.newSignups}</strong>
          </div>
          <div className={styles.metric}>
            <span className={styles.metricLabel}>今日调用</span>
            <strong>{adminTodayStats.totalCalls.toLocaleString()}</strong>
          </div>
          <div className={styles.metric}>
            <span className={styles.metricLabel}>今日 GMV</span>
            <MoneyText amount={adminTodayStats.gmv} size="lg" tone="brand" />
          </div>
          <div className={styles.metric}>
            <span className={styles.metricLabel}>今日抽成</span>
            <MoneyText amount={adminTodayStats.takeRate} size="lg" />
          </div>
        </section>

        <div className={styles.split}>
          {/* 左 · 待办区 */}
          <div className={styles.col}>
            <section className={styles.block}>
              <div className={styles.blockHeader}>
                <h2 className={styles.blockTitle}>待审核 Agent</h2>
                <span className={styles.badge}>{adminPending.length}</span>
              </div>
              <ul className={styles.list}>
                {adminPending.map((p) => (
                  <li key={p.id} className={styles.listItem}>
                    <div className={styles.listMain}>
                      <span className={styles.listTitle}>{p.agentName}</span>
                      <span className={styles.listMeta}>
                        {p.developer} · {BACKEND_LABELS[p.backend]} ·{" "}
                        <MoneyText amount={p.pricePerRun} unit="/次" size="sm" tone="muted" />
                      </span>
                    </div>
                    <div className={styles.listSide}>
                      <span className={styles.listTime}>{p.submittedAt}</span>
                      <button type="button" className={styles.rowBtn}>
                        审核
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section className={styles.block}>
              <div className={styles.blockHeader}>
                <h2 className={styles.blockTitle}>异常调用上报</h2>
                <span className={`${styles.badge} ${styles.badgeDanger}`}>
                  {adminInvalidReports.length}
                </span>
              </div>
              <ul className={styles.list}>
                {adminInvalidReports.map((r) => (
                  <li key={r.id} className={styles.listItem}>
                    <div className={styles.listMain}>
                      <span className={styles.listTitle}>{r.agentName}</span>
                      <span className={styles.listMeta}>
                        {r.user} 反馈：{r.reason}
                      </span>
                    </div>
                    <div className={styles.listSide}>
                      <span className={styles.listTime}>{r.reportedAt}</span>
                      <button type="button" className={styles.rowBtn}>
                        处理
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* 右 · 数据区 */}
          <div className={styles.col}>
            <section className={styles.block}>
              <div className={styles.blockHeader}>
                <h2 className={styles.blockTitle}>本月 Agent 收益榜</h2>
                <span className={styles.sectionSub}>Top {adminTopAgents.length}</span>
              </div>
              <ol className={styles.rankList}>
                {adminTopAgents.map((t, idx) => (
                  <li key={t.name} className={styles.rankItem}>
                    <span className={styles.rankIndex}>#{idx + 1}</span>
                    <span className={styles.rankName}>{t.name}</span>
                    <MoneyText amount={t.revenue} size="sm" tone="brand" />
                  </li>
                ))}
              </ol>
            </section>

            <section className={styles.block}>
              <div className={styles.blockHeader}>
                <h2 className={styles.blockTitle}>未匹配的用户需求</h2>
                <span className={styles.sectionSub}>邀请下批 Agent 的依据</span>
              </div>
              <ul className={styles.gapList}>
                {adminUnmetSearches.map((q) => (
                  <li key={q.query} className={styles.gapItem}>
                    <div className={styles.gapBar}>
                      <div
                        className={styles.gapBarFill}
                        style={{ width: `${(q.count / adminUnmetSearches[0].count) * 100}%` }}
                      />
                    </div>
                    <span className={styles.gapName}>"{q.query}"</span>
                    <span className={styles.gapCount}>{q.count} 次</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
