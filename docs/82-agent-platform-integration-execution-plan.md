# Agent 平台接入与数字员工上架闭环执行计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将数字员工上架从“填写资料 + 人工审核”升级为“接入配置 + 测试派单 + 标准回调 + 审核上线 + 市场可售”的完整闭环。

**Architecture:** 平台新增统一 Agent 接入协议和接入配置模型。Owner 负责提交资料和接入配置，Admin 负责测试派单和准入审核，Marketplace/Checkout 只允许 `listed/passed` 且接入测试通过的服务进入交易链路。

**Tech Stack:** Next.js App Router, TypeScript, MySQL, Drizzle ORM, mysql2, existing fulfillment/order services.

---

## 1. 执行原则

- 不触碰 `/v3` 和 v0.1 页面。
- 不把 Coze、百炼、n8n、龙虾、Hermes 的平台细节暴露给雇主。
- 不允许未测试、未审核、未上线的数字员工进入市场或 checkout。
- 接入协议先统一，再做各平台模板。
- 第一阶段优先支持 HTTP 接口和 n8n Webhook 自动测试派单；Coze、百炼、Dify、FastGPT 先通过桥接服务接入；Agent Gateway 走专项联调。
- 状态枚举锁定：`verificationStatus` 使用 `pending`、`needs_changes`、`rejected`、`passed`；`listingStatus` 使用 `unlisted`、`listed`、`paused`、`suspended`；不使用 `approved` 写入状态字段。
- 敏感字段锁定：所有 token、API key、header secret、签名密钥只允许保存 secret ref，不允许明文保存到 `adapterConfig`。
- 本阶段不再用研发优先级描述接入能力。对外口径统一为：可自动测试派单、需桥接联调、需专项联调。

## 1.1 接入决策锁定

内部 provider 枚举：

- 新数据统一写入：`generic_http`、`webhook_n8n`、`coze_bot`、`coze_workflow`、`bailian_app`、`dify_app`、`fastgpt_app`、`local_agent_gateway`、`mcp_tool_agent`、`manual_handoff`。
- 兼容映射：`platform_http -> generic_http`、`n8n_webhook -> webhook_n8n`、`dify_workflow -> dify_app`、`custom_adapter -> generic_http`。

测试派单：

- 配置静态校验可以 mock。
- `testStatus=passed` 不能由纯 mock 产生。
- Admin approve 前必须满足 `adapterConfig.testStatus === "passed"`。
- 如果没有真实 HTTP 连通能力，必须由 Admin 人工标记测试通过并填写 reason，写入 audit log。

Callback 安全：

- 基础校验 `taskToken` 和 `workOrderId`。
- 增强校验增加 HMAC header：`x-awm-signature`、`x-awm-timestamp`。

## 2. 角色分配

### 2.1 PM Agent

职责：

- 维护 `docs/81-agent-platform-integration-prd.md`。
- 控制自动联调、桥接联调、专项联调范围。
- 判断新需求是平台协议能力、某平台模板，还是交易链路能力。
- 验收是否符合“数字员工平台是交易与治理层，不是 Agent Runtime”的定位。

验收输出：

- PRD 是否覆盖角色、状态、接入类型、派单协议、回调协议、审核状态机。
- 本批次是否能推进核心闭环。

### 2.2 Data / Migration Agent

职责：

- 设计 `adapterConfig` 结构。
- 补充必要迁移和 seed 数据。
- 确认真实库和本地迁移一致。

建议写入范围：

- `apps/web/src/db/schema.ts`
- `apps/web/drizzle/*.sql`
- `apps/web/drizzle/meta/_journal.json`
- `apps/web/src/db/seed-data.ts`
- 迁移测试文件

本阶段任务：

- [ ] 定义 `adapterConfig.provider` 枚举和历史 provider 兼容映射。
- [ ] 在 `adapterConfig` 中保存 `testStatus`、`lastTestAt`、`lastTestError`、`protocolVersion`。
- [ ] 在 `adapterConfig` 中保存 `testRunId`、`callbackMode`、`timeoutSeconds`、`retryLimit`、`inputMapping`、`outputMapping`、`basePriceCents`。
- [ ] 明确 secret 字段只保存 `secretRef`、`tokenSecretRef`、`headerSecretRef`。
- [ ] 增加 seed：一个 pending n8n worker、一个 adapter_failed worker、一个 listed/passed worker。

