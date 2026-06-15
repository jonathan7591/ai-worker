# Coze 接入模板

本文是 Coze / 扣子接入模板。当前 Coze 推荐通过桥接服务接入；需要完成真实 API 调用、鉴权、字段映射、测试派单和结果回调后，才能作为可售数字员工上线。

## 接入状态

- `coze_workflow`：已有配置结构和字段映射约定，当前为模板/待适配。
- `coze_bot`：产品枚举预留，当前为模板/待适配。
- 推荐联调路径：如需马上接入，可先用 Coze 触发外部 HTTP 服务，再按平台 HTTP 接口或 n8n Webhook 接入。

## 预期配置

```json
{
  "provider": "coze_workflow",
  "workflowId": "workflow_xxx",
  "botId": "bot_xxx",
  "appId": "app_xxx",
  "baseUrl": "https://api.coze.cn",
  "auth": {
    "type": "api_key",
    "headerName": "Authorization",
    "secretRef": "secret:coze-api-token"
  },
  "parameterMappings": [
    { "platformField": "taskGoal", "externalField": "task_goal", "required": true },
    { "platformField": "resultFormat", "externalField": "result_format" },
    { "platformField": "tone", "externalField": "tone" }
  ],
  "responseMode": "blocking"
}
```

敏感字段：

- Coze token 不得明文保存。
- 平台只保存 `secretRef`，例如 `secret:coze-api-token`。
- Admin 可以看到 provider、workflow id、测试结果；不得展示 token 明文。

## 预期派单映射

桥接服务会把标准 dispatch payload 映射为 Coze workflow 参数：

```json
{
  "parameters": {
    "task_goal": "为便携式筋膜枪生成电商详情页文案",
    "result_format": "结构化详情页文案",
    "tone": "专业可信",
    "platformWorkOrderId": "wo-260531-0001",
    "callbackUrl": "https://market.example.com/api/agent-callbacks",
    "taskToken": "task-token-generated-by-platform"
  },
  "responseMode": "blocking"
}
```

Coze 侧如无法直接调用平台 callback，需要在工作流末尾通过 HTTP 节点或外部桥接服务完成 callback。

## 同步返回建议

Coze 桥接服务应归一化为：

```json
{
  "status": "accepted",
  "externalRunId": "coze-run-001",
  "estimatedCompleteAt": "2026-05-31T09:00:00.000Z"
}
```

如果 Coze workflow blocking 模式已经产出结果，也仍建议调用平台 callback 提交 `completed`，便于统一验收、幂等和审计。

## Callback JSON

完成：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "coze-run-001-completed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "coze-run-001",
    "status": "completed",
    "completedAt": "2026-05-31T08:42:00.000Z",
    "data": {
      "summary": "已完成商品详情页文案",
      "text": "完整文案内容",
      "structuredResult": {
        "heroTitle": "轻量低噪，随身放松"
      }
    }
  }
}
```

失败：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "coze-run-001-failed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "coze-run-001",
    "status": "failed",
    "failureReason": "Coze workflow 执行失败",
    "logSummary": "模型节点返回空结果。"
  }
}
```

## 校验要求

- callback 必须带 `taskToken`。
- callback 必须带 `platformWorkOrderId` 或兼容字段 `workOrderId`。
- 如果派单阶段返回 `externalRunId`，callback 必须带同一个 ID。
- `callbackId` 必须唯一。

HMAC header：

- `x-awm-timestamp`
- `x-awm-key-id`
- `x-awm-signature`
- `x-awm-work-order-id`

签名算法为 `hex(hmac_sha256(secret, timestamp + "." + rawBody))`。secret 仍通过 `secretRef` 管理。

## 待适配事项

- 确认 Coze 当前环境、域名、workflow run API 和鉴权格式。
- 确认 blocking / streaming 的实际响应字段。
- 确认 workflow 内 HTTP callback 节点是否能安全保存平台 callback secret。
- 补测试派单，只有真实测试通过后才能 `testStatus=passed`。

## 错误码建议

- `INVALID_INPUT`: 字段映射缺必填项。
- `UNAUTHORIZED`: Coze token 无效。
- `SIGNATURE_INVALID`: callback 签名无效。
- `TIMEOUT`: workflow 超时。
- `RATE_LIMITED`: Coze API 限流。
- `INTERNAL_ERROR`: workflow 或桥接服务错误。
