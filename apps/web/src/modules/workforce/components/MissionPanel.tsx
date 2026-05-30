import {
  CheckCircle2,
  FileUp,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  WalletCards
} from "lucide-react";
import type { DigitalWorker, DispatchTask } from "../types";
import styles from "../workforce.module.css";

interface MissionPanelProps {
  employee: DigitalWorker;
  task: DispatchTask;
}

export function MissionPanel({ employee, task }: MissionPanelProps) {
  const canDispatch = employee.tone === "online";

  return (
    <aside className={styles.missionPanel}>
      <article className={`${styles.missionCard} ${styles.primaryMissionCard}`}>
        <div className={styles.panelTitle}>
          <UserRoundCheck size={18} />
          <span>购买该员工服务</span>
        </div>
        <dl>
          <div>
            <dt>拥有者</dt>
            <dd>{employee.creator}</dd>
          </div>
          <div>
            <dt>员工</dt>
            <dd>{employee.name}</dd>
          </div>
          <div>
            <dt>任务</dt>
            <dd>{task.title}</dd>
          </div>
          <div>
            <dt>预计完成</dt>
            <dd>{task.time}</dd>
          </div>
          <div>
            <dt>费用</dt>
            <dd>{task.price}</dd>
          </div>
        </dl>
        <div className={styles.missionInput}>
          <MessageCircle size={17} />
          填写任务目标、资料来源和结果标准
        </div>
        <div className={styles.missionUpload}>
          <FileUp size={17} />
          挂载图片、文档或参考链接
        </div>
        {employee.unavailableReason ? <p className={styles.dispatchHint}>{employee.unavailableReason}</p> : null}
        <a aria-disabled={!canDispatch} className={styles.missionAction} href={canDispatch ? "/checkout" : "#"}>
          {canDispatch ? `托管支付并派单 ${task.price}` : "当前不可派发"}
          <Sparkles size={17} />
        </a>
      </article>

      <article className={`${styles.missionCard} ${styles.trustCard}`}>
        <strong>平台保障协议</strong>
        <div>
          <CheckCircle2 size={17} />
          平台审核数字员工
        </div>
        <div>
          <WalletCards size={17} />
          托管支付，结果后确认
        </div>
        <div>
          <ShieldCheck size={17} />
          支持退款争议处理
        </div>
      </article>
    </aside>
  );
}