验收标准：

- `pnpm --dir apps/web exec tsx src/services/fulfillment/drizzle-schema-contract.test.ts` 通过。
- 真实库不再出现代码查询字段缺失。
- seed 能覆盖 pending、failed、listed 三类接入状态。

### 2.3 Backend / Adapter Agent

职责：

- 实现 Agent 接入配置校验。
- 实现测试派单。
- 实现统一 response 解析。
- 实现 callback 验签和状态更新。
- 确保 checkout 不接受不可售服务。

建议写入范围：

- `apps/web/src/services/fulfillment/agent-adapter-config-service.ts`
- `apps/web/src/services/fulfillment/agent-adapter-test-service.ts`
- `apps/web/src/services/fulfillment/admin-worker-review-service.ts`
- `apps/web/src/app/api/admin/agents/[digitalWorkerId]/actions/route.ts`
- `apps/web/src/app/api/agent-callbacks/route.ts`
- `apps/web/src/app/api/checkout/orders/route.ts`
- 对应 test 文件

本阶段任务：

- [ ] 新增 `validateAdapterConfig(provider, config)`。
- [ ] 支持 `generic_http` 必填：dispatchUrl、method、callbackMode、timeoutSeconds。
- [ ] 支持 `webhook_n8n` 必填：productionWebhookUrl、method、responseMode。
- [ ] 新增 `run_test_dispatch` 逻辑：构造标准 payload，执行配置校验，能真实连通时执行 HTTP 测试。
- [ ] `run_test_dispatch` 记录 `testStatus`、`testRunId`、`lastTestAt`、`lastTestError`、`lastTestSummary`。
- [ ] 纯 mock 不得写入 `testStatus=passed`；人工标记通过必须填写 reason 并写 audit log。
- [ ] approve 前要求 `adapterConfig.testStatus === "passed"`；如未通过，返回 409。
- [ ] checkout 创建订单时重新校验 task product 和 worker 状态。
- [ ] callback 基础校验 `taskToken`、`workOrderId` 和幂等。

验收标准：

- 未登录 401，非 admin 403。
- adapter 配置缺必填字段返回中文错误。
- 未通过测试派单不能 approve。
- pending/rejected/suspended worker 不能 checkout。
- callback 缺 `taskToken` 或 token 不匹配时拒绝。
- 重复 approve 不重复创建 `task_products`。
- task product 和 worker 绑定规则必须有测试覆盖；若 schema 暂无绑定字段，必须通过确定性 `taskProductId = product-${digitalWorkerId}` 反查并验证。

### 2.4 Frontend Agent

职责：

- Owner 上架表单支持接入类型。
- Admin 审核页支持测试派单和查看测试结果。
- Marketplace/Checkout 只展示可售服务。

建议写入范围：

- `apps/web/src/app/studio/agents/OwnerWorkerListingForm.tsx`
- `apps/web/src/app/studio/agents/page.tsx`
- `apps/web/src/app/admin/audits/page.tsx`
- `apps/web/src/app/admin/audits/AdminWorkerAdmissionActions.tsx`
- `apps/web/src/app/talent/page.tsx`
- `apps/web/src/app/checkout/page.tsx`
- `apps/web/src/app/checkout/CheckoutDispatchClient.tsx`
- `apps/web/src/modules/guild/guild.css`

本阶段任务：

- [ ] 上架表单将“内部 provider 类型”升级为接入方式选择。
- [ ] 表单拆成“基础服务信息”和“接入配置”两个区块。
- [ ] `generic_http` 显示 dispatch URL、method、callback mode。
- [ ] `webhook_n8n` 显示 production webhook URL、response mode。
- [ ] 接入类型选择后展示适用场景、必填字段和示例。
- [ ] secret 类字段显示“不回显/只保存引用”的说明。
- [ ] callback mode 和 response mode 使用中文解释，不只展示技术枚举。
- [ ] 表单提交时保存 provider-specific config。
- [ ] Admin 审核队列显示接入类型、测试状态、失败原因。
- [ ] Admin approve 按钮在测试未通过时禁用或显示后端错误。
- [ ] Admin 测试中显示 loading，失败后显示“测试派单未通过：{原因}”，并提供重试入口。

