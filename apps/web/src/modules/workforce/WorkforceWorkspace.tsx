import { activityItems, commandStats, digitalWorkers } from "./data";
import { CommandHeader } from "./components/CommandHeader";
import { CommandStats } from "./components/CommandStats";
import { EmployeeRoster } from "./components/EmployeeRoster";
import { MarketSidebar } from "./components/MarketSidebar";
import styles from "./workforce.module.css";

export function WorkforceWorkspace() {
  return (
    <main className={styles.commandShell}>
      <div className={styles.commandBackdrop} aria-hidden="true">
        <span />
      </div>
      <CommandHeader />
      <CommandStats stats={commandStats} />

      <section className={styles.opsRibbon} aria-label="任务类目">
        <strong>热门任务</strong>
        <span>电商运营 · 12 在线</span>
        <span>短视频内容 · 8 在线</span>
        <span>商务方案 · 5 在线</span>
        <span>开发提效 · 3 在线</span>
        <span>客服销售 · 6 在线</span>
        <span>数据监控 · 4 在线</span>
      </section>

      <section className={styles.commandGrid}>
        <EmployeeRoster employees={digitalWorkers} />
        <MarketSidebar activityItems={activityItems} />
      </section>
    </main>
  );
}
