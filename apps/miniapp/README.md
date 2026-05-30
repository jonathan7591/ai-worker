# V0.2 Miniapp

小程序和移动 H5 工程目录。

默认技术方向：

- Taro
- React
- TypeScript

首批开发范围：

- 小程序首页
- 数字员工列表
- 任务详情
- 下单确认
- 支付入口
- 订单详情
- 结果查看
- 修改/退款申请入口

V0.2 原则：

- 优先微信小程序交易闭环
- 移动 H5 作为 P1 适配
- App 后置到 V0.3
- 状态、任务类目和交易文案以 `packages/shared` 为准

## 当前工程状态

已具备最小构建骨架：

- 微信小程序：`pnpm --filter @ai-worker-market/miniapp build:weapp`
- H5：`pnpm --filter @ai-worker-market/miniapp build:h5`

页面开发必须通过 `adapters/` 调用登录、支付、上传、路由和存储能力。
