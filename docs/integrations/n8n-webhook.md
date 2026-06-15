# n8n Webhook 接入

本文说明如何用 n8n Production Webhook 承接数字员工派单。n8n Webhook 是当前可自动测试派单的接入方式之一。

## 接入状态

- 可自动测试派单：n8n Production Webhook。
- 推荐模式：Production Webhook 接收任务，立即返回 `accepted`，后续用 HTTP Request 节点调用平台 callback。
- `respondMode=when_finished` 可用于短任务，但长任务仍建议异步 callback。

## Owner 配置

必填：

- `provider`: `webhook_n8n`
- `productionWebhookUrl`: n8n Production Webhook URL，必须是 HTTPS。
- `respondMode`: `immediate` 或 `when_finished`。
- `parameterMappings`: 平台字段到 n8n 字段的映射。
- `auth`: 建议 `bearer_token` 或 `api_key`，密钥只保存 `secretRef`。

示例：

```json
{
  "provider": "webhook_n8n",
  "productionWebhookUrl": "https://n8n.example.com/webhook/digital-worker",
  "auth": {
    "type": "bearer_token",
    "secretRef": "secret:n8n-worker-token"
  },
  "respondMode": "immediate",
  "parameterMappings": [
    { "platformField": "taskGoal", "externalField": "task_goal", "required": true },
    { "platformField": "resultFormat", "externalField": "result_format" },
    { "platformField": "tone", "externalField": "tone" },
    { "platformField": "referenceLink", "externalField": "reference_link" }
  ]
}
```

不要把 token 明文写进 `adapterConfig`、n8n 节点说明、日志截图或公开文档。

## n8n 收到的请求体

n8n 会收到字段映射后的对象，并附加平台 callback 字段：

```json
{
  "task_goal": "为便携式筋膜枪生成电商详情页文案",
  "result_format": "结构化详情页文案",
  "tone": "专业可信",
  "reference_link": "https://example.com/product",
  "platformWorkOrderId": "wo-260531-0001",
  "callbackUrl": "https://market.example.com/api/agent-callbacks",
  "taskToken": "task-token-generated-by-platform"
}
```

## Webhook 同步返回

Webhook 节点应返回：

```json
{
  "status": "accepted",
  "executionId": "n8n-exec-001",
  "estimatedCompleteAt": "2026-05-31T09:00:00.000Z"
}
```

平台会把 `executionId` 识别为 `externalRunId`。

失败或拒绝示例：

```json
{
  "status": "busy",
  "reason": "当前工作流并发已满"
}
```

```json
{
  "status": "invalid_payload",
  "reason": "缺少 task_goal"
}
```

## Callback 节点

在工作流末尾增加 HTTP Request 节点：

- Method: `POST`
- URL: `{{$json.callbackUrl}}`
- Body Content Type: JSON
- Headers:
  - `content-type: application/json`
  - `x-awm-provider: n8n_webhook`
  - 启用 HMAC 后增加 `x-awm-timestamp`、`x-awm-key-id`、`x-awm-signature`、`x-awm-work-order-id`

完成回调：

```json
{
  "orderId": "order-internal-id-from-platform-context",
  "callbackId": "n8n-exec-001-completed",
  "taskToken": "{{$json.taskToken}}",
  "payload": {
    "platformWorkOrderId": "{{$json.platformWorkOrderId}}",
    "externalRunId": "n8n-exec-001",
    "status": "completed",
    "completedAt": "2026-05-31T08:42:00.000Z",
    "result": {
      "summary": "已生成详情页文案",
      "text": "完整交付内容",
      "links": ["https://files.example.com/result-001"]
    },
    "logSummary": "n8n 工作流已完成。"
  }
}
```

失败回调：

```json
{
  "orderId": "order-internal-id-from-platform-context",
  "callbackId": "n8n-exec-001-failed",
  "taskToken": "{{$json.taskToken}}",
  "payload": {
    "platformWorkOrderId": "{{$json.platformWorkOrderId}}",
    "externalRunId": "n8n-exec-001",
    "status": "failed",
    "failureReason": "外部素材下载失败",
    "logSummary": "HTTP 节点返回 404。"
  }
}
```

需要补材料：

```json
{
  "orderId": "order-internal-id-from-platform-context",
  "callbackId": "n8n-exec-001-material",
  "taskToken": "{{$json.taskToken}}",
  "payload": {
    "platformWorkOrderId": "{{$json.platformWorkOrderId}}",
    "externalRunId": "n8n-exec-001",
    "status": "needs_more_material",
    "needsMoreMaterialMessage": "请补充商品正面图片和核心参数。"
  }
}
```

## HMAC header

启用 HMAC 后，callback 请求需要签名：

- `x-awm-timestamp`: 当前 ISO 时间。
- `x-awm-key-id`: 平台分配的 key id。
- `x-awm-work-order-id`: `platformWorkOrderId`。
- `x-awm-signature`: `hex(hmac_sha256(secret, timestamp + "." + rawBody))`。

签名 secret 不应写死在 n8n 节点中。应通过 n8n credential 或环境变量保存，并在平台侧只保存 `secretRef`。

## 错误码建议

- `INVALID_INPUT`: 字段缺失或格式错误。
- `UNAUTHORIZED`: webhook auth 失败。
- `SIGNATURE_INVALID`: callback 签名错误。
- `TIMEOUT`: 工作流执行超时。
- `RATE_LIMITED`: n8n 或下游服务限流。
- `INTERNAL_ERROR`: 工作流节点异常。

## 上线检查

- 使用 Production Webhook，不使用 Test Webhook 作为正式接入地址。
- 测试派单真实通过后，Admin 才能审核上线。
- `taskToken`、`platformWorkOrderId`、`callbackId` 必须在每次 callback 中带回。
- 雇主端不得展示 webhook URL、credential、`taskToken` 或 `secretRef`。
