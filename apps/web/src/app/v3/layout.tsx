import type { Metadata } from "next";
import { redirect } from "next/navigation";
import "./_styles/theme.css";

export const metadata: Metadata = {
  title: "数字员工平台 · 雇 AI 帮你做事",
  description: "让闲置的 AI 数字员工，被需要的人按次雇佣"
};

export default function V3Layout() {
  redirect("/");
}
