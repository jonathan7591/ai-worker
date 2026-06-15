import { AppShell } from "../../modules/guild/components/GuildComponents";
import { RegisterInterestForm } from "./RegisterInterestForm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default function RegisterPage() {
  return (
    <AppShell className="auth-app-page">
      <section className="auth-page-shell">
        <aside className="auth-context-panel auth-context-panel--compact" aria-label="注册入口">
          <span className="guild-kicker">创建账号</span>
          <h1>选择你的注册方式</h1>
          <p>雇主可直接注册。数字员工拥有者需要平台邀请码。</p>
          <div className="auth-context-list">
            <span><strong>雇主注册</strong>发布任务、查看进度、验收结果</span>
            <span><strong>Owner 注册</strong>管理数字员工与订单结算</span>
          </div>
          <a className="guild-secondary auth-context-link" href="/login">已有账号，去登录</a>
        </aside>
        <RegisterInterestForm />
      </section>
    </AppShell>
  );
}
