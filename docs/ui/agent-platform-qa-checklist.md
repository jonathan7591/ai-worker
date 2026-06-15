# Agent 上架 / 测试 / 市场 / Checkout 三角色验收清单

## 1. 验收目标

验证数字员工从 Owner 上架、Admin 测试与审核、Employer 市场浏览和 checkout 下单，到 Owner 查看订单的最小商业闭环。

重点页面：

- `/studio/agents`
- `/admin/audits`
- `/talent`
- `/checkout`
- `/tasks/[orderId]`
- `/forbidden`

不覆盖 `/v3/**` 和 v0.1 页面。

## 2. 阻塞标准

出现任一情况即阻塞发布：

- 未审核、未测试通过或未上架的数字员工出现在 Employer 市场。
- `pending`、`rejected`、`adapter_failed`、`suspended` worker 可以 checkout。
- Admin 在测试派单未通过时仍可 approve 上线。
- Employer 页面或 API 响应泄露接入内部字段、密钥字段或 dispatch URL。
- Owner 能看到或操作其他 Owner 的 worker / order。
- Employer 能访问 `/studio/*` 或 `/admin/*` 的业务内容。
- Admin approve 后没有生成或绑定可售 task product。
- Employer 下单后订单没有绑定正确 `taskProductId`、`digitalWorkerId`、`ownerId`。
- 390px 视口下核心表单、审核按钮、checkout CTA 出现横向溢出或按钮裁切。

## 3. Owner 验收清单

### `/studio/agents`

- [ ] 未登录访问会跳转登录或返回明确未授权状态。
- [ ] 非 Owner 访问会进入 `/forbidden` 或显示无权限。
- [ ] Owner 能看到自己的数字员工列表。
- [ ] 空态文案说明“可提交上架申请，审核后可接单”。
- [ ] 上架表单展示基础信息：服务名称、服务分类、任务范围、交付格式、验收样例说明、工作时间、并发数、每日上限。
- [ ] 上架表单展示接入配置：接入类型、类型说明、该类型必填字段。
- [ ] `generic_http` 显示 dispatch URL、method、callback mode、timeout 等 MVP 必填信息。
- [ ] `webhook_n8n` 显示 production webhook URL、response mode 等 MVP 必填信息。
- [ ] 切换接入类型后，字段分组清晰，不遗留上一类型的误导字段。
- [ ] dispatch URL / webhook URL 有格式校验和中文错误提示。
- [ ] secret / token 类字段不明文回显，文案说明平台保存方式。
- [ ] taskScopes 支持可测输入方式，提交后列表能显示真实任务范围。
- [ ] 提交中按钮禁用并显示 loading。
- [ ] 提交成功显示“已提交审核”。
- [ ] 本地无 `DATABASE_URL` 的 simulated 模式显示“本地预览模式已保存到测试数据/预览存储”。
- [ ] 提交成功后刷新列表可见新 worker。
- [ ] 新 worker 状态显示为待审核 / 未上架 / 接入待测之一，不误导为可接单。
- [ ] worker 列表展示测试派单状态；pending 明确“暂不可接单”，failed 明确失败且不可接单，listed/passed 才显示可接单。
- [ ] worker 列表在 read model 有字段时展示 `lastTestAt`、`lastTestError`、`lastTestSummary`、`testRunId` 或外部 runId；缺字段时不显示空占位。
- [ ] worker 列表和上架表单提供“查看接入文档”入口，指向 `docs/integrations` 中对应接入能力。
- [ ] pending / unlisted worker 不显示可点击的暂停或恢复接单按钮。
- [ ] pending / unlisted worker 的“今日可接”或容量文案不误导为当前可接单。
- [ ] listed / passed worker 仍可暂停接单。
- [ ] paused / passed worker 仍可恢复接单。
- [ ] listed / passed worker 仍可调整容量。
- [ ] 容量调整失败时显示中文原因，不吞掉错误。
- [ ] 页面顶部统计不把 pending / failed worker 误算为可售或可接单。

### `/studio/orders/[orderId]` 关联检查

- [ ] Employer 下单后，Owner 能在订单详情看到订单。
- [ ] Owner 只能访问自己 worker 产生的订单。
- [ ] 订单详情显示正确 worker 名称、服务名称、订单状态和需求材料。
- [ ] 接入失败、派单失败、等待回调等状态有可理解文案。

## 4. Admin 验收清单

### `/admin/audits`

