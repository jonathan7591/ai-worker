import { mvpTaskCategories, orderStatusMeta, userOrderStatusHints } from "@ai-worker-market/shared";

export const miniappHomeModel = {
  categories: mvpTaskCategories,
  sampleOrderStatus: {
    status: "paid",
    label: orderStatusMeta.paid.label,
    hint: userOrderStatusHints.paid
  },
  workers: [
    {
      name: "AI 电商运营助理",
      taskName: "商品详情页文案生成",
      price: "¥39/次",
      deliveryTime: "预计 30 分钟交付"
    },
    {
      name: "AI 内容编导助理",
      taskName: "短视频口播脚本",
      price: "¥29/次",
      deliveryTime: "预计 20 分钟交付"
    }
  ]
} as const;
