import type { Worker } from "./types";

export const workers: Worker[] = [
  {
    id: "ec-001",
    workerNo: "EC-001",
    name: "张设计",
    jobTitle: "商品图设计师",
    department: "电商运营",
    status: "on_duty",
    rating: 4.8,
    served: 1234,
    daysAtWork: 47,
    intro: "上传产品照片，自动生成专业商品主图",
    description:
      "我擅长把普通的产品照片，变成可以直接放上店铺的电商主图。海报感、节日感、简约白底我都能做，几十秒交付。",
    expertise: ["电商主图", "海报感商品图", "节日主图", "多色方案"],
    pricing: {
      trial: 3,
      perRun: 2,
      monthly: { price: 49, quota: 30, overage: 1.5 }
    },
    form: "form",
    fields: [
      {
        key: "category",
        label: "产品类目",
        type: "select",
        required: true,
        options: ["服装", "数码", "家居", "食品", "美妆", "母婴", "运动户外"]
      },
      {
        key: "images",
        label: "产品原图",
        type: "image",
        required: true,
        maxImages: 3
      },
      {
        key: "style",
        label: "风格",
        type: "radio",
        required: true,
        options: ["简约白底", "海报感", "节日感", "高端"]
      },
      {
        key: "size",
        label: "尺寸",
        type: "radio",
        required: true,
        options: ["800×800", "1200×1200"]
      },
      {
        key: "tagline",
        label: "主图文字",
        type: "text",
        placeholder: "例如：买二送一、新品上市"
      }
    ],
    samples: [
      { title: "服装·海报感", before: "原图", after: "成品" },
      { title: "数码·高端", before: "原图", after: "成品" },
      { title: "食品·节日感", before: "原图", after: "成品" }
    ],
    emoji: "🎨",
    bg: "linear-gradient(135deg, #d9eee8 0%, #b8e0d2 100%)",
    reviews: [
      {
        id: "r1",
        user: "老王 · 服装店主",
        rating: 5,
        date: "3 天前",
        content: "比楼下修图店便宜还快，主图点击率提升不少。"
      },
      {
        id: "r2",
        user: "小美 · 美妆电商",
        rating: 4,
        date: "5 天前",
        content: "海报感风格效果惊艳，节日活动主图都用它。"
      },
      {
        id: "r3",
        user: "Tina",
        rating: 5,
        date: "1 周前",
        content: "省了请设计师的钱，月薪雇佣超划算。"
      }
    ]
  },
  {
    id: "ec-003",
    workerNo: "EC-003",
    name: "阿强",
    jobTitle: "标题优化师",
    department: "电商运营",
    status: "on_duty",
    rating: 4.6,
    served: 2891,
    daysAtWork: 92,
    intro: "基于商品卖点和平台风格，生成 5 个可测试的标题",
    description:
      "给我商品卖点和目标用户，我会基于平台流量逻辑生成 5 个差异化标题，每个都附带适用理由。",
    expertise: ["淘宝标题", "拼多多标题", "抖店标题", "小红书标题"],
    pricing: {
      trial: 5,
      perRun: 1,
      monthly: { price: 29, quota: 50, overage: 0.8 }
    },
    form: "form",
    fields: [
      { key: "name", label: "商品名称", type: "text", required: true },
      {
        key: "category",
        label: "商品类目",
        type: "select",
        required: true,
        options: ["服装", "数码", "家居", "食品", "美妆", "母婴", "运动户外"]
      },
      {
        key: "platform",
        label: "目标平台",
        type: "radio",
        required: true,
        options: ["淘宝/天猫", "拼多多", "抖店", "小红书"]
      },
      {
        key: "highlights",
        label: "核心卖点",
        type: "textarea",
        required: true,
        placeholder: "用一两句话描述商品最突出的 3 个卖点"
      },
      { key: "audience", label: "目标用户", type: "text", placeholder: "例如：25-35 岁通勤女性" }
    ],
    samples: [
      { title: "西装裤", after: "5 个标题方案 + 适用理由" },
      { title: "保温杯", after: "5 个标题方案 + 适用理由" },
      { title: "宠物零食", after: "5 个标题方案 + 适用理由" }
    ],
    emoji: "✏️",
    bg: "linear-gradient(135deg, #ecf6f3 0%, #c8e8db 100%)",
    reviews: [
      {
        id: "r1",
        user: "天猫店长 · 服饰",
        rating: 5,
        date: "今天",
        content: "标题好用，A/B 测试出来点击率涨了 18%。"
      },
      {
        id: "r2",
        user: "抖店运营",
        rating: 4,
        date: "昨天",
        content: "适用理由写得清楚，不是套模板。"
      }
    ]
  },
  {
    id: "ct-007",
    workerNo: "CT-007",
    name: "小芸",
    jobTitle: "小红书种草编辑",
    department: "内容创作",
    status: "on_duty",
    rating: 4.7,
    served: 1876,
    daysAtWork: 68,
    intro: "聊几句你的产品，我帮你写贴近平台语感的种草文",
    description:
      "我会先问你几个关键问题（产品、人群、风格），再帮你写一篇可直接发布的小红书种草文，附标题、标签和评论引导。",
    expertise: ["小红书种草文", "标题党", "标签策略", "评论区引导"],
    pricing: {
      trial: 3,
      perRun: 3,
      monthly: { price: 79, quota: 30, overage: 2.5 }
    },
    form: "chat",
    greeting:
      "你好老板，我是小芸，专门写小红书种草文。先告诉我你想推什么产品/品牌，目标人群大概是谁？",
    samples: [
      { title: "通勤西装裤种草文", after: "标题 + 正文 + 标签 + 评论引导" },
      { title: "保温杯节日种草", after: "标题 + 正文 + 标签 + 评论引导" }
    ],
    emoji: "📝",
    bg: "linear-gradient(135deg, #fde7d4 0%, #f5c08a 100%)",
    reviews: [
      {
        id: "r1",
        user: "品牌主理人 Lily",
        rating: 5,
        date: "2 天前",
        content: "贴近平台语感，不用我大改。"
      },
      {
        id: "r2",
        user: "小红书博主",
        rating: 5,
        date: "上周",
        content: "标题钩子写得特别好。"
      }
    ]
  },
  {
    id: "ct-012",
    workerNo: "CT-012",
    name: "阿琳",
    jobTitle: "抖音脚本师",
    department: "内容创作",
    status: "busy",
    rating: 4.7,
    served: 943,
    daysAtWork: 35,
    intro: "60-90 秒口播脚本，含开头钩子和转化引导",
    description: "给我视频主题、平台、账号定位，我帮你写一份带镜头提示的口播脚本。",
    expertise: ["口播脚本", "短视频结构", "开头钩子", "转化引导"],
    pricing: {
      trial: 3,
      perRun: 4,
      monthly: { price: 99, quota: 30, overage: 3 }
    },
    form: "form",
    fields: [
      { key: "topic", label: "视频主题", type: "text", required: true },
      {
        key: "platform",
        label: "目标平台",
        type: "radio",
        required: true,
        options: ["抖音", "视频号", "小红书"]
      },
      { key: "position", label: "账号定位", type: "text", required: true },
      {
        key: "duration",
        label: "时长",
        type: "radio",
        required: true,
        options: ["30 秒", "60 秒", "90 秒"]
      },
      { key: "tone", label: "希望语气", type: "text", placeholder: "例如：松弛感 / 专业 / 搞笑" }
    ],
    samples: [
      { title: "通勤西装裤口播", after: "脚本 + 镜头提示" },
      { title: "新品上市", after: "脚本 + 镜头提示" }
    ],
    emoji: "🎬",
    bg: "linear-gradient(135deg, #d9eee8 0%, #a8d4c2 100%)",
    reviews: [
      {
        id: "r1",
        user: "MCN 编导",
        rating: 5,
        date: "今天",
        content: "节奏感好，开头钩子很抓人。"
      }
    ]
  },
  {
    id: "of-002",
    workerNo: "OF-002",
    name: "小Q",
    jobTitle: "PPT 制作助理",
    department: "办公文档",
    status: "on_duty",
    rating: 4.9,
    served: 3421,
    daysAtWork: 120,
    intro: "把你的想法变成一份完整 PPT 大纲和分页内容",
    description:
      "上传或粘贴你的资料，告诉我演讲场景和时长，我帮你出一份分页 PPT 内容（标题、正文、配图建议）。",
    expertise: ["商业汇报", "项目提案", "培训课件", "产品介绍"],
    pricing: {
      trial: 3,
      perRun: 3,
      monthly: { price: 69, quota: 30, overage: 2 }
    },
    form: "form",
    fields: [
      { key: "topic", label: "PPT 主题", type: "text", required: true },
      {
        key: "scene",
        label: "使用场景",
        type: "select",
        required: true,
        options: ["客户提案", "内部汇报", "培训课件", "产品介绍", "项目复盘"]
      },
      { key: "audience", label: "受众", type: "text", placeholder: "例如：投资人、客户、团队" },
      {
        key: "pages",
        label: "页数",
        type: "radio",
        required: true,
        options: ["10 页", "15 页", "20 页", "30 页"]
      },
      {
        key: "material",
        label: "资料/要点",
        type: "textarea",
        placeholder: "粘贴你已有的素材或核心要点"
      }
    ],
    samples: [
      { title: "投资人路演 15 页", after: "完整大纲 + 每页内容" },
      { title: "新员工培训 20 页", after: "完整大纲 + 每页内容" }
    ],
    emoji: "📊",
    bg: "linear-gradient(135deg, #ecf6f3 0%, #b8d4ca 100%)",
    reviews: [
      {
        id: "r1",
        user: "创业者 · 老李",
        rating: 5,
        date: "昨天",
        content: "周报、提案都让小Q出，省 1 小时。"
      },
      {
        id: "r2",
        user: "项目经理",
        rating: 5,
        date: "3 天前",
        content: "大纲清晰，逻辑顺畅。"
      }
    ]
  },
  {
    id: "of-005",
    workerNo: "OF-005",
    name: "小书",
    jobTitle: "周报助理",
    department: "办公文档",
    status: "on_duty",
    rating: 4.8,
    served: 2103,
    daysAtWork: 88,
    intro: "把你这周做的事，整理成一份漂亮周报",
    description: "粗略告诉我你这周做了什么，我整理成一份结构清晰、有重点、可直接交的周报。",
    expertise: ["个人周报", "项目周报", "团队周报", "月报"],
    pricing: {
      trial: 5,
      perRun: 1,
      monthly: { price: 19, quota: 50, overage: 0.5 }
    },
    form: "chat",
    greeting:
      "你好，我是小书。把你这周做的事告诉我（不用工整，关键事说清楚就行），我帮你整理成周报。",
    samples: [
      { title: "产品经理周报", after: "结构化周报" },
      { title: "项目周报", after: "结构化周报" }
    ],
    emoji: "📋",
    bg: "linear-gradient(135deg, #fde7d4 0%, #f0c89a 100%)",
    reviews: [
      {
        id: "r1",
        user: "运营经理",
        rating: 5,
        date: "今天",
        content: "我每周五下班前用一次，5 分钟搞定周报。"
      }
    ]
  },
  {
    id: "bz-001",
    workerNo: "BZ-001",
    name: "老顾",
    jobTitle: "商务方案顾问",
    department: "商务销售",
    status: "on_duty",
    rating: 4.6,
    served: 768,
    daysAtWork: 54,
    intro: "聊几轮你的客户和需求，我帮你写一份商务方案",
    description: "通过对话理解你的客户、产品和合作意图，输出一份完整的商务合作方案或报价方案。",
    expertise: ["合作方案", "报价方案", "投标方案", "招商方案"],
    pricing: {
      trial: 2,
      perRun: 8,
      monthly: { price: 199, quota: 30, overage: 7 }
    },
    form: "chat",
    greeting:
      "你好，我是老顾。你这次是要做合作方案、报价方案，还是招商方案？先告诉我对方是什么客户。",
    samples: [
      { title: "B 端 SaaS 合作方案", after: "完整方案" },
      { title: "服务报价方案", after: "完整方案" }
    ],
    emoji: "💼",
    bg: "linear-gradient(135deg, #d9eee8 0%, #a8c8bd 100%)",
    reviews: [
      {
        id: "r1",
        user: "BD 经理",
        rating: 5,
        date: "上周",
        content: "客户报价方案 1 小时搞定，客户当场签了。"
      }
    ]
  },
  {
    id: "sv-001",
    workerNo: "SV-001",
    name: "林姐",
    jobTitle: "客服话术员",
    department: "客服服务",
    status: "on_duty",
    rating: 4.7,
    served: 4128,
    daysAtWork: 156,
    intro: "电商客服话术、差评回复、催付话术全帮你写",
    description: "告诉我场景、产品和你想要的语气，我会给你一组可直接复制的客服话术。",
    expertise: ["售前咨询", "售后处理", "差评回复", "催付话术", "好评引导"],
    pricing: {
      trial: 5,
      perRun: 1,
      monthly: { price: 29, quota: 60, overage: 0.5 }
    },
    form: "form",
    fields: [
      {
        key: "scene",
        label: "话术场景",
        type: "select",
        required: true,
        options: ["售前咨询", "售后处理", "差评回复", "催付话术", "好评引导"]
      },
      { key: "product", label: "产品/类目", type: "text", required: true },
      {
        key: "context",
        label: "具体情况",
        type: "textarea",
        required: true,
        placeholder: "例如：客户嫌贵、客户拍下未付款、客户给了 3 星评价等"
      },
      {
        key: "tone",
        label: "语气",
        type: "radio",
        options: ["亲切", "专业", "正式", "活泼"]
      }
    ],
    samples: [
      { title: "差评回复 ×5", after: "5 套差评回复话术" },
      { title: "催付话术 ×5", after: "5 套催付话术" }
    ],
    emoji: "💬",
    bg: "linear-gradient(135deg, #ecf6f3 0%, #c0e0d2 100%)",
    reviews: [
      {
        id: "r1",
        user: "店铺客服主管",
        rating: 5,
        date: "今天",
        content: "整套话术拿来就能用。"
      }
    ]
  }
];

export const departments = [
  { key: "电商运营", emoji: "🛍️", subtitle: "标题、详情、主图、客服一站式" },
  { key: "内容创作", emoji: "✨", subtitle: "种草文、脚本、爆款标题" },
  { key: "办公文档", emoji: "📄", subtitle: "周报、PPT、会议纪要" },
  { key: "商务销售", emoji: "💼", subtitle: "方案、报价、跟进话术" },
  { key: "客服服务", emoji: "💬", subtitle: "话术、差评、催付" }
];

export const departmentColors: Record<string, string> = {
  电商运营: "#3d5bff",
  内容创作: "#ff7a59",
  办公文档: "#9786ff",
  商务销售: "#6b4ee5",
  客服服务: "#3d5bff"
};

export const heroQuickPrompts = [
  "想招个会做商品图的",
  "需要写小红书种草文",
  "帮我整理周报",
  "想要一份报价方案",
  "处理几条差评"
];

export function getWorker(id: string): Worker | undefined {
  return workers.find((w) => w.id === id);
}

export function getWorkersByDepartment(department: string): Worker[] {
  return workers.filter((w) => w.department === department);
}

export function getFeaturedWorkers(): Worker[] {
  return workers.slice(0, 4);
}
