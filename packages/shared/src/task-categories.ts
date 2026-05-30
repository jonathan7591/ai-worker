export const mvpTaskCategories = [
  {
    key: "ecommerce",
    name: "电商运营",
    priority: "P0",
    exampleTasks: ["商品标题优化", "商品详情页文案", "主图卖点文案"]
  },
  {
    key: "content",
    name: "短视频内容",
    priority: "P0",
    exampleTasks: ["小红书文案", "短视频脚本", "爆款标题"]
  },
  {
    key: "business",
    name: "商务方案",
    priority: "P0",
    exampleTasks: ["项目报价方案", "商务合作方案", "需求拆解"]
  }
] as const;

export type MvpTaskCategoryKey = (typeof mvpTaskCategories)[number]["key"];