- [ ] 未登录访问会跳转登录或返回明确未授权状态。
- [ ] 非 Admin 访问会进入 `/forbidden` 或显示无权限。
- [ ] Admin 能看到 Owner 新提交的 worker 审核项。
- [ ] 审核项显示 Owner、服务名称、服务分类、任务范围、接入类型、测试状态、上线状态。
- [ ] 审核项不展示 secret 原文。
- [ ] 审核项可查看接入配置摘要，但敏感字段脱敏。
- [ ] 测试派单按钮有 loading 状态，执行中不可重复点击。
- [ ] 测试派单成功后显示通过状态、测试时间、外部运行 ID 或测试记录摘要。
- [ ] 测试派单失败后显示失败原因。
- [ ] 失败原因区分 Owner 可见原因和 Admin 技术日志摘要。
- [ ] 失败原因不包含 token、secret、header auth、完整 dispatch URL query secret。
- [ ] 未测试时 approve 按钮禁用，或点击返回明确 409。
- [ ] 测试失败时 approve 按钮禁用，或点击返回明确 409。
- [ ] 测试通过后 approve 可用。
- [ ] approve 成功后 worker 变为可上线状态，并生成或绑定 task product。
- [ ] reject 后 worker 不进入市场。
- [ ] request changes 后 Owner 能看到需要补充的状态或原因。
- [ ] adapter_failed worker 可以重新测试。
- [ ] suspended / rejected worker 不可误 approve，除非有明确复审入口。
- [ ] 审核队列统计与列表状态一致。

### Admin 订单关联检查

- [ ] Employer 对 approved worker 下单后，Admin 能在订单详情看到正确 `taskProductId`、`digitalWorkerId`、`ownerId`。
- [ ] Admin 能区分 checkout 创建、派单中、派单失败、等待回调、质检中等状态。

## 5. Employer 验收清单

### `/talent`

- [ ] 未登录或 Employer 登录均可按产品策略访问市场。
- [ ] pending worker 不展示。
- [ ] unlisted worker 不展示。
- [ ] adapter_failed worker 不展示。
- [ ] rejected / suspended worker 不展示。
- [ ] 只有 `listed / passed / test passed` 的服务展示。
- [ ] 展示内容面向购买决策：服务名称、分类、任务范围、交付格式、预计完成时间、价格、保障或验收说明。
- [ ] 不展示接入类型、dispatch URL、webhook URL、token ref、header auth、provider config。
- [ ] 长服务名、长任务范围、长价格说明可换行，不破版。

### `/checkout`

- [ ] 从可售服务进入 checkout 时，能展示正确商品和 worker 信息。
- [ ] checkout 创建订单前重新校验 task product 和 worker 状态。
- [ ] pending / failed / unlisted / suspended 服务不能创建订单。
- [ ] 不可售服务返回明确中文错误，并引导返回市场或刷新页面。
- [ ] 订单创建成功后绑定正确 `taskProductId`、`digitalWorkerId`、`ownerId`。
- [ ] checkout 页面不展示接入类型和内部调用字段。
- [ ] 支付 / 托管 / 验收文案清晰。
- [ ] 长需求文本、附件名、订单号不横向溢出。

### `/tasks/[orderId]`

- [ ] Employer 能看到自己的订单详情。
- [ ] Employer 不能看到他人订单。
- [ ] 页面显示服务名称、需求、材料、交付状态、验收动作。
- [ ] 页面不展示 dispatch URL、webhook URL、external raw logs、token、secret ref。
- [ ] 派单失败或等待回调时，Employer 看到的是平台化状态文案，不是第三方内部错误。
- [ ] 退款、修改、验收入口在不同订单状态下展示正确。

## 6. 权限矩阵

| 页面 / 动作 | 未登录 | Employer | Owner | Admin |
| --- | --- | --- | --- | --- |
| `/studio/agents` 查看 | 登录态要求 | 禁止 | 允许自己的数据 | 禁止或按产品策略只读禁止 |
| `/studio/agents` 提交上架 | 禁止 | 禁止 | 允许 | 禁止 |
| Owner 调整容量 | 禁止 | 禁止 | 仅自己的 worker | 禁止 |
| Owner 暂停 / 恢复 | 禁止 | 禁止 | 仅自己的 listed/passed 或 paused/passed worker | 禁止 |
| `/admin/audits` 查看 | 登录态要求 | 禁止 | 禁止 | 允许 |
| Admin 测试派单 | 禁止 | 禁止 | 禁止 | 允许 |
| Admin approve / reject | 禁止 | 禁止 | 禁止 | 允许 |
| `/talent` 浏览 | 按产品策略 | 允许 | 允许只读 | 允许只读 |
| `/checkout` 创建订单 | 登录态要求 | 允许 | 禁止或按产品策略禁止 | 禁止 |
| `/tasks/[orderId]` 查看 | 登录态要求 | 仅自己的订单 | 禁止，Owner 走 studio order | Admin 走 admin order |
| `/forbidden` | 可见 | 可见 | 可见 | 可见 |

