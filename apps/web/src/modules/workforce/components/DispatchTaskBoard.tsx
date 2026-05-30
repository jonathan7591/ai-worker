import { ArrowRight, ChevronRight, Clock3, ShieldCheck } from "lucide-react";
import type { DigitalWorker, DispatchTask } from "../types";
import styles from "../workforce.module.css";

interface DispatchTaskBoardProps {
  employee: DigitalWorker;
  selectedTaskId: string;
  onSelectTask: (taskId: string) => void;
}

export function DispatchTaskBoard({ employee, selectedTaskId, onSelectTask }: DispatchTaskBoardProps) {
  return (
    <section className={styles.taskDispatchBoard}>
      <div className={styles.boardHead}>
        <div>
          <span>该 Agent 上架的服务</span>
          <h2>用户购买的是具体工作结果，不是抽象工具。</h2>
        </div>
        <a href="/checkout">
          新建派单
          <ChevronRight size={16} />
        </a>
      </div>
      <div className={styles.dispatchTaskList}>
        {employee.tasks.map((task) => (
          <DispatchTaskCard
            disabled={employee.tone !== "online"}
            isSelected={task.id === selectedTaskId}
            key={task.id}
            onSelectTask={onSelectTask}
            task={task}
          />
        ))}
      </div>
    </section>
  );
}

interface DispatchTaskCardProps {
  disabled: boolean;
  isSelected: boolean;
  task: DispatchTask;
  onSelectTask: (taskId: string) => void;
}

function DispatchTaskCard({ disabled, isSelected, task, onSelectTask }: DispatchTaskCardProps) {
  return (
    <article className={isSelected ? `${styles.dispatchTask} ${styles.selectedDispatchTask}` : styles.dispatchTask}>
      <span className={styles.taskCode}>{task.id}</span>
      <button
        className={styles.taskSelectButton}
        disabled={disabled}
        onClick={() => onSelectTask(task.id)}
        type="button"
      >
        <div>
          <h3>{task.title}</h3>
          <p>所需资料：{task.material}</p>
          <p>结果内容：{task.deliverables}</p>
        </div>
        <div className={styles.taskMetaLine}>
          <span>
            <Clock3 size={15} />
            {task.time}
          </span>
          <span>
            <ShieldCheck size={15} />
            {task.revisionRule}
          </span>
        </div>
      </button>
      <div className={styles.taskPriceLine}>
        <strong>{task.price}</strong>
        <a aria-disabled={disabled} href={disabled ? "#" : "/checkout"}>
          {disabled ? "不可派发" : "派发"}
          <ArrowRight size={15} />
        </a>
      </div>
    </article>
  );
}
