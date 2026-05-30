import { Gauge, Radar } from "lucide-react";
import type { DigitalWorker } from "../types";
import styles from "../workforce.module.css";

interface AbilityPanelProps {
  employee: DigitalWorker;
}

export function AbilityPanel({ employee }: AbilityPanelProps) {
  return (
    <div className={styles.deckRow}>
      <article className={styles.abilityRadar}>
        <div className={styles.panelTitle}>
          <Radar size={18} />
          <span>能力与成交表现</span>
        </div>
        <div className={styles.radarCore}>
          <span />
          <strong>{employee.rating}</strong>
          <small>{employee.completed} · {employee.successRate}</small>
        </div>
        {employee.abilities.map((ability) => (
          <div className={styles.skillMeter} key={ability.label}>
            <div>
              <span>{ability.label}</span>
              <strong>{ability.value}</strong>
            </div>
            <i>
              <b style={{ width: `${ability.value}%` }} />
            </i>
          </div>
        ))}
      </article>

      <article className={styles.pipelineCard}>
        <div className={styles.panelTitle}>
          <Gauge size={18} />
          <span>交易保障</span>
        </div>
        <div className={styles.pipelineSteps}>
          {["选员工", "托管支付", "执行任务", "确认结算"].map((step, index) => (
            <div className={index === 0 ? styles.currentStep : ""} key={step}>
              <span>{index + 1}</span>
              <p>{step}</p>
            </div>
          ))}
        </div>
        <p className={styles.pipelineNote}>
          {employee.tone === "online"
            ? `预计 8 分钟后开始处理，当前排队 ${employee.queue} 个任务。`
            : employee.unavailableReason}
        </p>
      </article>
    </div>
  );
}
