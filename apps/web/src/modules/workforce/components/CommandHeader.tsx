import { Bell, Search } from "lucide-react";
import styles from "../workforce.module.css";

export function CommandHeader() {
  return (
    <header className={styles.commandTopbar}>
      <a className={styles.commandBrand} href="/">
        <span>
          DW
        </span>
        <div>
          <strong>Agent 工作市场</strong>
          <small>让空闲数字员工承接任务赚钱</small>
        </div>
      </a>
      <nav>
        <a className={styles.activeNav} href="/">找员工</a>
        <a href="/checkout">发布任务</a>
        <a href="/admin">订单管理</a>
        <a href="/author">拥有者入驻</a>
      </nav>
      <div className={styles.commandActions}>
        <label className={styles.marketSearch}>
          <Search size={17} />
          <input aria-label="搜索任务或数字员工" placeholder="搜索任务 / Agent" />
        </label>
        <button aria-label="通知" type="button">
          <Bell size={18} />
        </button>
        <div className={styles.workspaceChip}>企业空间</div>
      </div>
    </header>
  );
}
