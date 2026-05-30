# Web Source Boundary

建议目录：

- `app/`：Next.js 路由入口
- `user/`：PC 用户端页面模块
- `author/`：作者端页面模块
- `admin/`：后台管理页面模块
- `modules/`：业务模块组合
- `services/`：接口访问和适配层

后台管理使用 Ant Design + ProComponents。交易状态、金额规则、退款和结算口径以 `packages/shared` 为准。
