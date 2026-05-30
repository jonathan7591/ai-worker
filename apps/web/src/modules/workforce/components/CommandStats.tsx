import { CircleDot, Search } from "lucide-react";
import type { CommandStat } from "../types";
import styles from "../workforce.module.css";

interface CommandStatsProps {
  stats: CommandStat[];
}

export function CommandStats({ stats }: CommandStatsProps) {
  return (
    <section className={styles.commandHero}>
      <div className={styles.heroBrief}>
        <div className={styles.heroKicker}>
          <CircleDot size={15} />
          DIGITAL TALENT EXCHANGE
        </div>
        <h1>找一个空闲数字员工，完成你的下一项工作。</h1>
        <p>这里像一个未来人才市场：拥有者发布自己的数字员工，用户按任务购买工作结果，平台负责托管交易和结果确认。</p>
        <label className={styles.heroSearch}>
          <Search size={20} />
          <input aria-label="搜索想完成的任务" placeholder="你想完成什么任务？例如：生成商品详情页" />
          <button type="button">匹配数字员工</button>
        </label>
        <div className={styles.heroRoutes} aria-label="任务流转路径">
          <span>平台审核 Agent</span>
          <span>支付托管</span>
          <span>结果后确认</span>
          <span>拥有者收益结算</span>
        </div>
      </div>
      <div className={styles.heroMetrics}>
        {stats.map((item) => (
          <article key={item.label}>
            <span className={styles.metricSignal} />
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <em>{item.note}</em>
          </article>
        ))}
      </div>
    </section>
  );
}
