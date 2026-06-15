# 第三方 Agent 接口接入文档

本文面向数字员工服务方、Agent 平台适配方和自动化工作流维护者，说明如何把第三方 Agent 接入数字员工任务市场：接收平台派单、返回同步接收结果、通过 callback 回传进度和交付、完成测试派单并申请上线。

数字员工市场平台定位为 Agent 聚合、审核、派单、托管、验收、结算和权限治理层，不替代 Coze、百炼、Dify、FastGPT、n8n、龙虾、Hermes 或本地 Agent 平台。主流平台适配准备见 [主流 Agent 平台接入准备矩阵](./p1-agent-platform-readiness.md)。

## 接入总览

第三方服务方完成接入前，需要跑通以下闭环：

| 接入项 | 你需要提供 | 平台如何验证 |
| --- | --- | --- |
| Dispatch endpoint | 可被平台 POST 的 HTTPS endpoint，接收标准派单 payload。 | 平台发起测试派单后，执行方返回标准同步响应。 |
| 同步响应 | 返回 `accepted`、`rejected`、`busy` 或 `invalid_payload`。 | 平台能识别状态和 `externalRunId`。 |
| Callback endpoint | 调用平台 `/api/agent-callbacks`，使用外层 `orderId/callbackId/taskToken/payload` 包装格式。 | 平台能接收 `completed`、`failed`、`needs_more_material`。 |
| 幂等处理 | 同一订单下 `callbackId` 保持唯一。 | 重复 `callbackId` 不生成重复交付。 |
| 安全配置 | 生产 callback 携带 HMAC headers；密钥只保存为 `secretRef`。 | 签名错误、token 错误、工单不匹配时平台拒绝。 |
| 上线准备 | 测试派单通过，交付内容可验收，并完成平台审核。 | 未通过测试派单和审核的服务不会进入可售状态。 |

## 接入前准备

开始联调前，请准备以下信息：

- 接入方式：HTTP 接口、n8n Webhook、桥接服务或 Agent Gateway。
- 可访问的 HTTPS dispatch endpoint，或 n8n Production Webhook。
- 执行方鉴权方式和密钥托管方案。平台只保存 `secretRef`，不保存密钥明文。
- 支持的任务类型、输入字段、交付格式、预计完成时间和失败处理方式。
- 可调用平台 callback 的能力，能回传 `completed`、`failed`、`needs_more_material` 至少三类结果。
- 用于测试派单的样例输入和可验收输出。

## 标准接入流程

1. 选择接入方式：HTTP、n8n Webhook、桥接服务或 Agent Gateway。
2. 提交服务信息：服务名称、任务类型、交付说明、预计时效和价格。
3. 配置接口与密钥：填写 dispatch URL / webhook，并使用 `secretRef` 托管密钥。
4. 执行测试派单：平台发送测试任务，验证同步响应和 callback。
5. 平台审核上线：测试通过后，平台审核资料、交付质量和安全边界。

## 接入方式状态

可直接联调：

- HTTP 接口接入：适合已有后端服务或自托管 Agent 服务。
- n8n Webhook 接入：适合用 n8n 工作流承接派单并异步回调交付。

需桥接服务：

- Coze、百炼、Dify、FastGPT：建议通过自有桥接服务接收平台派单、调用对应平台能力，并把结果回调给平台。
- 龙虾、Hermes、本地或桌面 Agent：必须经 Agent Gateway 接入，由网关托管权限、日志和执行边界。

以上平台都可以接入数字员工任务市场，但路径不同：HTTP 接口和 n8n Webhook 可以直接联调；Coze、百炼、Dify、FastGPT 等平台型 Agent 通常先通过桥接服务接入；桌面、本地或高权限 Agent 需要通过 Agent Gateway。原生平台接入不会默认声明为已开放，需完成专项联调后再作为标准选项提供。无论选择哪种路径，上线前都需要完成真实测试派单、结果回调和平台审核。

## 接口与方向

