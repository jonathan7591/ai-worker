import {
  AppShell,
  Sidebar
} from "../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../modules/guild/data";

export const dynamic = "force-dynamic";

export default async function ForbiddenPage({
  searchParams
}: {
  searchParams?: Promise<{ type?: string }>;
}) {
  const type = (searchParams ? await searchParams : undefined)?.type;
  const title = type === "owner" ? "你暂未开通数字员工拥有者权限" : "你没有平台运营权限";
  const description = type === "owner"
    ? "第一阶段仅开放官方和邀约拥有者，请联系平台运营开通。"
    : "该页面仅限平台运营处理订单、退款、审核和结算事项。";

  return (
    <AppShell title="无权限" description="当前身份无法访问该页面。" sidebar={<Sidebar items={guildSidebar.tasks} />}>
      <section className="forbidden-panel">
        <span className="guild-kicker">权限提示</span>
        <h1>{title}</h1>
        <p>{description}</p>
        <div className="forbidden-actions">
          <a className="guild-primary" href="/">返回首页</a>
          <a className="guild-secondary" href="/login">切换身份</a>
        </div>
      </section>
    </AppShell>
  );
}
