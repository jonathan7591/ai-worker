# V0.2 Web

PC 用户端、作者端和后台管理端工程目录。

默认技术方向：

- Next.js
- TypeScript
- Ant Design
- ProComponents

首批开发范围：

- PC 用户端首页
- 数字员工详情
- 任务详情
- 下单确认
- 订单详情
- 作者入驻入口
- 后台订单与退款处理

V0.2 原则：

- PC 用户端和后台共用业务状态
- 后台管理不自研基础表格、筛选、分页、表单和弹窗
- 复杂交易状态以 `packages/shared` 为准
