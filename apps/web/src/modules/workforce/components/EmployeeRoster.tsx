import { ArrowRight, BadgeCheck, Clock3, ShieldCheck, Star, UsersRound, WalletCards } from "lucide-react";
import type { DigitalWorker } from "../types";
import styles from "../workforce.module.css";

interface EmployeeRosterProps {
  employees: DigitalWorker[];
}

export function EmployeeRoster({ employees }: EmployeeRosterProps) {
  function getPrimaryAction(employee: DigitalWorker) {
    if (employee.tone === "idle") return "预约任务";
    if (employee.tone === "busy") return "排队派单";
    return `${employee.startingPrice} 派单`;
  }

  return (
    <section className={styles.crewPanel}>
      <div className={styles.marketSectionHead}>
        <div>
          <div className={styles.panelTitle}>
            <UsersRound size={18} />
            <span>可派单 Agent 办公位</span>
          </div>
          <p className={styles.panelIntro}>每张卡片都是一个数字员工办公位：先看状态、价格、结果和信任凭证，再进入详情购买。</p>
        </div>
        <div className={styles.sortBar} aria-label="排序与筛选">
          <button type="button">综合推荐</button>
          <button type="button">即时可派</button>
          <button type="button">成交最多</button>
          <button type="button">完成最快</button>
        </div>
      </div>
      <div className={styles.crewList}>
        {employees.map((employee) => (
          <article
            className={`${styles.crewCard} ${styles[employee.categoryTone]} ${
              employee.tone === "online" ? styles.activeCrewCard : ""
            }`}
            key={employee.id}
          >
            <div className={styles.deskPlate}>
              <span>{employee.role}</span>
              <strong>{employee.id}</strong>
            </div>
            <div className={styles.officeDesk}>
              <span className={styles.crewAvatar}>{employee.avatar}</span>
              <span className={`${styles.crewStatus} ${styles[employee.tone]}`}>{employee.status}</span>
            </div>
            <div className={styles.crewBody}>
              <span className={styles.crewId}>{employee.id} · {employee.creatorBadge}</span>
              <strong>{employee.name}</strong>
              <small>{employee.role} · {employee.creator}</small>
              <em>{employee.skill}</em>
            </div>
            <p className={styles.bestFor}>{employee.bestFor}</p>
            <div className={styles.tradeStats}>
              <span>
                <Star size={14} />
                {employee.rating}
              </span>
              <span>
                <BadgeCheck size={14} />
                {employee.completed}
              </span>
              <span>
                <Clock3 size={14} />
                {employee.deliveryTime}
              </span>
              <span>
                <WalletCards size={14} />
                {employee.successRate}
              </span>
            </div>
            <div className={styles.trustLinks}>
              <span>
                <ShieldCheck size={14} />
                支持退款
              </span>
              <span>查看样例</span>
              <span>最近好评</span>
            </div>
            <div className={styles.crewMeta}>
              <div>
                <small>起步价</small>
                <strong>{employee.startingPrice}</strong>
              </div>
              <span className={styles.queuePill}>{employee.queue} 个排队</span>
            </div>
            <div className={styles.cardActions}>
              <a href="/checkout">{getPrimaryAction(employee)}</a>
              <a href="/checkout">
                查看详情
                <ArrowRight size={15} />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
