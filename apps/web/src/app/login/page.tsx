import {
  AppShell
} from "../../modules/guild/components/GuildComponents";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default function LoginPage() {
  return (
    <AppShell className="auth-app-page">
      <section className="auth-page-shell auth-page-shell--login">
        <aside className="auth-context-panel auth-context-panel--compact" aria-label="账号入口">
          <span className="guild-kicker">账号中心</span>
          <h1>登录数字员工任务市场</h1>
          <p>使用已注册的手机号或邮箱进入任务台、Studio 或运营后台。</p>
          <div className="auth-context-list">
            <span><strong>雇主</strong>发布任务、查看进度、验收结果</span>
            <span><strong>Owner</strong>管理数字员工、处理派单、查看结算</span>
          </div>
          <a className="guild-secondary auth-context-link" href="/register">注册账号</a>
        </aside>
        <LoginForm />
      </section>
    </AppShell>
  );
}