权限验收：

- [ ] 所有禁止访问都不返回业务数据。
- [ ] 禁止访问时不泄露 worker、order、adapterConfig 详情。
- [ ] `/forbidden` 文案说明当前账号权限不足，并提供返回入口。
- [ ] 跨 Owner 访问订单或 worker 返回 403 或 404，不返回真实数据。

## 7. 敏感字段泄露检查

以下字段不得出现在 Employer 端页面 HTML、hydration data、API JSON、错误提示或浏览器 network response 中：

- `adapterConfig`
- `dispatchUrl`
- `productionWebhookUrl`
- `testWebhookUrl`
- `gatewayUrl`
- `callbackUrl`，除非是公开文档示例，不是订单真实 token URL
- `taskToken`
- `token`
- `secret`
- `secretRef`
- `tokenSecretRef`
- `apiKey`
- `headerAuth`
- `headerSecret`
- `Authorization`
- `externalRunId`，除非产品明确允许展示为平台化追踪号
- 第三方平台完整错误原文
- 本地文件路径、workspace 路径、桌面账号、浏览器 profile 信息

检查页面：

- [ ] `/talent`
- [ ] `/checkout`
- [ ] `/tasks/[orderId]`
- [ ] checkout 创建订单 API 响应。
- [ ] 订单详情 API 响应。
- [ ] 错误 toast / inline error / server error boundary。

允许展示给 Employer 的字段：

- 服务名称
- 服务分类
- 任务范围
- 交付格式
- 预计完成时间
- 价格
- 验收说明
- 平台化订单状态
- 平台化失败或延迟说明

Admin 可见但需脱敏：

- 接入类型
- dispatch/webhook 域名和路径摘要
- 测试状态
- 测试时间
- 失败原因摘要
- 外部运行 ID 摘要

Owner 可见：

- 自己提交的接入配置摘要。
- secret 类字段仅显示“已保存”或后四位，不显示原文。
- 测试失败原因需要可行动，但不泄露平台内部密钥。

## 8. 响应式检查矩阵

统一视口：

- 390 x 844
- 768 x 1024
- 1024 x 768
- 1440 x 900
- 2048 x 1152

### `/studio/agents`

- [ ] 390：表单单列，所有 input/select/textarea 不横向溢出。
- [ ] 390：提交按钮全宽或不裁切，loading 图标和文字不挤压。
- [ ] 390：worker 列表堆叠，状态、容量、操作按钮不重叠。
- [ ] 390：测试日志、失败原因、runId 和接入文档入口可换行，不产生横向滚动。
- [ ] 768：表单分组清楚，规则卡片不挤压主表单。
- [ ] 768：worker 测试日志与操作区上下排列，文案完整可读。
- [ ] 1024：列表和表单仍可读，侧栏或导航不压缩内容。
- [ ] 1440：表单与规则区布局稳定，主操作醒目。
- [ ] 1440：worker 列表中基础信息、容量、测试日志、操作入口同屏可扫描。
- [ ] 2048：内容不无意义拉伸，行宽和表单宽度保持可读。

### `/admin/audits`

- [ ] 390：审核队列单列，测试/approve/reject 按钮可点击且不裁切。
- [ ] 390：失败原因长文本可换行。
- [ ] 768：队列和详情区层级清晰。
- [ ] 1024：测试状态、失败原因、操作按钮能同时被扫描。
- [ ] 1440：表格或队列密度合理，无过宽空洞。
- [ ] 2048：详情区不无限拉宽，日志摘要可读。

### `/talent`

- [ ] 390：服务卡片单列，价格和 CTA 不裁切。
- [ ] 390：长任务范围换行。
- [ ] 768：筛选和列表不重叠。
- [ ] 1024：列表密度合理。
- [ ] 1440：市场可售服务扫描效率高。
- [ ] 2048：卡片不拉伸到难读。

### `/checkout`

- [ ] 390：商品摘要、需求表单、支付/提交 CTA 不横向溢出。
- [ ] 390：不可售错误文案完整显示。
- [ ] 768：交易摘要和表单折叠合理。
- [ ] 1024：主要 CTA 清晰，不被侧栏挤压。
- [ ] 1440：交易信任信息和表单层级清楚。
- [ ] 2048：checkout 宽度保持聚焦，不铺满大屏。

