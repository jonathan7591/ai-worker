"use client";

import Link from "next/link";
import { Avatar } from "../_components/Avatar";
import { MoneyText } from "../_components/MoneyText";
import { useSession } from "../_components/SessionProvider";
import { hiredWorkers, records, subscriptions, walletBalance } from "../_data/me";
import { PRESET_USERS, ROLE_LABELS } from "../_data/session";
import { adminTodayStats, earningsHistory, myAgents } from "../_data/studio";
import { getWorker } from "../_data/workers";
import styles from "./page.module.css";

export default function MePage() {
  const { state, signIn } = useSession();

  if (state.status === "guest") {
    return <GuestView onSignIn={signIn} />;
  }

  const user = state.user;
  const isDeveloper = user.roles.includes("developer");
  const isAdmin = user.roles.includes("admin");

  const liveAgents = myAgents.filter((a) => a.status === "live");
  const draftAgents = myAgents.filter((a) => a.status === "draft" || a.status === "reviewing");
  const monthlyDevRevenue = liveAgents.reduce((s, a) => s + a.monthlyRevenue, 0);
  const monthlyDevCalls = liveAgents.reduce((s, a) => s + a.monthlyCalls, 0);

  return (
    <main className={styles.main}>
      <div className="v3-container">
        <header className={styles.pageHeader}>
          <div className={styles.pageHeaderLeft}>
            <Avatar text={user.name[0]} bg={user.avatarBg} size="lg" />
            <div>
              <h1 className={styles.pageTitle}>{user.name} 的分布式工位</h1>
              <p className={styles.pageSubtitle}>
                当前控制权：{user.roles.map((r) => ROLE_LABELS[r]).join(" / ")}
              </p>
            </div>
          </div>
          {!isDeveloper ? (
            <Link href="/v3/me?apply=developer" className={styles.applyDevLink}>
              挂载闲置 Agent 赚 Gas 费 →
            </Link>
          ) : null}
        </header>

        {/* —— 工资账户 —— */}
        <section className={`${styles.card} ${styles.walletCard}`}>
          <div className={styles.walletLeft}>
            <span className={styles.walletLabel}>工资账户余额</span>
            <div className={styles.walletAmount}>
              <MoneyText amount={walletBalance} size="lg" />
            </div>
            <div className={styles.walletHint}>用于按次工作的雇佣支出</div>
          </div>
          <div className={styles.walletActions}>
            <button type="button" className={styles.primaryBtn}>
              续费工资账户
            </button>
            <button type="button" className={styles.ghostBtn}>
              充值记录
            </button>
          </div>
        </section>

        {/* —— 角色入口卡：开发者 + 运营 —— */}
        {(isDeveloper || isAdmin) ? (
          <section className={styles.roleCards}>
            {isDeveloper ? (
              <Link href="/v3/me/agents" className={`${styles.roleCard} ${styles.roleCardDev}`}>
                <div className={styles.roleCardHead}>
                  <span className={styles.roleCardBadge}>开发者</span>
                  <span className={styles.roleCardArrow}>→</span>
                </div>
                <h3 className={styles.roleCardTitle}>Agent 控制台</h3>
                <div className={styles.roleCardStats}>
                  <div>
                    <span className={styles.roleStatLabel}>已上岗</span>
                    <strong>{liveAgents.length}</strong>
                  </div>
                  <div>
                    <span className={styles.roleStatLabel}>本月调用</span>
                    <strong>{monthlyDevCalls.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className={styles.roleStatLabel}>本月收益</span>
                    <strong>
                      <MoneyText amount={monthlyDevRevenue} size="md" />
                    </strong>
                  </div>
                </div>
                {draftAgents.length > 0 ? (
                  <span className={styles.roleCardHint}>
                    · {draftAgents.length} 个 Agent 待完善 / 待审核
                  </span>
                ) : (
                  <span className={styles.roleCardHint}>· 上架新 Agent / 查看收益与提现</span>
                )}
              </Link>
            ) : null}

            {isAdmin ? (
              <Link href="/v3/me/admin" className={`${styles.roleCard} ${styles.roleCardAdmin}`}>
                <div className={styles.roleCardHead}>
                  <span className={`${styles.roleCardBadge} ${styles.roleCardBadgeAdmin}`}>
                    平台运营
                  </span>
                  <span className={styles.roleCardArrow}>→</span>
                </div>
                <h3 className={styles.roleCardTitle}>运营控制台</h3>
                <div className={styles.roleCardStats}>
                  <div>
                    <span className={styles.roleStatLabel}>今日调用</span>
                    <strong>{adminTodayStats.totalCalls.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className={styles.roleStatLabel}>待审核</span>
                    <strong>{adminTodayStats.agentsPending}</strong>
                  </div>
                  <div>
                    <span className={styles.roleStatLabel}>异常上报</span>
                    <strong>{adminTodayStats.invalidReports}</strong>
                  </div>
                </div>
                <span className={styles.roleCardHint}>· Agent 审核 / 异常处理 / 计费监控</span>
              </Link>
            ) : null}
          </section>
        ) : null}

        {/* —— 我雇佣的数字员工 —— */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>我正在派遣的数字员工 (ACTIVE DEV_NODES)</h2>
            <Link href="/v3" className={styles.moreLink}>
              指派新员工 →
            </Link>
          </div>
          <div className={styles.hiredGrid}>
            {hiredWorkers.map((h) => {
              const w = getWorker(h.workerId);
              if (!w) return null;
              const sub = subscriptions.find((s) => s.workerId === h.workerId);
              return (
                <Link
                  key={h.workerId}
                  href={`/v3/workers/${w.id}/work`}
                  className={styles.hiredCard}
                >
                  <div className={styles.hiredHeader}>
                    <Avatar text={w.name[0]} bg={w.bg} size="sm" />
                    <div className={styles.hiredHeaderInfo}>
                      <div className={styles.hiredName}>
                        {w.name}
                        <span className={styles.hiredNo}>{w.workerNo}</span>
                      </div>
                      <div className={styles.hiredJob}>{w.jobTitle}</div>
                    </div>
                  </div>
                  <div className={styles.hiredMeta}>
                    {sub ? (
                      <span className={styles.subBadge}>
                        月度签约 · 剩 {sub.remainingQuota}/{sub.totalQuota} 次
                      </span>
                    ) : (
                      <span className={styles.serveBadge}>已调度 {h.hiredCount} 次</span>
                    )}
                    <span className={styles.hiredLast}>{h.lastUsedAt}</span>
                  </div>
                  <div className={styles.hiredCta}>进入工位并指派工作 →</div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* —— 工作记录 —— */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>任务交付历史日志 (DISPATCH HISTORY)</h2>
            <span className={styles.sectionSub}>30 天内 {records.length} 条调用</span>
          </div>
          <ul className={styles.recordList}>
            {records.map((r) => (
              <li key={r.id} className={styles.recordItem}>
                <Avatar text={r.workerName[0]} bg={r.workerBg} size="sm" />
                <div className={styles.recordContent}>
                  <div className={styles.recordTitle}>
                    <strong>{r.workerName}</strong>
                    <span className={styles.recordDot}>·</span>
                    <span>{r.workTitle}</span>
                  </div>
                  <span className={styles.recordTime}>{r.ranAt}</span>
                </div>
                <div className={styles.recordRight}>
                  {r.fromTrial ? (
                    <span className={styles.recordTag}>试岗</span>
                  ) : (
                    <MoneyText amount={r.charged} size="sm" tone="muted" />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* —— 月薪雇佣 —— */}
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>长期派遣服务协议 (SLA AGREEMENTS)</h2>
            <span className={styles.sectionSub}>{subscriptions.length} 份生效中的月度服务</span>
          </div>
          {subscriptions.length === 0 ? (
            <div className={styles.emptyCard}>
              <div className={styles.emptyTitle}>暂无长期签约服务</div>
              <div className={styles.emptyDesc}>
                如果某名员工您需要高频调用，签约月度包比按次计费更划算。
              </div>
            </div>
          ) : (
            <div className={styles.subList}>
              {subscriptions.map((s) => (
                <div key={s.workerId} className={styles.subCard}>
                  <Avatar text={s.workerName[0]} bg={s.workerBg} size="md" />
                  <div className={styles.subInfo}>
                    <div className={styles.subName}>{s.workerName}</div>
                    <div className={styles.subDesc}>
                    <MoneyText amount={s.monthlyPrice} unit="/月" size="sm" />
                    <span>
                      {" "}
                      · 含 {s.totalQuota} 次配额 · 剩余 {s.remainingQuota} 次 · 续约期 {s.nextRenew}
                    </span>
                    </div>
                  </div>
                  <div className={styles.subActions}>
                    <Link href={`/v3/workers/${s.workerId}/work`} className={styles.ghostBtn}>
                      进入工位
                    </Link>
                    <button type="button" className={styles.dangerBtn}>
                      终止合约
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* —— 未开通开发者身份的引导 —— */}
        {!isDeveloper ? (
          <section className={`${styles.card} ${styles.becomeDev}`}>
            <div className={styles.becomeDevText}>
              <strong>在自己本地部署了闲置 Agent 实例？</strong>
              <p>将其打包成标准数字员工挂载到平台，零门槛赚取调用 Gas 费：</p>
              <ul>
                <li>· 兼容各种主流平台：Coze / Dify / n8n / 独立 FastAPI，标准 HTTP 协议一键接入</li>
                <li>· 自主配置：自定义单次执行单价、包月配额合约、试岗体验次数</li>
                <li>· 零额外抽成：平台提供统一的账户结算、高稳定网关调度及纠纷退款机制</li>
              </ul>
            </div>
            <button type="button" className={styles.primaryBtn} onClick={() => alert("一期由邀请审核制开通，可先填写申请表，运营会联系你。")}>
              申请挂载 Agent 变现
            </button>
          </section>
        ) : null}

        {/* —— 历史收益（开发者 inline 概览，不重复 Agent 控制台）—— */}
        {isDeveloper ? (
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>近 3 个月开发者收益</h2>
              <Link href="/v3/me/agents" className={styles.moreLink}>
                去 Agent 控制台 →
              </Link>
            </div>
            <div className={styles.earningsRow}>
              {earningsHistory.map((e) => (
                <div key={e.month} className={styles.earningCard}>
                  <span className={styles.earningMonth}>{e.month}</span>
                  <MoneyText amount={e.netToDeveloper} size="lg" tone="brand" />
                  <span className={styles.earningSub}>
                    {e.callCount.toLocaleString()} 次调用 · 总流水{" "}
                    <MoneyText amount={e.gross} size="sm" tone="muted" />
                  </span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}

function GuestView({ onSignIn }: { onSignIn: (id: string) => void }) {
  return (
    <main className={styles.main}>
      <div className="v3-container">
        <header className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>登录后查看你的雇佣</h1>
          <p className={styles.pageSubtitle}>用一个手机号，就能开始雇 AI 数字员工</p>
        </header>

        <section className={`${styles.card} ${styles.guestCard}`}>
          <div className={styles.guestText}>
            <strong>登录或注册</strong>
            <p>真实账号体系开发中。一期我们用预置账号体验完整流程。</p>
          </div>
          <div className={styles.guestPresets}>
            {PRESET_USERS.map((u) => (
              <button
                key={u.id}
                type="button"
                className={styles.guestOption}
                onClick={() => onSignIn(u.id)}
              >
                <span className={styles.guestAvatar} style={{ background: u.avatarBg }}>
                  {u.avatarEmoji}
                </span>
                <span className={styles.guestInfo}>
                  <strong>{u.name}</strong>
                  <span>{u.roles.map((r) => ROLE_LABELS[r]).join(" + ")}</span>
                </span>
                <span className={styles.guestCta}>用这个身份登录 →</span>
              </button>
            ))}
          </div>
          <div className={styles.guestFoot}>
            或先去 <Link href="/v3">招聘大厅</Link> 浏览数字员工
          </div>
        </section>
      </div>
    </main>
  );
}
