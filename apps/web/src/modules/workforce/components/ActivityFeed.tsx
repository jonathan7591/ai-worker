import { Layers3 } from "lucide-react";
import type { ActivityItem } from "../types";
import styles from "../workforce.module.css";

interface ActivityFeedProps {
  items: ActivityItem[];
}

export function ActivityFeed({ items }: ActivityFeedProps) {
  return (
    <article className={styles.missionCard}>
      <div className={styles.panelTitle}>
        <Layers3 size={18} />
        <span>实时执行流</span>
      </div>
      <div className={styles.activityList}>
        {items.map((item) => (
          <div className={styles.activityItem} key={item.title}>
            <span>{item.status}</span>
            <strong>{item.title}</strong>
            <small>{item.worker} · {item.time}</small>
          </div>
        ))}
      </div>
    </article>
  );
}
