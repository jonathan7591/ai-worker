"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { WorkerCard } from "./_components/WorkerCard";
import { Avatar } from "./_components/Avatar";
import {
  departments,
  getFeaturedWorkers,
  getWorkersByDepartment,
  heroQuickPrompts
} from "./_data/workers";
import styles from "./page.module.css";

export default function V3HomePage() {
  const featured = getFeaturedWorkers();

  // 实时撮合大屏 · 模拟直播成交流水（方向 C 市场活力 + A 调度中心专业）
  const [recentEvents, setRecentEvents] = useState([
    { id: 1, time: "14:22:07", hirer: "李老板", action: "派遣", worker: "张设计", no: "EC-001", duration: "47s", status: "done" },
    { id: 2, time: "14:21:39", hirer: "小红书运营", action: "派遣", worker: "李文案", no: "CM-007", duration: "31s", status: "done" },
    { id: 3, time: "14:20:54", hirer: "陈总", action: "试岗", worker: "王插画", no: "IL-003", duration: "—", status: "running" },
    { id: 4, time: "14:19:11", hirer: "美妆店", action: "派遣", worker: "张设计", no: "EC-001", duration: "52s", status: "done" },
  ]);

  const [liveStats, setLiveStats] = useState({
    onDuty: 38,
    todayMatches: 142,
    avgDuration: 38,
    hotDept: "电商运营",
  });

  useEffect(() => {
    const workersPool = [
      { name: "张设计", no: "EC-001" },
      { name: "李文案", no: "CM-007" },
      { name: "王插画", no: "IL-003" },
      { name: "赵视频", no: "VD-012" },
    ];
    const hirers = ["李老板", "小红书运营", "陈总", "美妆店", "科技公司", "内容创业者"];

    const interval = setInterval(() => {
      const w = workersPool[Math.floor(Math.random() * workersPool.length)];
      const h = hirers[Math.floor(Math.random() * hirers.length)];
      const dur = Math.floor(Math.random() * 40) + 22 + "s";
      const newEvent = {
        id: Date.now(),
        time: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        hirer: h,
        action: Math.random() > 0.3 ? "派遣" : "试岗",
        worker: w.name,
        no: w.no,
        duration: dur,
        status: Math.random() > 0.2 ? "done" : "running",
      };
      setRecentEvents((prev) => [newEvent, ...prev].slice(0, 6));

      // 轻微更新统计，模拟市场波动
      setLiveStats((s) => ({
        onDuty: Math.max(31, Math.min(47, s.onDuty + (Math.random() > 0.6 ? 1 : -1))),
        todayMatches: s.todayMatches + 1,
        avgDuration: Math.max(29, Math.min(51, s.avgDuration + (Math.random() - 0.5) * 3)),
        hotDept: s.hotDept,
      }));
    }, 4800);

    return () => clearInterval(interval);
  }, []);

  return (
    <main className={styles.main}>
      {/* Hero - 调度中心专业感 */}
      <section className={styles.hero}>
        <div className="v3-container">
          <div className={styles.heroInner}>
            <span className={styles.kicker}>
              <span className={styles.kickerDot} />
              {featured.length} 位数字员工正在岗 · 实时可调度
            </span>
            <h1 className={styles.title}>
              即时指派已经训练好的
              <br />
              <span className={styles.titleAccent}>数字员工</span>
            </h1>
            <p className={styles.subtitle}>
              像调度城市劳动力一样，指派已上岗的 AI 员工。免搭建、秒匹配、按次结算。调度中心实时监控全部工位。
            </p>

            <div className={styles.searchBox}>
              <input
                className={styles.searchInput}
                placeholder="想招个会做什么的员工？比如：写小红书种草文"
              />
              <button className={styles.searchBtn} type="button">
                立即调度
              </button>
            </div>

            <div className={styles.quickPrompts}>
              <span className={styles.quickPromptsLabel}>常见需求</span>
              {heroQuickPrompts.map((p) => (
                <Link key={p} href="/v3#departments" className={styles.quickChip}>
                  {p}
                </Link>
              ))}
            </div>

            <ul className={styles.proof}>
              <li>
                <strong>3-5 次免费试岗</strong>
                <span>满意再签约</span>
              </li>
              <li>
                <strong>不满意 100% 退费</strong>
                <span>退还 Gas/次数</span>
              </li>
              <li>
                <strong>灵活按次派单</strong>
                <span>无额外隐藏费</span>
              </li>
              <li>
                <strong>SOP 几十秒出活</strong>
                <span>拒绝模板套路</span>
              </li>
            </ul>
          </div>

          <aside className={styles.heroSide} aria-hidden>
            {featured.slice(0, 3).map((w) => (
              <div key={w.id} className={styles.heroBadge}>
                <div className={styles.heroBadgeTop}>
                  <Avatar text={w.name[0]} bg={w.bg} size="sm" />
                  <div className={styles.heroBadgeTopInfo}>
                    <div className={styles.heroBadgeMeta}>
                      <span className={styles.heroBadgeName}>{w.name}</span>
                      <span className={styles.heroBadgeNo}>{w.workerNo}</span>
                    </div>
                    <span className={styles.heroBadgeJob}>{w.jobTitle}</span>
                  </div>
                </div>
                <span className={styles.heroBadgeStatus}>
                  <span className={styles.heroStatusDot} />
                  在线在岗 · 已服务 {w.served} 次
                </span>
              </div>
            ))}
          </aside>
        </div>
      </section>

      {/* 实时撮合大屏 · 调度中心核心亮点（融合 C 的市场活力） */}
      <section className={styles.liveBoard}>
        <div className="v3-container">
          <div className={styles.liveHeader}>
            <div className={styles.liveTitleWrap}>
              <span className={styles.liveBadge}>LIVE</span>
              <h2 className={styles.liveTitle}>实时撮合大屏</h2>
            </div>
            <div className={styles.liveMeta}>
              调度中心 · {new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })} · 所有工位实时可见
            </div>
          </div>

          <div className={styles.liveGrid}>
            {/* 左侧 · 成交流水（交易市场感） */}
            <div className={styles.tickerPanel}>
              <div className={styles.tickerHead}>
                <span>最新派遣成交</span>
                <span className={styles.tickerSub}>实时更新</span>
              </div>
              <div className={styles.tickerList}>
                {recentEvents.map((ev, idx) => (
                  <div key={ev.id} className={`${styles.tickerRow} ${idx === 0 ? styles.tickerRowNew : ""}`}>
                    <span className={styles.tickerTime}>{ev.time}</span>
                    <span className={styles.tickerHirer}>{ev.hirer}</span>
                    <span className={styles.tickerAction}>{ev.action}</span>
                    <span className={styles.tickerWorker}>
                      {ev.worker} <span className={styles.tickerNo}>{ev.no}</span>
                    </span>
                    <span className={styles.tickerDuration}>{ev.duration}</span>
                    <span className={`${styles.tickerStatus} ${styles[ev.status]}`}>
                      {ev.status === "done" ? "已交付" : "执行中"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 右侧 · 市场实时数据 + 心跳概览 */}
            <div className={styles.marketPanel}>
              <div className={styles.marketHead}>市场实时</div>

              <div className={styles.statGrid}>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{liveStats.onDuty}</div>
                  <div className={styles.statLabel}>当前在岗员工</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{liveStats.todayMatches}</div>
                  <div className={styles.statLabel}>今日已撮合</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{Math.round(liveStats.avgDuration)}s</div>
                  <div className={styles.statLabel}>平均交付时长</div>
                </div>
                <div className={styles.stat}>
                  <div className={styles.statValue}>{liveStats.hotDept}</div>
                  <div className={styles.statLabel}>当前最热工种</div>
                </div>
              </div>

              <div className={styles.heartbeatOverview}>
                <div className={styles.heartbeatTitle}>工位心跳 · 实时负载</div>
                <div className={styles.heartbeatBars}>
                  {featured.slice(0, 5).map((w, i) => (
                    <div key={i} className={styles.heartbeatItem}>
                      <Avatar text={w.name[0]} bg={w.bg} size="xs" />
                      <div className={styles.heartbeatBar}>
                        <div
                          className={styles.heartbeatFill}
                          style={{ width: `${55 + ((i % 3) - 1) * 18}%` }}
                        />
                      </div>
                      <span className={styles.heartbeatLabel}>{w.workerNo}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 正在上岗的数字员工 */}
      <section className={styles.section}>
        <div className="v3-container">
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>当前可调度工位</h2>
              <p className={styles.sectionSub}>所有员工均已上岗，点击即可发起实时派遣</p>
            </div>
            <Link href="#departments" className={styles.moreLink}>
              查看全部工位 →
            </Link>
          </div>

          <div className={styles.grid}>
            {featured.map((w) => (
              <WorkerCard key={w.id} worker={w} />
            ))}
          </div>
        </div>
      </section>

      {/* 按工种分组 */}
      <section className={styles.section} id="departments">
        <div className="v3-container">
          {departments.map((d, idx) => {
            const list = getWorkersByDepartment(d.key);
            if (list.length === 0) return null;
            return (
              <div key={d.key} className={styles.deptBlock}>
                <div className={styles.deptHeader}>
                  <div className={styles.deptTitleWrap}>
                    <span className={styles.deptIndex}>
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h2 className={styles.deptTitle}>{d.key}</h2>
                      <p className={styles.deptDesc}>{d.subtitle}</p>
                    </div>
                  </div>
                  <span className={styles.deptCount}>{list.length} 位员工</span>
                </div>
                <div className={styles.grid}>
                  {list.map((w) => (
                    <WorkerCard key={w.id} worker={w} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 平台是怎么工作的 */}
      <section className={styles.howItWorks}>
        <div className="v3-container">
          <div className={styles.howHeader}>
            <div>
              <h2 className={styles.howTitle}>派遣及交付只要 4 步</h2>
              <p className={styles.howSub}>无需理解 AI 幻觉和调试套路，直接对接交付标准</p>
            </div>
          </div>
          <div className={styles.stepGrid}>
            {[
              { n: "01", t: "挑选数字员工", d: "根据您的具体应用场景，挑选拥有标准作业流程（SOP）的数字员工" },
              { n: "02", t: "注入任务参数", d: "通过一键测试模板或极简输入表单，将您的工作原料或文字想法注入工位" },
              { n: "03", t: "监视实时日志", d: "点击执行后，可以在实时办公终端中监视该数字员工的业务 Pipeline 进度" },
              { n: "04", t: "下载高精资产", d: "在数十秒内，直接下载标准排版或高精度的渲染成品，试岗期后按次结算" }
            ].map((s) => (
              <div key={s.n} className={styles.step}>
                <span className={styles.stepNum}>STEP {s.n}</span>
                <strong className={styles.stepTitle}>{s.t}</strong>
                <p className={styles.stepDesc}>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className="v3-container">
          <div className={styles.footerInner}>
            <div className={styles.footerBrand}>
              <strong>数字员工派遣调度平台</strong>
              <span>封装闲置 Agent 算力 · 面向未来的分布式高精任务交付网络</span>
            </div>
            <div className={styles.footerLinks}>
              <Link href="/v3">派遣大厅</Link>
              <Link href="/v3/me">我的工位</Link>
              <Link href="/v3#departments">所有工位</Link>
              <Link href="/v3/me/agents">挂载我的 Agent 变现</Link>
            </div>
          </div>
          <div className={styles.footerCopy}>© 2026 数字员工平台</div>
        </div>
      </footer>
    </main>
  );
}
