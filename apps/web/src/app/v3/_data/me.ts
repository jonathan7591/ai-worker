import type { MeHired, MeRecord, MeSubscription } from "./types";

export const walletBalance = 87.5;

export const hiredWorkers: MeHired[] = [
  { workerId: "ec-001", hiredCount: 12, lastUsedAt: "今天 10:15" },
  { workerId: "ct-007", hiredCount: 3, lastUsedAt: "昨天 18:42" },
  { workerId: "ec-003", hiredCount: 8, lastUsedAt: "昨天 14:20" }
];

export const subscriptions: MeSubscription[] = [
  {
    workerId: "ec-001",
    workerName: "张设计",
    workerEmoji: "🎨",
    workerBg: "linear-gradient(135deg, #d9eee8 0%, #b8e0d2 100%)",
    monthlyPrice: 49,
    remainingQuota: 27,
    totalQuota: 30,
    nextRenew: "6 月 24 日"
  }
];

export const records: MeRecord[] = [
  {
    id: "u1",
    workerId: "ec-001",
    workerName: "张设计",
    workerEmoji: "🎨",
    workerBg: "linear-gradient(135deg, #d9eee8 0%, #b8e0d2 100%)",
    workTitle: "完成 商品图×3（服装·海报感）",
    ranAt: "今天 10:15",
    charged: 0,
    fromTrial: true
  },
  {
    id: "u2",
    workerId: "ct-007",
    workerName: "小芸",
    workerEmoji: "📝",
    workerBg: "linear-gradient(135deg, #fde7d4 0%, #f5c08a 100%)",
    workTitle: "完成 小红书种草文 ×1",
    ranAt: "昨天 18:42",
    charged: 3
  },
  {
    id: "u3",
    workerId: "ec-003",
    workerName: "阿强",
    workerEmoji: "✏️",
    workerBg: "linear-gradient(135deg, #ecf6f3 0%, #c8e8db 100%)",
    workTitle: "完成 标题优化 ×5（淘宝·女装）",
    ranAt: "昨天 14:20",
    charged: 1
  },
  {
    id: "u4",
    workerId: "ec-001",
    workerName: "张设计",
    workerEmoji: "🎨",
    workerBg: "linear-gradient(135deg, #d9eee8 0%, #b8e0d2 100%)",
    workTitle: "完成 商品图×3（数码·高端）",
    ranAt: "前天 16:08",
    charged: 0,
    fromTrial: true
  },
  {
    id: "u5",
    workerId: "of-002",
    workerName: "小Q",
    workerEmoji: "📊",
    workerBg: "linear-gradient(135deg, #ecf6f3 0%, #b8d4ca 100%)",
    workTitle: "完成 PPT 大纲（投资人路演 15 页）",
    ranAt: "5 月 22 日",
    charged: 3
  }
];
