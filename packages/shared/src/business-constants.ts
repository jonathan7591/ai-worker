export const money = {
  currency: "CNY",
  minorUnit: "cent",
  displayLocale: "zh-CN"
} as const;

export const settlementRules = {
  defaultPlatformCommissionRate: 0.2,
  defaultAfterSaleDays: 7,
  manualPayoutOnly: true
} as const;

export const attachmentRules = {
  lightweightAttachmentEnabled: true,
  allowedScenes: ["requirement", "reference", "delivery", "sample"]
} as const;
