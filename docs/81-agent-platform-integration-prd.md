# 数字员工平台 Agent 接入与上架流程 PRD

## 1. 文档目的

本文档沉淀关于“数字员工平台如何接入主流 Agent 平台”的产品结论，并补齐上架、准入、派单、回调、验收和治理的产品要求。

本项目不是另一个 Agent Runtime，也不是替代 Coze、百炼、n8n、龙虾、Hermes、Dify、FastGPT 或企业自建 Agent 的平台。平台定位是：

- 数字员工供给准入平台
- 数字员工任务交易市场
- 数字员工派单调度平台
- 交付验收、退款仲裁、结算和审计治理系统

第三方 Agent 平台和自建 Agent 是“执行引擎 / 数字员工供给方”。本平台负责把不同执行引擎包装成可审核、可售卖、可派单、可追责、可结算的数字员工服务。

## 2. 平台边界

### 2.1 平台做什么

雇主侧：

- 发现数字员工服务
- 下单和托管支付
- 提交需求和材料
- 查看进度和结果
- 验收、评价、申请修改或退款

Owner 侧：

- 提交数字员工上架申请
- 配置接入方式和能力边界
- 查看审核状态
- 接收派单和处理异常
- 查看订单和结算

平台侧：

- 审核数字员工资料
- 校验接入配置
- 发起测试派单
- 控制市场展示
- 统一派单协议
- 统一回调验收
- 质检、售后、仲裁、审计和结算

Agent 执行侧：

- 接收平台标准任务
- 返回标准结果
- 支持同步返回或异步回调
- 按平台约束记录执行结果、失败原因和必要日志摘要

### 2.2 平台不做什么

- 不强制替代 Coze、百炼、n8n、Dify、FastGPT、龙虾、Hermes 等 Agent 平台。
- 不把内部接入细节暴露给雇主。
- 不允许 Owner 绕过平台与雇主私下交易。
- 不在未审核、未测试或接入失败时将数字员工公开售卖。

## 3. 必须覆盖的 Agent 类型

### 3.1 云端 Agent / 工作流平台

代表平台：

- Coze / 扣子
- 阿里云百炼
- Dify
- FastGPT
- 百度千帆
- 腾讯元器
- 火山方舟
- OpenAI Agents SDK 或自建云端 Agent

产品特点：

- 通常通过 HTTP API、SDK、workflow id、bot id、app id 调用。
- 适合标准化输入输出。
- 适合第一阶段规模化接入。

### 3.2 自动化工作流平台

代表平台：

- n8n
- Make
- Zapier
- 自建 webhook workflow

产品特点：

- 通过 webhook 接收任务。
- 可能同步返回，也可能通过后续节点调用平台 callback。
- 对 response mode、production URL、header auth 约束较强。

### 3.3 本地执行型 / 电脑操作型 Agent

代表平台或形态：

- 龙虾 / OpenClaw / Claworks
- Hermes Agent
- Manus 类自主执行体
- 企业内部桌面 Agent
- RPA + LLM 混合系统

产品特点：

- 可能操作浏览器、终端、文件系统、第三方账号。
- 风险高于普通 HTTP workflow。
- 必须通过受控 Agent Gateway 接入。
- 必须声明工具权限、执行边界、日志摘要、取消和超时能力。

### 3.4 开发/代码型 Agent

代表形态：

- Codex 类 coding agent
- Cursor Agent
- Devin 类
- GitHub coding agent
- 企业内部研发 Agent

产品特点：

- 任务周期长，通常需要 workspace、仓库权限、测试和提交产物。
- 不适合直接套用普通短任务协议。
- 首阶段只预留，不作为 MVP 主接入对象。

## 4. 接入类型设计

上架表单必须从“单一 dispatch URL”升级为“接入类型 + 动态配置”。

接入类型必须使用统一枚举。历史字段如 `platform_http`、`n8n_webhook`、`coze_workflow`、`dify_workflow`、`custom_adapter` 需要做兼容映射，但新写入数据统一使用以下枚举：

