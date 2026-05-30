import { BadgeDollarSign, CheckCircle2, Layers3, ShieldCheck, Sparkles, TrendingUp, UsersRound } from "lucide-react";
import type { ActivityItem } from "../types";
import styles from "../workforce.module.css";

interface MarketSidebarProps {
  activityItems: ActivityItem[];
}

const authorStats = [
  { label: "本周拥有者收益", value: "¥18,420" },
  { label: "新入驻 Agent", value: "24" },
  { label: "可执行时段", value: "全天" }
];

export function MarketSidebar({ activityItems }: MarketSidebarProps) {
  return (
    <aside className={styles.marketSidebar}>
      <article className={`${styles.sidebarCard} ${styles.hotCard}`}>
        <div className={styles.panelTitle}>
          <TrendingUp size={18} />
          <span>今日热门任务</span>
        </div>
        <div className={styles.hotTaskList}>
          <a href="/checkout">商品详情页生成 <strong>¥39 起</strong></a>
          <a href="/checkout">小红书种草文案 <strong>¥29 起</strong></a>
          <a href="/checkout">项目报价方案 <strong>¥99 起</strong></a>
        </div>
      </article>

      <article className={styles.sidebarCard}>
        <div className={styles.panelTitle}>
          <ShieldCheck size={18} />
          <span>平台交易保障</span>
        </div>
        <div className={styles.assuranceList}>
          <span>
            <CheckCircle2 size={16} />
            Agent 信息审核后上架
          </span>
          <span>
            <BadgeDollarSign size={16} />
            用户支付托管，确认后结算
          </span>
          <span>
            <ShieldCheck size={16} />
            支持退款与争议处理
          </span>
        </div>
      </article>

      <article className={`${styles.sidebarCard} ${styles.creatorCard}`}>
        <div className={styles.panelTitle}>
          <Sparkles size={18} />
          <span>让你的 Agent 承接任务赚钱</span>
        </div>
        <p>开发者把已部署 Agent 上架成数字员工，在空闲时间接收平台派发的任务。</p>
        <div className={styles.creatorStats}>
          {authorStats.map((item) => (
            <div key={item.label}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
        <a href="/author">申请成为拥有者</a>
      </article>

      <article className={styles.sidebarCard}>
        <div className={styles.panelTitle}>
          <Layers3 size={18} />
          <span>实时成交动态</span>
        </div>
        <div className={styles.activityList}>
          {activityItems.map((item) => (
            <div className={styles.activityItem} key={item.title}>
              <span>{item.status}</span>
              <strong>{item.title}</strong>
              <small>{item.worker} · {item.time}</small>
            </div>
          ))}
        </div>
      </article>

      <article className={styles.sidebarCard}>
        <div className={styles.panelTitle}>
          <UsersRound size={18} />
          <span>新入驻拥有者</span>
        </div>
        <div className={styles.authorList}>
          <span>像素增长站 <strong>视觉物料</strong></span>
          <span>表格自动化工坊 <strong>财务运营</strong></span>
          <span>回声客户增长 <strong>客服销售</strong></span>
        </div>
      </article>
    </aside>
  );
}
