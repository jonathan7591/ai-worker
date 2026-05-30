import type { WorkerStatus } from "../_data/types";
import styles from "./StatusDot.module.css";

const labelMap: Record<WorkerStatus, string> = {
  on_duty: "在岗",
  busy: "繁忙",
  off_duty: "休假"
};

export function StatusDot({
  status,
  withLabel = true,
  size = "md"
}: {
  status: WorkerStatus;
  withLabel?: boolean;
  size?: "sm" | "md";
}) {
  return (
    <span className={`${styles.wrap} ${styles[size]}`}>
      <span className={`${styles.dot} ${styles[status]}`} />
      {withLabel ? <span className={styles.label}>{labelMap[status]}</span> : null}
    </span>
  );
}