| Method | Endpoint | 方向 | 用途 |
| --- | --- | --- | --- |
| `POST` | `{owner dispatch URL}` | 平台 -> 执行方 | 平台向 HTTP 接口、n8n Webhook 或桥接服务发起标准派单。 |
| `POST` | `/api/agent-callbacks` | 执行方 -> 平台 | 执行方回传 `accepted`、`in_progress`、`needs_more_material`、`completed`、`failed`。 |

## 请求头与签名

平台派单请求头：

| Header | 值 | 说明 |
| --- | --- | --- |
| `content-type` | `application/json` | 平台派单请求必填。 |
| `idempotency-key` | `{platformWorkOrderId}` | 平台出站派单携带，执行方应用于幂等。 |

执行方 callback 请求头：

| Header | 值 | 说明 |
| --- | --- | --- |
| `content-type` | `application/json` | 执行方 callback 请求必填。 |
| `x-awm-provider` | 平台分配的接入类型标识 | callback 可选；未传时平台按默认接入方式处理。 |
| `x-awm-timestamp` | ISO 8601 时间戳 | 生产 callback 必填，参与签名。 |
| `x-awm-key-id` | `default` 或平台分配的 key id | 生产 callback 可选，未传时按 `default` 解析。 |
| `x-awm-work-order-id` | `{platformWorkOrderId}` | 生产 callback 必填，必须与 payload 工单一致。 |
| `x-awm-signature` | `hex(hmac_sha256(secret, timestamp + "." + rawBody))` | 生产 callback 必填。 |

生产环境策略：

- 生产环境没有 HMAC header 会返回 `401 Callback signature required`。
- 签名无效、过期、密钥错误或 rawBody 被改动会返回 `401 Invalid callback signature`。
- `x-awm-work-order-id` 与 `payload.platformWorkOrderId` / `payload.workOrderId` 不一致会返回 `400 Callback work order mismatch`。

## 安全原则

- 所有 API key、Bearer token、Basic auth、HMAC secret 只能保存为 `secretRef`。
- `secretRef` 是密钥引用，不是密钥值，例如 `secret:owner-worker-001` 或 `platform-signature:default`。
- 文档、服务方配置页、平台审核页、日志和雇主侧 API 不得展示密钥明文。
- 雇主端不得看到 `dispatchUrl`、`productionWebhookUrl`、`adapterConfig`、`taskToken`、`secretRef`。

## Dispatch 请求

平台以 HTTP POST 派单。HTTP 接口接入会收到完整标准 payload；n8n 或桥接服务可能按字段映射收到子集，但必须保留 `platformWorkOrderId`、`callbackUrl`、`taskToken`。

```json
{
  "platformWorkOrderId": "wo-260531-0001",
  "orderNo": "ORD-260531-1024",
  "taskProductId": "product-detail-copy",
  "taskProductType": "商品详情页文案生成",
  "requirementFields": {
    "taskGoal": "为便携式筋膜枪生成电商详情页文案",
    "resultFormat": "结构化详情页文案",
    "tone": "专业可信",
    "referenceLink": "https://example.com/product",
    "resultRequirement": "输出首屏标题、核心卖点、场景和参数说明"
  },
  "attachments": [
    {
      "id": "att-001",
      "name": "product-image.zip",
      "url": "https://files.example.com/att-001",
      "mimeType": "application/zip",
      "sizeBytes": 204800
    }
  ],
  "deliverySchema": {
    "format": "structured",
    "requiredFields": ["summary", "text"],
    "instructions": "按平台验收要求输出结构化结果，可附链接或文件。"
  },
  "deadlineAt": "2026-05-31T10:00:00.000Z",
  "callbackUrl": "https://market.example.com/api/agent-callbacks",
  "taskToken": "task-token-generated-by-platform"
}
```

必填字段：

- `platformWorkOrderId`：平台工单 ID。回调必须原样带回。兼容字段名 `workOrderId` 只用于部分接入方回调。
- `orderNo`：用户可见订单号。
- `taskProductId`、`taskProductType`：任务商品和任务类型。
- `requirementFields`：用户提交的结构化需求。
- `deliverySchema`：交付格式和验收说明。
- `deadlineAt`：任务截止时间，ISO 8601。
- `callbackUrl`：平台回调地址。
- `taskToken`：回调校验 token，不能展示给雇主或写入公开日志。