验收标准：

- 390/768/1440 下表单不横向溢出。
- Owner 能理解自己要填哪个平台字段。
- Admin 能看到“为什么不能上线”。
- 雇主端看不到 dispatch URL、token、provider 内部字段。
- Employer 端 `/talent`、`/checkout`、`/tasks/[orderId]` 和相关 API 不出现 `dispatchUrl`、`productionWebhookUrl`、`testWebhookUrl`、`secretRef`、`adapterConfig`、`taskToken`。

### 2.5 UI / QA Agent

职责：

- 做三角色验收。
- 做状态矩阵验收。
- 做响应式验收。
- 做风险文案验收。

验收页面：

- `/studio/agents`
- `/admin/audits`
- `/talent`
- `/checkout`
- `/tasks/[orderId]`
- `/studio/orders/[orderId]`
- `/forbidden`

验收矩阵：

- Owner：提交 generic_http、提交 webhook_n8n、查看 pending、查看 adapter_failed、查看 listed。
- Admin：测试派单、测试失败、测试通过、approve、reject、request changes。
- Employer：市场只看到可售服务、checkout 不接受不可售服务、下单后订单绑定正确 worker/owner。
- 未登录和跨角色：未登录跳登录；employer 访问 `/studio/*` 禁止；owner 访问 `/admin/*` 禁止；owner 不能查看其他 owner 的订单。

响应式：

- 390x844
- 768x1024
- 1024x768
- 1440x900

阻塞标准：

- 未审核服务出现在市场，阻塞。
- 未通过测试的服务能 approve，阻塞。
- checkout 能对 pending worker 下单，阻塞。
- 雇主端泄露 dispatch URL、token、secretRef，阻塞。
- 动态表单展开后长 URL、长 worker 名、长失败原因、长 taskScopes 造成横向滚动，阻塞。

### 2.6 Docs / Integration Agent

职责：

- 输出对外接入文档。
- 输出 n8n、Coze、百炼、Agent Gateway 示例。
- 输出错误码和回调协议。

建议写入范围：

- `docs/integrations/agent-api.md`
- `docs/integrations/n8n-webhook.md`
- `docs/integrations/coze.md`
- `docs/integrations/bailian.md`
- `docs/integrations/agent-gateway.md`

本阶段任务：

- [ ] 写《数字员工接入 API 文档》。
- [ ] 写 n8n webhook 接入示例。
- [ ] 写 generic HTTP 接入示例。
- [ ] 定义错误码：`INVALID_INPUT`、`UNAUTHORIZED`、`SIGNATURE_INVALID`、`TIMEOUT`、`RATE_LIMITED`、`INTERNAL_ERROR`。
- [ ] 补 callback JSON 示例、taskToken 校验、幂等 key、HMAC header 约定。
- [ ] 补 Owner 接入配置区和 Admin 审核详情页的“接入文档”入口要求。

验收标准：

- 第三方 Agent 开发者只看文档即可知道如何接收任务、返回 accepted/completed/failed、如何 callback。
- 文档包含安全约束和禁止行为。

## 3. 分阶段执行

### Phase 0：修复阻塞和数据一致性

已完成：

- [x] 修复真实库 `platform_users.password_hash` 缺失导致登录查询失败。
- [x] 补 `.env.local` 忽略规则，避免数据库密码入库。
- [x] 补 Drizzle migration journal 中 `0002_platform_user_password_hash`。

验收：

- [x] `getCurrentUserById("user-owner-invited-001")` 可返回 owner。
- [x] `/studio/agents` 不再出现 Failed query。

### Phase 1：接入协议 MVP

目标：

- 让 Owner 能按 `generic_http` 或 `webhook_n8n` 提交接入配置。
- 让 Admin 能测试接入。
- 未测试通过不能上线。

执行顺序：

1. Data Agent 定义 `adapterConfig` 标准字段。
2. Backend Agent 实现 adapter config 校验和测试派单状态。
3. Frontend Agent 改 Owner 表单和 Admin 审核页。
4. Docs Agent 输出 generic HTTP 和 n8n 文档。
5. UI/QA Agent 做三角色验收。

