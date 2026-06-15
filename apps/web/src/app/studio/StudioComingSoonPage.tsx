import { ArrowLeft, Bell, ChartNoAxesCombined, Settings, ShieldCheck, WalletCards } from "lucide-react";
import {
  AppShell,
  Sidebar
} from "../../modules/guild/components/GuildComponents";
import { guildSidebar } from "../../modules/guild/data";
import { requireOwnerPage } from "../../services/auth/page-guards";

interface StudioComingSoonPageProps {
  description: string;
  title: string;
}

const previewItems = [
  { label: "内测阶段", value: "人工复盘优先", icon: ShieldCheck },
  { label: "数据看板", value: "封闭演练后开放", icon: ChartNoAxesCombined },
  { label: "收益/消息", value: "跟随结算闭环上线", icon: WalletCards },
  { label: "账号设置", value: "beta 环境配置后启用", icon: Settings }
];

export async function StudioComingSoonPage({ description, title }: StudioComingSoonPageProps) {
  await requireOwnerPage();

  return (
    <AppShell
      title={title}
      description={description}
      sidebar={<Sidebar items={guildSidebar.studio} />}
      meta={<a className="guild-secondary" href="/studio"><ArrowLeft size={16} />返回经营台</a>}
    >
      <section className="owner-panel studio-coming-soon">
        <div>
          <span className="guild-kicker">第一期内测</span>
          <h2>{title}暂未开放完整功能</h2>
          <p>
            当前优先保证上架、派单、交付、退款和结算证据链。该模块会在三单封闭演练通过后接入真实数据。
          </p>
        </div>
        <div className="owner-stat-grid">
          {previewItems.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.label}>
                <Icon size={18} />
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </article>
            );
          })}
        </div>
        <div className="owner-assurance-strip">
          <span><Bell size={18} />上线前会在消息中心通知</span>
          <span><ShieldCheck size={18} />当前数据以订单和审计记录为准</span>
        </div>
      </section>
    </AppShell>
  );
}
