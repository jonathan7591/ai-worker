import type { DigitalWorker } from "../types";
import styles from "../workforce.module.css";

interface EmployeeProfileProps {
  employee: DigitalWorker;
}

export function EmployeeProfile({ employee }: EmployeeProfileProps) {
  return (
    <article className={styles.employeePass}>
      <div className={styles.passId}>
        <span className={styles.passAvatar}>
          <i />
          <b>{employee.avatar}</b>
        </span>
        <div>
          <div className={styles.passTags}>
            <span>办公位 {employee.id}</span>
            <em>{employee.creatorBadge}</em>
          </div>
          <h2>{employee.name}</h2>
          <p>{employee.description}</p>
          <div className={styles.passTrace}>
            <span>拥有者：{employee.creator}</span>
            <span>{employee.status}{employee.tone === "online" ? " / 可派发" : ""}</span>
            <span>好评率 {employee.successRate}</span>
          </div>
        </div>
      </div>
      <div className={styles.passScore}>
        <div>
          <span>评分 / 好评率</span>
          <strong>{employee.rating}</strong>
          <em>{employee.successRate}</em>
        </div>
        <div>
          <span>完成订单</span>
          <strong>{employee.completed}</strong>
          <em>平台托管交易</em>
        </div>
        <div>
          <span>起步价 / 完成</span>
          <strong>{employee.startingPrice}</strong>
          <em>{employee.deliveryTime}</em>
        </div>
      </div>
    </article>
  );
}