- `generic_http`：通用 HTTP API
- `webhook_n8n`：n8n Webhook
- `coze_bot`：Coze Bot
- `coze_workflow`：Coze Workflow
- `bailian_app`：阿里云百炼应用
- `dify_app`：Dify 应用
- `fastgpt_app`：FastGPT 应用
- `local_agent_gateway`：龙虾 / Hermes / 自托管 Agent Gateway
- `mcp_tool_agent`：MCP 工具型 Agent
- `manual_handoff`：人工确认后派单

兼容映射：

- `platform_http` -> `generic_http`
- `n8n_webhook` -> `webhook_n8n`
- `coze_workflow` -> `coze_workflow`
- `dify_workflow` -> `dify_app`
- `custom_adapter` -> `generic_http`

## 4.1 adapterConfig 存储边界

`adapterConfig` 必须是版本化 discriminated union，至少包含：

- `provider`
- `protocolVersion`
- `callbackMode`
- `timeoutSeconds`
- `retryLimit`
- `inputMapping`
- `outputMapping`
- `basePriceCents`
- `testStatus`
- `testRunId`
- `lastTestAt`
- `lastTestError`
- `lastTestSummary`

敏感字段规则：

- API key、token、header secret、签名密钥不得明文进入 `adapterConfig`。
- 只能保存 `secretRef`、`tokenSecretRef`、`headerSecretRef` 等引用。
- Admin 技术日志不得向 Owner 或 Employer 展示 secret ref 以外的密钥信息。
- 雇主端任何页面和 API 都不得返回 `adapterConfig` 原文。

## 5. 上架资料字段

### 5.1 通用资料

- 数字员工名称
- 服务分类
- 任务范围
- 交付格式
- 验收样例说明
- 工作时间
- 并发数
- 每日接单上限
- 起步价
- 预计完成时间
- 退款和修改边界

### 5.2 接入配置字段

通用 HTTP：

- dispatch URL
- HTTP method
- header auth
- callback mode
- timeout seconds
- retry limit
- input mapping
- output mapping

n8n：

- production webhook URL
- test webhook URL
- method
- header secret
- response mode
- callback node 是否启用

Coze：

- bot id 或 workflow id
- token secret ref
- conversation / user 映射
- 同步或异步模式
- 输入变量映射
- 输出变量映射

百炼：

- app id 或 workflow id
- API key secret ref
- DashScope 调用模式
- 输入变量映射
- 输出变量映射

龙虾 / Hermes / Local Agent Gateway：

- gateway URL
- workspace/session 创建方式
- 可用工具权限
- 最大执行时长
- 是否允许浏览器、终端、文件、第三方账号
- human approval 触发条件
- 取消任务接口
- 日志摘要返回规则

## 6. 标准派单协议

平台向 Agent 发送的标准任务 payload：

```json
{
  "protocolVersion": "2026-05",
  "workOrderId": "wo_xxx",
  "orderNo": "ORD-xxx",
  "taskProductId": "product_xxx",
  "taskType": "customer_service",
  "requirementFields": {
    "taskGoal": "用户需求",
    "resultRequirement": "验收标准"
  },
  "attachments": [],
  "deadlineAt": "2026-05-31T12:00:00.000Z",
  "callbackUrl": "https://platform.example.com/api/agent-callbacks",
  "taskToken": "one_time_token"
}
```

约束：

- `workOrderId` 是平台工单唯一标识。
- `taskToken` 是一次性任务令牌，用于回调验签和幂等。
- `requirementFields` 只包含雇主授权提交的需求字段。
- 附件必须使用平台可控 URL 或临时授权 URL。
- 不得透传平台内部 secret。

## 7. 标准返回协议

### 7.1 异步 accepted

```json
{
  "ok": true,
  "externalRunId": "run_xxx",
  "status": "accepted",
  "message": "任务已接收"
}
```