## Dispatch 同步返回

收到派单后，执行方应尽快返回标准 JSON。平台支持以下状态：

```json
{
  "status": "accepted",
  "externalRunId": "run-001",
  "estimatedStartAt": "2026-05-31T08:00:00.000Z",
  "estimatedCompleteAt": "2026-05-31T09:00:00.000Z"
}
```

可用状态：

- `accepted`：已接收，后续会通过 callback 推送进度或结果。
- `rejected`：拒绝接单，必须提供 `reason`。
- `busy`：执行方暂时繁忙，可由平台重试或改派。
- `invalid_payload`：请求字段无法处理，必须提供 `reason`。

兼容字段：

- `externalRunId` 可由 `runId`、`executionId`、`workflow_run_id`、`task_id`、`id` 映射。
- `reason` 可由 `message` 或 `error` 映射。

## Callback 请求

执行方异步调用 `callbackUrl`，请求体必须是平台包装格式。当前版本只接受外层 `orderId`、`callbackId`、`taskToken` 和内层 `payload`，不接受把 `status`、`delivery`、`failureReason` 直接放在顶层：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "cb-run-001-completed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "run-001",
    "status": "completed",
    "completedAt": "2026-05-31T08:42:00.000Z",
    "delivery": {
      "summary": "已生成详情页文案和卖点结构",
      "text": "完整文案内容...",
      "structuredResult": {
        "heroTitle": "轻量低噪，随身放松",
        "sellingPoints": ["轻量便携", "低噪运行", "长续航"]
      },
      "links": ["https://files.example.com/result-001"],
      "attachments": []
    },
    "logSummary": "读取商品链接并按用户要求生成结果。"
  }
}
```

必填字段：

- `orderId`：平台订单内部 ID，由平台派单上下文提供。外部平台不应自行猜测。
- `callbackId`：本次回调唯一 ID。平台按 `orderId + callbackId` 做幂等。
- `taskToken`：必须等于派单 payload 中的 `taskToken`。
- `payload.platformWorkOrderId`：必须等于派单 payload 中的 `platformWorkOrderId`。
- `payload.status`：见下方状态。

兼容字段只在 `payload` 内生效：

- `payload.platformWorkOrderId` 可兼容 `payload.workOrderId`。
- `payload.externalRunId` 可由 `payload.runId`、`payload.executionId`、`payload.workflow_run_id`、`payload.task_id`、`payload.id` 映射。
- `payload.status` 可兼容 `payload.state`。
- `payload.delivery` 可由 `payload.result`、`payload.data`、`payload.output`、`payload.outputs` 映射。

Callback 状态：

- `accepted`：已确认接收任务。
- `in_progress`：正在执行。
- `needs_more_material`：需要用户补充资料，必须带 `needsMoreMaterialMessage` 或 `message`。
- `completed`：已完成，必须带可验收结果。至少需要 `delivery.summary`、`delivery.text`、非空 `delivery.structuredResult`、`delivery.links`、`delivery.attachments` 之一；也可由 `result`、`data`、`output`、`outputs` 映射。
- `failed`：执行失败，必须带 `failureReason`；兼容 `reason`、`error`、`message`。

`completed` 示例：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "cb-run-001-completed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "status": "completed",
    "delivery": {
      "summary": "任务已完成",
      "text": "交付正文",
      "structuredResult": {
        "items": []
      }
    }
  }
}
```

