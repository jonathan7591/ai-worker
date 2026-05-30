export type AgentBackend = "coze" | "dify" | "n8n" | "openai_compat" | "http";
export type AgentForm = "form" | "chat";
export type AgentStatus = "draft" | "reviewing" | "live" | "paused" | "rejected";

export const BACKEND_LABELS: Record<AgentBackend, string> = {
  coze: "Coze Workflow",
  dify: "Dify",
  n8n: "n8n Webhook",
  openai_compat: "OpenAI 兼容协议",
  http: "通用 HTTP"
};

export const STATUS_LABELS: Record<AgentStatus, { label: string; tone: string }> = {
  draft: { label: "草稿", tone: "neutral" },
  reviewing: { label: "审核中", tone: "warning" },
  live: { label: "已上岗", tone: "success" },
  paused: { label: "已离岗", tone: "muted" },
  rejected: { label: "驳回", tone: "danger" }
};

export interface DevAgent {
  id: string;
  name: string;
  workerNo: string;
  jobTitle: string;
  emoji: string;
  bg: string;
  backend: AgentBackend;
  form: AgentForm;
  status: AgentStatus;
  pricePerRun: number;
  monthlyCalls: number;
  monthlyRevenue: number;
  rating: number;
  thumbDownRate: number;
  updatedAt: string;
}

export const myAgents: DevAgent[] = [
  {
    id: "ec-001",
    name: "张设计",
    workerNo: "EC-001",
    jobTitle: "商品图设计师",
    emoji: "🎨",
    bg: "linear-gradient(135deg, #d9eee8 0%, #b8e0d2 100%)",
    backend: "coze",
    form: "form",
    status: "live",
    pricePerRun: 2,
    monthlyCalls: 892,
    monthlyRevenue: 1247.3,
    rating: 4.8,
    thumbDownRate: 2.1,
    updatedAt: "今天 09:42"
  },
  {
    id: "ct-007",
    name: "小芸",
    workerNo: "CT-007",
    jobTitle: "小红书种草编辑",
    emoji: "📝",
    bg: "linear-gradient(135deg, #fde7d4 0%, #f5c08a 100%)",
    backend: "dify",
    form: "chat",
    status: "live",
    pricePerRun: 3,
    monthlyCalls: 412,
    monthlyRevenue: 864.5,
    rating: 4.7,
    thumbDownRate: 3.8,
    updatedAt: "昨天 16:20"
  },
  {
    id: "draft-1",
    name: "(未命名)",
    workerNo: "—",
    jobTitle: "PPT 配图助手",
    emoji: "🖼️",
    bg: "linear-gradient(135deg, #ecf6f3 0%, #c8e8db 100%)",
    backend: "n8n",
    form: "form",
    status: "draft",
    pricePerRun: 0,
    monthlyCalls: 0,
    monthlyRevenue: 0,
    rating: 0,
    thumbDownRate: 0,
    updatedAt: "前天 14:08"
  },
  {
    id: "rev-1",
    name: "阿数",
    workerNo: "—",
    jobTitle: "数据日报员",
    emoji: "📊",
    bg: "linear-gradient(135deg, #d9eee8 0%, #a8d4c2 100%)",
    backend: "openai_compat",
    form: "form",
    status: "reviewing",
    pricePerRun: 5,
    monthlyCalls: 0,
    monthlyRevenue: 0,
    rating: 0,
    thumbDownRate: 0,
    updatedAt: "昨天 10:00"
  }
];

export interface DevEarning {
  month: string;
  gross: number;
  netToDeveloper: number;
  callCount: number;
}

export const earningsHistory: DevEarning[] = [
  { month: "5 月", gross: 3015, netToDeveloper: 2111, callCount: 1304 },
  { month: "4 月", gross: 2440, netToDeveloper: 1708, callCount: 1056 },
  { month: "3 月", gross: 1820, netToDeveloper: 1274, callCount: 743 }
];

export const devWalletBalance = 856.1;

export interface AdminPendingAgent {
  id: string;
  agentName: string;
  developer: string;
  backend: AgentBackend;
  submittedAt: string;
  pricePerRun: number;
}

export const adminPending: AdminPendingAgent[] = [
  {
    id: "p1",
    agentName: "数据日报员 · 阿数",
    developer: "陈开发",
    backend: "openai_compat",
    submittedAt: "今天 09:12",
    pricePerRun: 5
  },
  {
    id: "p2",
    agentName: "合同审查员 · 小法",
    developer: "李法务",
    backend: "dify",
    submittedAt: "今天 11:48",
    pricePerRun: 8
  },
  {
    id: "p3",
    agentName: "面试题出题官",
    developer: "HR 工坊",
    backend: "coze",
    submittedAt: "昨天 16:32",
    pricePerRun: 3
  },
  {
    id: "p4",
    agentName: "财报解读员",
    developer: "云财经",
    backend: "http",
    submittedAt: "昨天 14:05",
    pricePerRun: 6
  }
];

export interface AdminInvalidReport {
  id: string;
  user: string;
  agentName: string;
  reason: string;
  reportedAt: string;
}

export const adminInvalidReports: AdminInvalidReport[] = [
  {
    id: "i1",
    user: "李老板",
    agentName: "张设计 · 商品图×3",
    reason: "图片有水印没去干净",
    reportedAt: "今天 08:40"
  },
  {
    id: "i2",
    user: "王总",
    agentName: "小芸 · 种草文",
    reason: "文风偏推销，不像小红书",
    reportedAt: "今天 09:18"
  },
  {
    id: "i3",
    user: "Tina",
    agentName: "阿强 · 标题×5",
    reason: "标题里出现违禁词",
    reportedAt: "昨天 18:22"
  }
];

export const adminTodayStats = {
  newSignups: 124,
  totalCalls: 8432,
  gmv: 16840,
  takeRate: 5052,
  agentsLive: 12,
  agentsPending: adminPending.length,
  invalidReports: adminInvalidReports.length
};

export const adminTopAgents = [
  { name: "商品图生成 · 张设计", revenue: 12890 },
  { name: "小红书种草 · 小芸", revenue: 9310 },
  { name: "抖音脚本 · 阿琳", revenue: 6720 },
  { name: "PPT 助理 · 小Q", revenue: 5840 },
  { name: "客服话术 · 林姐", revenue: 4150 }
];

export const adminUnmetSearches = [
  { query: "合同审查", count: 87 },
  { query: "PPT 配图生成", count: 64 },
  { query: "财报分析", count: 52 },
  { query: "招聘 JD 撰写", count: 41 },
  { query: "邮件回复模板", count: 33 }
];
