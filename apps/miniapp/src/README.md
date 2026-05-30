# Miniapp Source Boundary

建议目录：

- `pages/`：Taro 页面
- `adapters/`：登录、支付、上传、路由、存储等平台适配
- `services/`：接口访问层
- `store/`：页面状态和缓存

小程序端不能复制业务状态枚举，必须引用 `packages/shared`。

写入边界：

- 页面 Agent 可以修改 `pages/`、`adapters/`、`services/`、`store/`
- 页面 Agent 不得自行修改订单、支付、退款、结算状态枚举
- 页面层不直接调用微信支付、上传、登录等平台能力，必须通过 `adapters/`
- 小程序只能复用 `packages/ui` 的 tokens 和纯常量，不复用 Web/AntD/Next 组件
