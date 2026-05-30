export type PlatformTarget = "weapp" | "h5";

export interface PlatformAdapter {
  target: PlatformTarget;
  login(): Promise<void>;
  pay(orderNo: string): Promise<void>;
  upload(scene: "requirement" | "reference" | "delivery" | "sample"): Promise<void>;
}

export const platformAdapter: PlatformAdapter = {
  target: process.env.TARO_ENV === "h5" ? "h5" : "weapp",
  async login() {},
  async pay() {},
  async upload() {}
};