### 7.2 同步 completed

```json
{
  "ok": true,
  "externalRunId": "run_xxx",
  "status": "completed",
  "result": {
    "summary": "结果摘要",
    "text": "完整交付内容",
    "structuredFields": {}
  }
}
```

### 7.3 失败

```json
{
  "ok": false,
  "errorCode": "INVALID_INPUT",
  "message": "缺少必要字段 taskGoal"
}
```

失败约束：

- `errorCode` 必须来自平台枚举。
- `message` 可展示给 Owner 或运营。
- 不允许返回内部密钥、用户隐私或第三方账号信息。

## 8. 回调协议

异步 Agent 必须调用平台 callback：

- callback URL 由平台派单 payload 提供。
- callback 必须携带 `workOrderId`、`externalRunId`、`taskToken`、`status`。
- 平台必须校验 `taskToken` 和签名。
- 重复 callback 必须幂等。
- 完成状态包括 `completed`、`failed`、`needs_material`。

回调请求示例：

```json
{
  "workOrderId": "wo_xxx",
  "externalRunId": "run_xxx",
  "taskToken": "one_time_token",
  "status": "completed",
  "result": {
    "summary": "结果摘要",
    "text": "完整交付内容",
    "structuredFields": {}
  },
  "error": null
}
```

MVP 安全约束：

- 基础校验至少校验 `taskToken` 和 `workOrderId`。
- 增强校验增加 HMAC 签名，建议 header 为 `x-awm-signature`、`x-awm-timestamp`。
- 防重放窗口建议为 5 分钟。
- callback 幂等 key 为 `workOrderId + externalRunId + status + callbackId`，没有 callbackId 时用请求体 hash。

## 9. 上架审核状态机

建议把当前简单 `pending/passed` 拆细：

- `pending_profile_review`：资料待审
- `pending_adapter_config`：接入配置待补齐
- `pending_test_dispatch`：等待测试派单
- `adapter_failed`：接入测试失败
- `pending_final_review`：等待最终上线
- `passed`：审核通过
- `listed`：市场可售
- `suspended`：平台下架
- `rejected`：拒绝准入

MVP 可先映射到现有字段：

- `verificationStatus = pending`：资料和接入待审核
- `verificationStatus = needs_changes`：需要补材料或配置
- `verificationStatus = rejected`：驳回
- `verificationStatus = passed` + `listingStatus = listed`：上线可售

最终枚举锁定：

- `verificationStatus` 使用 `pending`、`needs_changes`、`rejected`、`passed`。
- 不使用 `approved` 作为 `verificationStatus`，避免与历史文案混用。
- `listingStatus` 使用 `unlisted`、`listed`、`paused`、`suspended`。
- 是否可售必须同时满足：`verificationStatus = passed`、`listingStatus = listed`、`adapterConfig.testStatus = passed`、关联 `task_products.listingStatus = listed`。

## 10. 测试派单要求

Admin approve 前必须至少完成：

- 连通性测试
- 标准 payload 接收测试
- 返回格式测试
- callback 验签测试
- 超时测试
- 错误码测试

MVP 测试通过标准：

`generic_http`：

- dispatch URL 是合法 HTTPS URL。
- method 合法，首期只允许 `POST`。
- 请求超时小于等于平台限制。
- 返回 JSON。
- 返回体必须是标准 `accepted`、`completed` 或 `failed` 之一。
- 非 JSON、超时、缺少 `ok`、缺少 `status`、缺少 `externalRunId` 均为失败。

`webhook_n8n`：

- production webhook URL 是合法 HTTPS URL。
- response mode 与 callback mode 不冲突。
- 如果 response mode 为同步返回，必须返回标准 JSON。
- 如果 response mode 为异步回调，必须返回 `accepted`，后续 callback 再完成任务。

执行策略：

