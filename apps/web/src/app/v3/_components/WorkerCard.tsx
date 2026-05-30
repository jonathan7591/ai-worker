import Link from "next/link";
import type { Worker } from "../_data/types";
import { Avatar } from "./Avatar";
import { MoneyText } from "./MoneyText";
import { StatusDot } from "./StatusDot";
import styles from "./WorkerCard.module.css";

export function WorkerCard({ worker }: { worker: Worker }) {
  return (
    <Link href={`/v3/workers/${worker.id}`} className={styles.card}>
      <div className={styles.header}>
        <Avatar text={worker.name[0]} bg={worker.bg} size="md" />
        <div className={styles.headerInfo}>
          <div className={styles.name}>
            {worker.name}
            <span className={styles.workerNo}>{worker.workerNo}</span>
          </div>
          <div className={styles.jobTitle}>{worker.jobTitle}</div>
        </div>
      </div>

      <div className={styles.intro}>{worker.intro}</div>

      <div className={styles.footer}>
        <div className={styles.left}>
          <StatusDot status={worker.status} size="sm" />
          <span className={styles.divider}>·</span>
          <span className={styles.served}>已服务 {worker.served.toLocaleString()}</span>
        </div>
        <div className={styles.right}>
          <span className={styles.rating}>★ {worker.rating}</span>
          <MoneyText amount={worker.pricing.perRun} unit="/次" size="sm" tone="brand" />
        </div>
      </div>
    </Link>
  );
}
