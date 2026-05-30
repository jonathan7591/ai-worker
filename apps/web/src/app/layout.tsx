import type { Metadata } from "next";
import "./globals.css";
import "../modules/guild/guild.css";

export const metadata: Metadata = {
  title: "数字员工 AI 任务交易平台",
  description: "雇佣现成数字员工，快速完成具体工作"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
