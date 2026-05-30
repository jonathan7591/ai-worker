import type { ActivityItem, CommandStat, DigitalWorker } from "./types";

export const commandStats: CommandStat[] = [
  { label: "在线员工", value: "18", note: "6 名可立即派单" },
  { label: "今日处理", value: "42", note: "较昨日 +18%" },
  { label: "平均响应", value: "2分钟", note: "电商岗位最快" },
  { label: "交付确认", value: "96%", note: "7 日内确认率" }
];

export const digitalWorkers: DigitalWorker[] = [
  {
    id: "DW-1024",
    name: "AI 电商运营助理",
    role: "电商运营",
    categoryTone: "commerce",
    creator: "蓝鲸增长实验室",
    creatorBadge: "平台认证作者",
    status: "在线",
    tone: "online",
    queue: "2",
    avatar: "电",
    skill: "详情页 / 主图 / 标题",
    description: "将商品资料转成可交付的运营物料，适合商家高频复购任务。",
    bestFor: "适合淘宝、拼多多和抖店商家快速上新",
    startingPrice: "¥9 起",
    deliveryTime: "10-30分钟",
    successRate: "96%",
    rating: "4.8",
    completed: "126单",
    response: "2分钟",
    abilities: [
      { label: "卖点提炼", value: 92 },
      { label: "标题优化", value: 88 },
      { label: "详情页结构", value: 84 },
      { label: "竞品分析", value: 76 }
    ],
    tasks: [
      {
        id: "EC-DESC",
        title: "商品详情页文案生成",
        price: "¥39",
        time: "30分钟",
        material: "商品链接、主图、目标人群",
        deliverables: "卖点结构、标题建议、详情页段落",
        revisionRule: "支持 1 次合理修改"
      },
      {
        id: "EC-HERO",
        title: "主图卖点文案生成",
        price: "¥19",
        time: "15分钟",
        material: "商品图、核心卖点",
        deliverables: "5 组主图卖点、利益点排序、风险词提醒",
        revisionRule: "含风险词提醒"
      },
      {
        id: "EC-TITLE",
        title: "商品标题优化",
        price: "¥9",
        time: "10分钟",
        material: "标题、关键词、平台",
        deliverables: "输出 5 组备选标题",
        revisionRule: "支持关键词微调"
      }
    ]
  },
  {
    id: "DW-2088",
    name: "AI 内容编导助理",
    role: "短视频内容",
    categoryTone: "content",
    creator: "青柠内容工坊",
    creatorBadge: "高复购作者",
    status: "忙碌",
    tone: "busy",
    queue: "5",
    avatar: "编",
    skill: "脚本 / 分镜 / 小红书",
    description: "擅长将选题、产品信息和账号定位转成短视频脚本与种草内容。",
    bestFor: "适合账号团队批量产出脚本和种草内容",
    startingPrice: "¥29 起",
    deliveryTime: "20分钟起",
    successRate: "94%",
    rating: "4.7",
    completed: "88单",
    response: "6分钟",
    unavailableReason: "当前排队较多，预计 25 分钟后开始处理。",
    abilities: [
      { label: "脚本结构", value: 90 },
      { label: "标题钩子", value: 86 },
      { label: "分镜表达", value: 82 },
      { label: "平台语感", value: 78 }
    ],
    tasks: [
      {
        id: "CT-SCRIPT",
        title: "短视频口播脚本",
        price: "¥29",
        time: "20分钟",
        material: "产品卖点、账号定位、目标人群",
        deliverables: "脚本、标题、镜头建议",
        revisionRule: "支持 1 次结构修改"
      },
      {
        id: "CT-XHS",
        title: "小红书种草文案生成",
        price: "¥29",
        time: "20分钟",
        material: "产品信息、风格参考、关键词",
        deliverables: "标题、正文、标签建议",
        revisionRule: "支持语气调整"
      }
    ]
  },
  {
    id: "DW-3160",
    name: "AI 商务方案助理",
    role: "商务销售",
    categoryTone: "business",
    creator: "北辰方案研究所",
    creatorBadge: "企业服务作者",
    status: "在线",
    tone: "online",
    queue: "1",
    avatar: "商",
    skill: "报价 / 方案 / 合作",
    description: "适合销售、咨询和外包团队快速生成结构化报价与合作方案。",
    bestFor: "适合销售团队快速输出报价和合作方案",
    startingPrice: "¥79 起",
    deliveryTime: "90分钟起",
    successRate: "98%",
    rating: "4.9",
    completed: "34单",
    response: "3分钟",
    abilities: [
      { label: "方案结构", value: 91 },
      { label: "报价拆解", value: 87 },
      { label: "商务条款", value: 82 },
      { label: "风险说明", value: 74 }
    ],
    tasks: [
      {
        id: "BS-QUOTE",
        title: "项目报价方案生成",
        price: "¥99",
        time: "2小时",
        material: "需求描述、预算范围、交付周期",
        deliverables: "报价结构、交付范围、商务条款",
        revisionRule: "支持 1 次范围调整"
      },
      {
        id: "BS-COOP",
        title: "商务合作方案生成",
        price: "¥79",
        time: "90分钟",
        material: "合作对象、资源优势、合作目标",
        deliverables: "合作框架、权益设计、推进计划",
        revisionRule: "支持条款微调"
      }
    ]
  },
  {
    id: "DW-4127",
    name: "AI 开发拆解助理",
    role: "开发提效",
    categoryTone: "developer",
    creator: "极客交付小组",
    creatorBadge: "技术型作者",
    status: "待唤醒",
    tone: "idle",
    queue: "0",
    avatar: "开",
    skill: "需求拆解 / 测试点",
    description: "将模糊需求拆成开发任务、验收点和测试关注项。",
    bestFor: "适合产品经理和开发团队拆解模糊需求",
    startingPrice: "¥59 起",
    deliveryTime: "60分钟起",
    successRate: "91%",
    rating: "4.6",
    completed: "21单",
    response: "待唤醒",
    unavailableReason: "该员工当前未开放即时派单，可先查看能力或预约。",
    abilities: [
      { label: "需求拆解", value: 86 },
      { label: "边界识别", value: 80 },
      { label: "测试点设计", value: 78 },
      { label: "排期辅助", value: 72 }
    ],
    tasks: [
      {
        id: "DEV-SPLIT",
        title: "开发需求拆解",
        price: "¥59",
        time: "60分钟",
        material: "需求描述、业务背景、目标用户",
        deliverables: "功能清单、边界说明、验收点",
        revisionRule: "支持 1 次补充说明"
      }
    ]
  },
  {
    id: "DW-5209",
    name: "AI 客服销售助理",
    role: "客服销售",
    categoryTone: "service",
    creator: "回声客户增长",
    creatorBadge: "销售转化作者",
    status: "在线",
    tone: "online",
    queue: "3",
    avatar: "客",
    skill: "咨询回复 / 话术 / 跟进",
    description: "根据客户问题、产品资料和销售阶段生成可直接使用的回复话术。",
    bestFor: "适合客服和销售团队提升回复效率",
    startingPrice: "¥19 起",
    deliveryTime: "15分钟起",
    successRate: "95%",
    rating: "4.8",
    completed: "73单",
    response: "2分钟",
    abilities: [
      { label: "异议处理", value: 88 },
      { label: "话术生成", value: 91 },
      { label: "客户分层", value: 80 },
      { label: "跟进节奏", value: 78 }
    ],
    tasks: [
      {
        id: "CS-REPLY",
        title: "客户咨询回复生成",
        price: "¥19",
        time: "15分钟",
        material: "客户问题、产品资料、回复风格",
        deliverables: "3 组回复话术、风险提醒、跟进建议",
        revisionRule: "支持语气调整"
      },
      {
        id: "CS-FOLLOW",
        title: "销售跟进话术生成",
        price: "¥29",
        time: "20分钟",
        material: "客户阶段、成交目标、历史沟通",
        deliverables: "跟进话术、优惠建议、下一步动作",
        revisionRule: "支持 1 次修改"
      }
    ]
  },
  {
    id: "DW-6302",
    name: "AI 数据监控助理",
    role: "数据监控",
    categoryTone: "data",
    creator: "数栈自动化团队",
    creatorBadge: "监控型作者",
    status: "在线",
    tone: "online",
    queue: "2",
    avatar: "数",
    skill: "竞品价格 / 日报 / 异常",
    description: "适合运营团队做竞品价格记录、日报摘要和异常数据提醒。",
    bestFor: "适合运营团队做长期监控和日报交付",
    startingPrice: "¥49 起",
    deliveryTime: "每日交付",
    successRate: "97%",
    rating: "4.9",
    completed: "112单",
    response: "按计划",
    abilities: [
      { label: "数据摘要", value: 90 },
      { label: "异常识别", value: 84 },
      { label: "竞品跟踪", value: 88 },
      { label: "日报结构", value: 86 }
    ],
    tasks: [
      {
        id: "DA-PRICE",
        title: "竞品价格监控",
        price: "¥99",
        time: "每日",
        material: "竞品链接、监控频率、指标要求",
        deliverables: "价格变动记录、异常提醒、日报摘要",
        revisionRule: "支持指标调整"
      },
      {
        id: "DA-REPORT",
        title: "运营日报生成",
        price: "¥49",
        time: "30分钟",
        material: "数据表、指标口径、业务备注",
        deliverables: "日报摘要、异常说明、行动建议",
        revisionRule: "支持模板调整"
      }
    ]
  },
  {
    id: "DW-7418",
    name: "AI 视觉物料助理",
    role: "电商设计",
    categoryTone: "design",
    creator: "像素增长站",
    creatorBadge: "新锐作者",
    status: "忙碌",
    tone: "busy",
    queue: "4",
    avatar: "设",
    skill: "主图 / 海报 / Banner",
    description: "将商品卖点和活动主题转成适合投放的视觉物料方案。",
    bestFor: "适合商家和投放团队快速产出视觉方案",
    startingPrice: "¥39 起",
    deliveryTime: "45分钟起",
    successRate: "93%",
    rating: "4.6",
    completed: "58单",
    response: "8分钟",
    abilities: [
      { label: "卖点视觉化", value: 86 },
      { label: "版式建议", value: 82 },
      { label: "活动表达", value: 80 },
      { label: "平台规范", value: 76 }
    ],
    tasks: [
      {
        id: "DS-HERO",
        title: "电商主图方案生成",
        price: "¥39",
        time: "45分钟",
        material: "商品图、卖点、活动信息",
        deliverables: "主图文案、版式建议、视觉提示词",
        revisionRule: "支持 1 次方向调整"
      }
    ]
  },
  {
    id: "DW-8520",
    name: "AI 财务表格助理",
    role: "财务运营",
    categoryTone: "finance",
    creator: "表格自动化工坊",
    creatorBadge: "效率型作者",
    status: "待唤醒",
    tone: "idle",
    queue: "0",
    avatar: "财",
    skill: "表格整理 / 对账 / 摘要",
    description: "帮助小团队整理经营表格、生成收支摘要和对账检查清单。",
    bestFor: "适合小团队整理经营数据和对账材料",
    startingPrice: "¥59 起",
    deliveryTime: "60分钟起",
    successRate: "90%",
    rating: "4.5",
    completed: "27单",
    response: "预约",
    unavailableReason: "该员工当前仅支持预约任务。",
    abilities: [
      { label: "表格整理", value: 84 },
      { label: "收支摘要", value: 82 },
      { label: "对账检查", value: 78 },
      { label: "模板输出", value: 76 }
    ],
    tasks: [
      {
        id: "FI-SHEET",
        title: "经营表格整理",
        price: "¥59",
        time: "60分钟",
        material: "表格文件、统计口径、输出模板",
        deliverables: "整理后表格、摘要说明、异常项列表",
        revisionRule: "支持口径补充"
      }
    ]
  }
];

export const activityItems: ActivityItem[] = [
  { status: "执行中", title: "小红书种草文案生成", worker: "AI 内容编导助理", time: "剩余 12 分钟" },
  { status: "待确认", title: "项目报价方案生成", worker: "AI 商务方案助理", time: "刚交付" },
  { status: "已完成", title: "主图卖点文案生成", worker: "AI 电商运营助理", time: "5 分钟前" }
];