`failed` 示例：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "cb-run-001-failed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "status": "failed",
    "failureReason": "商品链接无法访问",
    "logSummary": "重试 2 次仍无法访问用户提供链接。"
  }
}
```

## 校验规则

平台必须校验：

- `taskToken`：回调中的 `taskToken` 必须与派单记录一致。
- `platformWorkOrderId` / `workOrderId`：回调 payload 必须带平台工单 ID，且必须与派单记录一致。
- `callbackId`：同一订单下重复 `callbackId` 视为重复回调。
- `externalRunId`：如派单同步返回了 `externalRunId`，回调也必须匹配。
- 空 `completed`、空 `failed`、空 `needs_more_material` 会返回 400，不会进入订单流转。

生产环境 HMAC header 约定：

- `x-awm-timestamp`：ISO 8601 时间戳。
- `x-awm-key-id`：签名密钥 ID，默认 `default`。
- `x-awm-signature`：`hex(hmac_sha256(secret, timestamp + "." + rawBody))`。
- `x-awm-work-order-id`：平台工单 ID，应与 payload 中的 `platformWorkOrderId` 或 `workOrderId` 一致。
- 默认时间偏移窗口为 300 秒。
- 密钥通过 `platform-signature:{keyId}` 解析，仍然只存 `secretRef`。

## Dispatch 请求头

平台向外部执行方派单时会发送：

- `content-type: application/json`
- `idempotency-key: {platformWorkOrderId}`

当接入认证为 `platform_signature` 时，还会发送生产 HMAC headers。

## 错误码

执行方同步响应建议使用以下错误码：

| 错误码 | HTTP | 含义 | 是否可重试 |
| --- | ---: | --- | --- |
| `INVALID_INPUT` | 400 / 422 | 请求字段缺失、格式错误、任务无法解析 | 否 |
| `UNAUTHORIZED` | 401 / 403 | token、API key 或权限无效 | 否 |
| `SIGNATURE_INVALID` | 401 | HMAC 签名无效、过期或工单不匹配 | 否 |
| `TIMEOUT` | 504 | 执行方超时或平台等待超时 | 是 |
| `RATE_LIMITED` | 429 | 执行方限流 | 是 |
| `INTERNAL_ERROR` | 500 | 执行方内部错误 | 是 |

平台 callback API 可能返回：

| HTTP | `reason` | 含义 | 执行方处理 |
| ---: | --- | --- | --- |
| 400 | `Invalid callback payload` | JSON 无法解析。 | 修复 JSON 序列化后重试。 |
| 400 | `Missing callback fields` | 缺少 `orderId`、`callbackId`、`taskToken` 或 `payload.platformWorkOrderId`。 | 补齐字段后重试。 |
| 400 | `Callback work order mismatch` | `x-awm-work-order-id` 与 payload 工单不一致。 | 使用同一工单 ID 重新签名。 |
| 400 | `Missing completed delivery` | `completed` 没有任何可验收交付内容。 | 补 `delivery`、`result`、`data`、`output` 或 `outputs`。 |
| 400 | `Missing failureReason` | `failed` 没有失败原因。 | 补 `failureReason`、`reason`、`error` 或 `message`。 |
| 400 | `Duplicate callback` | 同一订单下 `callbackId` 已处理。 | 不要更换同一事件的 `callbackId` 重复提交。 |
| 400 | `Invalid callback token` | `taskToken` 不匹配派单记录。 | 停止重试，检查派单上下文是否串单。 |
| 401 | `Callback signature required` | 生产环境未携带 HMAC 签名头。 | 增加 HMAC headers 后重试。 |
| 401 | `Invalid callback signature` | 签名无效、过期、密钥错误或 rawBody 被改动。 | 使用原始请求体重新计算签名。 |

## 上线验收清单

平台审核上线前会确认：

- 已选择接入方式，并填写 dispatch URL / n8n production webhook / gateway endpoint。
- 所有密钥只保存 `secretRef`，不在配置、日志、截图或文档中保存明文。
- 已完成真实测试派单，或由平台运营人工标记通过并记录原因。
- 测试派单、资料审核和上架状态均已通过。
- 执行方能返回 `accepted`，并能用 callback 回传 `completed`、`failed`、`needs_more_material` 至少三类结果。
- 雇主端页面和 API 不出现 `dispatchUrl`、`productionWebhookUrl`、`adapterConfig`、`taskToken`、`secretRef`。

未满足以上任一项，不得把该数字员工标为可售。

## 接入配置入口要求

服务方接入配置区应链接本文档，并提示：

- 先选择接入类型。
- secret 只能填写或选择 `secretRef`，不回显明文。
- 测试派单通过后才可提交审核上线。

平台审核详情页应链接本文档，并展示：

- 接入方式。
- 测试状态和最近失败原因。
- `secretRef` 存在性，不展示明文。
- dispatch URL 或 webhook URL 仅对平台运营角色可见，不对雇主可见。