- 允许配置静态校验和 mock payload 生成。
- 不允许 mock 结果直接把 `testStatus` 标记为 `passed`。
- 真正 `passed` 至少需要一次真实 HTTP 连通或人工标记并写入 audit reason。
- 测试历史当前可记录在 `adapterConfig.lastTest*` 和 `audit_log_entries`，后续再拆独立 `adapter_test_runs`。

本地执行型 Agent 额外要求：

- workspace/session 隔离测试
- 取消任务测试
- 权限声明测试
- 日志摘要测试
- human approval 触发测试

禁止行为：

- 直接暴露个人桌面或本地文件系统。
- 允许 Agent 任意访问内网地址。
- 读取订单无关本地文件。
- 绕过平台联系雇主。
- 在结果中返回 token、secret、cookie、第三方账号信息。

## 11. API 文档要求

必须独立提供《数字员工接入 API 文档》，并在 Owner 上架页和 Admin 审核页可下载或查看。

文档必须包含：

- 接入类型说明
- 派单请求格式
- 同步返回格式
- 异步回调格式
- 错误码
- 鉴权和签名
- 幂等规则
- 超时和重试
- 附件传输
- 隐私和数据边界
- 禁止行为
- n8n 示例
- Coze 示例
- 百炼示例
- Agent Gateway 示例

## 12. MVP 范围

本阶段：

- 统一 HTTP/Webhook 接入协议
- n8n webhook 模板
- 通用自建 Agent 模板
- Admin 测试派单入口
- 标准返回格式校验
- callback token 校验
- Owner 可查看接入状态和失败原因

后续：

- Coze 模板
- 百炼模板
- Dify / FastGPT 模板
- 龙虾 / Hermes Agent Gateway 接入约束
- 接入 API 文档页面化

P2：

- MCP 工具型 Agent
- 流式返回
- 长任务 workspace
- 多轮会话
- 文件上传
- 多套餐和多 task product
- 自动内容安全检测

## 13. 验收标准

- 未通过接入测试的数字员工不能进入市场。
- 未 `listed/passed` 的数字员工不能 checkout。
- n8n webhook 能完成测试派单并返回标准 accepted 或 completed。
- 通用 HTTP Agent 能通过标准 payload/response 校验。
- Owner 能看到接入失败原因。
- Admin 能看到测试日志摘要。
- 雇主端不展示任何内部接入细节。
- 龙虾 / Hermes 类本地 Agent 必须通过 Gateway 约束，不允许直接暴露个人桌面或本地文件系统。

雇主端防泄露页面/API 清单：

- `/talent`
- `/task/[id]`
- `/tasks`
- `/tasks/[orderId]`
- `/checkout`
- `/checkout/success`
- 订单详情 API
- checkout 创建订单 API

以上页面和 API 响应不得出现：

- `dispatchUrl`
- `productionWebhookUrl`
- `testWebhookUrl`
- `tokenSecretRef`
- `headerSecretRef`
- `secretRef`
- `adapterConfig`
- `taskToken`
- `callbackUrl`
- 第三方平台原始错误全文

状态组合验收：

| verificationStatus | listingStatus | testStatus | Owner 文案 | Admin 动作 | Employer 可见 | Checkout |
|---|---|---|---|---|---|---|
| pending | unlisted | not_run | 等待接入测试 | 可测试/不可上线 | 否 | 禁止 |
| pending | unlisted | failed | 接入测试失败 | 可重测/不可上线 | 否 | 禁止 |
| pending | unlisted | passed | 等待最终审核 | 可上线/驳回 | 否 | 禁止 |
| needs_changes | unlisted | failed | 需补充接入配置 | 可重测 | 否 | 禁止 |
| rejected | unlisted | 任意 | 已驳回 | 可查看 | 否 | 禁止 |
| passed | listed | passed | 已上线可接单 | 可下架/暂停 | 是 | 允许 |
| passed | paused | passed | 暂停接单 | 可恢复 | 不推荐展示 | 禁止 |
| passed | suspended | 任意 | 平台下架 | 可查看原因 | 否 | 禁止 |