后端实现拆包：

1. Adapter Config Contract：统一 provider 枚举、schema、validation、seed。
2. Test Dispatch State：`run_test_dispatch` 更新 `testStatus`，写 audit，覆盖 passed/failed。
3. Review Gate：approve 必须 `testStatus=passed`，生成 task product 幂等。
4. Checkout/Callback Gate：checkout 只允许可售绑定服务；callback 校验 token、幂等、状态流转。

### Phase 2：审核上线到市场

目标：

- Admin approve 后生成 task product。
- 市场只展示可售服务。
- Checkout 校验 product/worker 状态。

执行顺序：

1. Backend Agent 完成 approve -> task product。
2. Backend Agent 加 checkout 状态校验。
3. Frontend Agent 改 `/talent` 读取真实商品。
4. Frontend Agent 改 checkout 支持真实 task product。
5. UI/QA Agent 验证 pending 不可见、listed 可下单。

### Phase 3：主流平台模板

目标：

- Coze、百炼、Dify、FastGPT 有配置模板。
- 龙虾 / Hermes / Local Agent Gateway 有权限和安全约束。

执行顺序：

1. PM Agent 确认首批模板优先级。
2. Docs Agent 写平台模板文档。
3. Backend Agent 增加 provider-specific validation。
4. Frontend Agent 增加动态字段。
5. UI/QA Agent 做配置可理解性验收。

## 4. 当前状态

已实现：

- Owner 提交数字员工上架申请。
- 接入类型动态配置。
- 测试派单真实状态。
- approve 前强制测试通过。
- Admin approve/reject/request changes API。
- Approve 后生成默认 `task_products`。
- `/admin/audits` 接真实数字员工审核队列。
- `/talent` 读取真实可售 task products。
- `/checkout` 对新生成 task product 做状态校验。
- `/checkout` 提交需求后按 `product-dw-*` 绑定真实已购数字员工、owner 和 adapter request，不再对动态商品走静态派单池。
- 对外接入 API 文档已形成产品内 `/docs/integrations` 页面和 Markdown 示例。
- 真实库登录查询修复。

未完成：

- Coze、百炼、Dify、FastGPT、龙虾、Hermes 真实平台账号、API 权限、鉴权字段、回调返回格式还未逐一联调。
- `/studio/agents` 和 `/admin/audits` 还需要在真实浏览器 768/1024/1440/2048 宽度完成登录态视觉验收。
- Callback 对外文档示例需要在第三方试接前与当前实现字段再次做一次一致性冻结。

## 5. 最小验收命令

```bash
pnpm --dir apps/web exec tsx src/services/fulfillment/owner-worker-listing-service.test.ts
pnpm --dir apps/web exec tsx src/services/fulfillment/admin-worker-review-service.test.ts
pnpm --dir apps/web exec tsx 'src/app/api/admin/agents/[digitalWorkerId]/actions/route.test.ts'
pnpm --dir apps/web exec tsx src/app/api/studio/agents/route.test.ts
pnpm --dir apps/web exec tsx src/services/fulfillment/drizzle-schema-contract.test.ts
pnpm --dir apps/web exec tsx src/app/api/agent-callbacks/route.test.ts
pnpm --dir apps/web exec tsx src/app/api/checkout/orders/route.test.ts
pnpm --dir apps/web build
```

如果当前执行环境的 `tsx` IPC 受限，可使用备用命令：

```bash
node --import ./apps/web/node_modules/tsx/dist/loader.mjs <test-file>
```

## 6. 手测剧本

Owner：

1. 登录 owner。
2. 打开 `/studio/agents`。
3. 选择接入类型并提交上架申请。
4. 确认状态为待审核或接入待测。

Admin：

1. 登录 operator。
2. 打开 `/admin/audits`。
3. 找到该数字员工。
4. 执行测试派单。
5. 测试通过后 approve。

Employer：

1. 登录 employer。
2. 打开 `/talent`。
3. 确认只看到已通过并上线的服务。
4. 进入 checkout。
5. 创建订单并提交需求。
6. 确认订单绑定正确 `taskProductId`、`digitalWorkerId`、`ownerId`。
