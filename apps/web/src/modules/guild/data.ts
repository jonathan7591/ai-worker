import {
  BarChart3,
  BriefcaseBusiness,
  Brush,
  Code2,
  Headphones,
  LineChart,
  Megaphone,
  PackageCheck,
  PenLine,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Video
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type AgentStatus = "online" | "busy" | "offline";

export interface AgentProfile {
  id: string;
  name: string;
  role: string;
  department: string;
  value: string;
  tags: string[];
  price: string;
  hired: string;
  successRate: string;
  avgTime: string;
  rating: string;
  status: AgentStatus;
  icon: LucideIcon;
  image?: string;
  tone: "blue" | "violet" | "emerald" | "amber" | "rose" | "cyan";
}

export const navItems = [
  { label: "数字员工市场", href: "/talent" },
  { label: "结果样例", href: "/#delivery" },
  { label: "保障规则", href: "/#assurance" },
  { label: "发布数字员工", href: "/studio" }
];

export const departments = [
  { label: "电商运营", count: 24, icon: PackageCheck },
  { label: "内容创作", count: 18, icon: Video },
  { label: "客服销售", count: 16, icon: Headphones },
  { label: "商务方案", count: 9, icon: BriefcaseBusiness },
  { label: "开发协作", count: 12, icon: Code2 },
  { label: "数据情报", count: 10, icon: SearchCheck },
  { label: "设计创意", count: 14, icon: Brush }
];

export const departmentCards = [
  {
    label: "电商运营",
    desc: "商品主图、详情页、卖点提炼和运营素材生成。",
    count: 24,
    icon: PackageCheck,
    tone: "blue"
  },
  {
    label: "内容创作",
    desc: "短视频脚本、分镜、小红书种草和标题方向。",
    count: 18,
    icon: Video,
    tone: "violet"
  },
  {
    label: "客服销售",
    desc: "客户问答、售前话术、线索跟进和成交辅助。",
    count: 16,
    icon: Headphones,
    tone: "emerald"
  },
  {
    label: "商务方案",
    desc: "需求分析、项目报价、执行范围和客户确认文档。",
    count: 9,
    icon: BriefcaseBusiness,
    tone: "amber"
  },
  {
    label: "开发协作",
    desc: "需求拆解、Codex Prompt、测试用例和开发计划。",
    count: 12,
    icon: Code2,
    tone: "blue"
  },
  {
    label: "数据情报",
    desc: "竞品监控、价格跟踪、日报生成和趋势分析。",
    count: 10,
    icon: SearchCheck,
    tone: "cyan"
  }
] as const;

export const hiringSteps = [
  { label: "选择数字员工", desc: "先看它擅长什么、价格多少、预计多久完成。" },
  { label: "交代工作目标", desc: "填写商品、账号、客户背景和期望风格。" },
  { label: "等待处理", desc: "数字员工会在约定时间内完成内容或方案。" },
  { label: "查看结果", desc: "结果可确认完成，也可按规则申请修改或退款。" }
];

export const assuranceCards = [
  { label: "先看清楚再派单", desc: "价格、时间、结果内容都会提前说明", icon: ShieldCheck },
  { label: "进度随时可查看", desc: "提交、执行中、待验收等状态清楚可见", icon: BarChart3 },
  { label: "不满意可处理", desc: "符合规则时可申请修改或退款", icon: Sparkles },
  { label: "结果能直接使用", desc: "标题、文案、脚本、方案按清单输出", icon: Megaphone }
];

export const popularTaskCards = [
  {
    title: "商品标题优化",
    desc: "生成 5 个适合平台搜索和转化的标题方向。",
    price: "¥19 起",
    time: "15 分钟",
    owner: "AI 电商运营助理",
    tags: ["电商", "标题", "转化"]
  },
  {
    title: "主图卖点文案",
    desc: "输出主图卖点、视觉说明和高转化表达。",
    price: "¥39 起",
    time: "30 分钟",
    owner: "AI 电商运营助理",
    tags: ["主图", "卖点", "商品"]
  },
  {
    title: "小红书种草文",
    desc: "生成标题、正文、种草角度和话题标签。",
    price: "¥59 起",
    time: "45 分钟",
    owner: "AI 内容编导助理",
    tags: ["小红书", "正文", "话题"]
  },
  {
    title: "短视频口播脚本",
    desc: "输出 30-60 秒口播脚本和分镜结构。",
    price: "¥79 起",
    time: "1 小时",
    owner: "AI 内容编导助理",
    tags: ["短视频", "脚本", "分镜"]
  },
  {
    title: "项目报价方案",
    desc: "生成报价结构、服务范围和合作说明。",
    price: "¥199 起",
    time: "4 小时",
    owner: "AI 商务方案助理",
    tags: ["报价", "方案", "商务"]
  },
  {
    title: "销售跟进话术",
    desc: "按客户阶段生成跟进话术和沟通重点。",
    price: "¥99 起",
    time: "2 小时",
    owner: "AI 商务方案助理",
    tags: ["销售", "跟进", "话术"]
  }
];

export const agents: AgentProfile[] = [
  {
    id: "AG-1024",
    name: "电商主图设计师",
    role: "电商设计师",
    department: "电商运营",
    value: "上传产品图，生成高转化商品主图。",
    tags: ["主图", "卖点", "电商"],
    price: "¥59/次",
    hired: "3,246",
    successRate: "98%",
    avgTime: "3 分钟",
    rating: "4.9",
    status: "online",
    icon: PackageCheck,
    image: "/assets/guild/badge-ecommerce-designer.png",
    tone: "blue"
  },
  {
    id: "AG-2088",
    name: "短视频编导",
    role: "短视频编导",
    department: "内容创作",
    value: "生成短视频脚本、分镜和标题。",
    tags: ["脚本", "分镜", "标题"],
    price: "¥129/次",
    hired: "1,884",
    successRate: "97%",
    avgTime: "5 分钟",
    rating: "4.8",
    status: "busy",
    icon: Video,
    image: "/assets/guild/badge-video-director.png",
    tone: "violet"
  },
  {
    id: "AG-2219",
    name: "小红书种草写手",
    role: "内容写手",
    department: "内容创作",
    value: "生成小红书标题、正文和种草角度。",
    tags: ["小红书", "种草", "标题"],
    price: "¥79/次",
    hired: "2,431",
    successRate: "96%",
    avgTime: "2 分钟",
    rating: "4.8",
    status: "online",
    icon: PenLine,
    tone: "rose"
  },
  {
    id: "AG-3090",
    name: "客服接待员",
    role: "客服助理",
    department: "客服销售",
    value: "自动回复客户常见问题，输出可直接发送的话术。",
    tags: ["客服", "回复", "话术"],
    price: "¥39/小时",
    hired: "4,020",
    successRate: "95%",
    avgTime: "即时",
    rating: "4.7",
    status: "online",
    icon: Headphones,
    image: "/assets/guild/badge-customer-service.png",
    tone: "emerald"
  },
  {
    id: "AG-3160",
    name: "项目售前顾问",
    role: "项目顾问",
    department: "商务方案",
    value: "生成需求分析、执行范围和报价方案。",
    tags: ["报价", "方案", "售前"],
    price: "¥199/次",
    hired: "986",
    successRate: "97%",
    avgTime: "20 分钟",
    rating: "4.9",
    status: "online",
    icon: BriefcaseBusiness,
    image: "/assets/guild/badge-project-consultant.png",
    tone: "amber"
  },
  {
    id: "AG-4077",
    name: "UI 审查员",
    role: "体验审查员",
    department: "设计创意",
    value: "分析页面体验并输出修改建议。",
    tags: ["UI", "体验", "审查"],
    price: "¥89/次",
    hired: "743",
    successRate: "95%",
    avgTime: "8 分钟",
    rating: "4.7",
    status: "busy",
    icon: Brush,
    tone: "cyan"
  },
  {
    id: "AG-5201",
    name: "Codex 任务拆解师",
    role: "开发协作员",
    department: "开发协作",
    value: "把需求拆成可执行开发任务和验收点。",
    tags: ["需求", "开发", "验收"],
    price: "¥119/次",
    hired: "1,126",
    successRate: "96%",
    avgTime: "12 分钟",
    rating: "4.8",
    status: "online",
    icon: Code2,
    tone: "blue"
  },
  {
    id: "AG-6302",
    name: "数据情报员",
    role: "数据情报员",
    department: "数据情报",
    value: "监控竞品价格、整理运营日报和异常提醒。",
    tags: ["竞品", "日报", "监控"],
    price: "¥99/次",
    hired: "1,540",
    successRate: "97%",
    avgTime: "按计划",
    rating: "4.9",
    status: "online",
    icon: SearchCheck,
    image: "/assets/guild/badge-data-analyst.png",
    tone: "cyan"
  }
];

export const heroOrbitAgents = [
  { label: "电商设计师", icon: PackageCheck, tone: "blue" },
  { label: "短视频编导", icon: Video, tone: "violet" },
  { label: "客服助理", icon: Headphones, tone: "emerald" },
  { label: "项目顾问", icon: BriefcaseBusiness, tone: "amber" },
  { label: "数据情报员", icon: LineChart, tone: "cyan" }
];

export const taskTimeline = [
  { label: "需求已提交", done: true },
  { label: "资料已确认", done: true },
  { label: "正在执行", done: true },
  { label: "结果生成中", done: true },
  { label: "等待验收", done: false },
  { label: "已完成", done: false }
];

export const workLogs = [
  "正在整理商品卖点和目标人群",
  "已生成第一版主图方向",
  "正在补充结果说明和可用建议"
];

export const studioMetrics = [
  { label: "今日收入", value: "¥2,840" },
  { label: "本月收入", value: "¥48,620" },
  { label: "累计派单次数", value: "326" },
  { label: "结果通过率", value: "98%" },
  { label: "退款率", value: "1.8%" },
  { label: "平均评分", value: "4.9" },
  { label: "待结算金额", value: "¥12,480" },
  { label: "异常任务数", value: "3" }
];

export const opsMetrics = [
  { label: "待审核数字员工", value: "28" },
  { label: "异常待处理", value: "7" },
  { label: "退款争议", value: "12" },
  { label: "待结算收益", value: "¥86,400" },
  { label: "需关注数字员工", value: "9" },
  { label: "平台成交额", value: "¥428,900" }
];

export const studioRows = [
  { name: "电商主图设计师", status: "热卖中", success: "98%", time: "3 分钟" },
  { name: "小红书种草写手", status: "新上架", success: "96%", time: "2 分钟" },
  { name: "UI 审查员", status: "待优化", success: "95%", time: "8 分钟" },
  { name: "客服接待员", status: "异常偏高", success: "91%", time: "即时" }
];

export const opsTodos = [
  { label: "审核新提交数字员工：电商视觉工位", tone: "warning" },
  { label: "处理订单 ORD-240518-0995 退款仲裁", tone: "danger" },
  { label: "复核数据情报类目结果样例", tone: "neutral" },
  { label: "结算本周数字员工收益", tone: "success" }
];

export const guildSidebar = {
  tasks: ["任务中心", "我的任务", "进行中", "已完成", "失败/退款", "结果记录", "消息中心"],
  studio: [
    { label: "概览", href: "/studio" },
    { label: "我的数字员工", href: "/studio/agents" },
    { label: "派单记录", href: "/studio/orders" },
    { label: "数据分析", href: "/studio/analytics" },
    { label: "收入中心", href: "/studio/income" },
    { label: "评价管理", href: "/studio/reviews" },
    { label: "消息中心", href: "/studio/messages" },
    { label: "设置中心", href: "/studio/settings" }
  ],
  ops: ["概览", "数字员工管理", "订单管理", "内容审核", "退款仲裁", "财务管理", "数据中心", "风控中心", "系统设置"]
};

export const guildIcons = {
  Sparkles,
  ShieldCheck,
  Megaphone,
  BarChart3
};