### `/tasks/[orderId]`

- [ ] 390：订单号、需求、附件名、交付结果可换行。
- [ ] 390：验收、修改、退款按钮不裁切。
- [ ] 768：状态轨迹和交付内容层级清楚。
- [ ] 1024：详情与侧栏不重叠。
- [ ] 1440：订单状态、交付、操作路径一屏内可扫描。
- [ ] 2048：详情内容保持合理阅读宽度。

### `/forbidden`

- [ ] 390：错误说明和返回按钮不裁切。
- [ ] 768：文案清楚，返回路径明显。
- [ ] 1024/1440/2048：页面居中或按产品布局，不出现空白异常。

## 9. 状态矩阵

| Worker 状态组合 | Owner 可见 | Admin 可操作 | Employer 市场 | Checkout |
| --- | --- | --- | --- | --- |
| `verification=pending`, `listing=unlisted`, `test=not_started` | 可见待审核 / 待测试 | 可测试，不可 approve | 不可见 | 禁止 |
| `verification=pending`, `listing=unlisted`, `test=failed` | 可见失败原因 | 可重测，不可 approve | 不可见 | 禁止 |
| `verification=pending`, `listing=unlisted`, `test=passed` | 可见等待最终审核 | 可 approve / reject | 不可见 | 禁止 |
| `verification=passed`, `listing=listed`, `test=passed` | 可见可售，可暂停/调容量 | 可管理 | 可见 | 允许 |
| `verification=passed`, `listing=paused`, `test=passed` | 可恢复，可调容量 | 可管理 | 不可见或显示暂停不可下单 | 禁止 |
| `verification=rejected`, `listing=unlisted` | 可见拒绝原因 | 可复审或不可操作 | 不可见 | 禁止 |
| `verification=needs_changes`, `listing=unlisted` | 可见补充要求 | 可等待重提 | 不可见 | 禁止 |
| `verification=passed`, `listing=suspended` | 可见下架原因 | 可管理 | 不可见 | 禁止 |

## 10. 最小命令验收建议

```bash
pnpm --dir apps/web build
pnpm --dir apps/web exec tsx src/services/fulfillment/owner-worker-listing-service.test.ts
pnpm --dir apps/web exec tsx src/services/fulfillment/admin-worker-review-service.test.ts
pnpm --dir apps/web exec tsx 'src/app/api/studio/agents/route.test.ts'
pnpm --dir apps/web exec tsx 'src/app/api/admin/agents/[digitalWorkerId]/actions/route.test.ts'
pnpm --dir apps/web exec tsx src/services/fulfillment/owner-workbench-read-model.test.ts
```

如 sandbox 阻止 `tsx` 创建 IPC pipe，需在可运行本地 IPC 的环境中重跑。

## 11. 手测主链路

1. Owner 登录，进入 `/studio/agents`。
2. 提交 `generic_http` worker，确认 pending/unlisted 列表可见。
3. Owner 提交 `webhook_n8n` worker，确认动态字段和错误提示正确。
4. Admin 登录，进入 `/admin/audits`。
5. 对 pending worker 执行测试派单失败，确认 approve 不可用。
6. 修正配置后重新测试，确认 test passed。
7. Admin approve，确认生成 task product。
8. Employer 登录，进入 `/talent`，确认只看到 approved/listed/test passed 服务。
9. Employer 进入 `/checkout` 创建订单，确认绑定正确 worker/owner/product。
10. Employer 进入 `/tasks/[orderId]`，确认订单详情无内部接入字段泄露。
11. Owner 进入对应 studio 订单详情，确认能看到新订单。
12. 用 Employer 访问 `/studio/agents`，用 Owner 访问 `/admin/audits`，确认进入 `/forbidden` 或明确无权限。

## 12. 风险清单

- 市场页仍读取 seed 或静态商品，导致 approve 后服务不可见。
- checkout 只校验 task product，不二次校验 worker 状态。
- Admin approve 只改 worker，不生成 task product 或绑定缺字段。
- Owner read model 混合 seed / DB / 本地预览时去重和排序不稳定。
- failed / pending worker 的容量文案误导为“今日可接”。
- paused worker 被误判为不可恢复，破坏已有 owner 操作。
- 错误提示直接透传第三方响应，泄露内部 URL 或 token。
- 响应式只测表单初始状态，未测动态字段、失败原因长文本和审核按钮组。
- `/forbidden` 只做展示，不验证业务 API 是否同时拒绝。
