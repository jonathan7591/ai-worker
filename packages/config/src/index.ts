export const runtimeEnvironments = ["local", "test", "staging", "production"] as const;

export type RuntimeEnvironment = (typeof runtimeEnvironments)[number];

export const featureFlags = {
  enableWechatPay: true,
  enableAlipay: false,
  enableWallet: false,
  enableLightweightAttachment: true,
  enableManualSettlement: true,
  enableAutoPayout: false
} as const;

export const appRoutes = {
  webHome: "/",
  webMarketplace: "/marketplace",
  authorConsole: "/author",
  adminConsole: "/admin",
  miniappHome: "/pages/home/index",
  miniappOrders: "/pages/orders/index"
} as const;
