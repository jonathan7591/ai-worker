# 阿里云百炼接入模板

本文是阿里云百炼应用接入模板。当前百炼推荐通过桥接服务接入；需要补真实 API 调用、鉴权、字段映射、测试派单和回调桥接后，才能作为可售数字员工上线。

## 接入状态

- `bailian_app`：模板/待适配。
- 推荐联调路径：百炼应用可先通过自建桥接服务暴露为平台 HTTP 接口，或通过 n8n Webhook 包装。
- Dify、FastGPT 也建议先走桥接服务；龙虾/Hermes 必须走 Agent Gateway。

## 推荐架构

```text
平台 dispatch -> 百炼桥接服务 -> 百炼应用 / 工作流
平台 callback <- 百炼桥接服务 <- 百炼执行结果
```

桥接服务职责：

- 接收平台标准 dispatch payload。
- 调用百炼应用。
- 归一化百炼响应为平台 `accepted`。
- 在结果完成后调用平台 callback。
- 保存百炼 token 到密钥系统，平台只保存 `secretRef`。

## 预期配置

```json
{
  "provider": "bailian_app",
  "appId": "bailian-app-id",
  "baseUrl": "https://dashscope.aliyuncs.com",
  "auth": {
    "type": "api_key",
    "headerName": "Authorization",
    "secretRef": "secret:bailian-api-key"
  },
  "parameterMappings": [
    { "platformField": "taskGoal", "externalField": "prompt", "required": true },
    { "platformField": "resultFormat", "externalField": "result_format" },
    { "platformField": "tone", "externalField": "tone" },
    { "platformField": "referenceLink", "externalField": "reference_link" }
  ],
  "callbackMode": "platform_callback",
  "responseMode": "blocking"
}
```

注意：上述结构是平台模板，不代表代码已实现百炼原生可运行接入。

## 标准 Dispatch Payload

如通过 `generic_http` 桥接，桥接服务应接收完整标准 payload：

```json
{
  "platformWorkOrderId": "wo-260531-0001",
  "orderNo": "ORD-260531-1024",
  "taskProductId": "product-detail-copy",
  "taskProductType": "商品详情页文案生成",
  "requirementFields": {
    "taskGoal": "为便携式筋膜枪生成电商详情页文案",
    "resultFormat": "结构化详情页文案",
    "tone": "专业可信"
  },
  "deliverySchema": {
    "format": "structured",
    "requiredFields": ["summary", "text"],
    "instructions": "输出可验收结果。"
  },
  "deadlineAt": "2026-05-31T10:00:00.000Z",
  "callbackUrl": "https://market.example.com/api/agent-callbacks",
  "taskToken": "task-token-generated-by-platform"
}
```

同步返回：

```json
{
  "status": "accepted",
  "externalRunId": "bailian-run-001",
  "estimatedCompleteAt": "2026-05-31T09:00:00.000Z"
}
```

拒绝或失败接收：

```json
{
  "status": "rejected",
  "reason": "当前百炼应用不支持该任务类型"
}
```

## Callback JSON

完成：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "bailian-run-001-completed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "bailian-run-001",
    "status": "completed",
    "completedAt": "2026-05-31T08:42:00.000Z",
    "delivery": {
      "summary": "百炼应用已完成任务",
      "text": "交付正文",
      "structuredResult": {
        "sections": []
      }
    }
  }
}
```

失败：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "bailian-run-001-failed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "bailian-run-001",
    "status": "failed",
    "failureReason": "百炼应用返回错误",
    "logSummary": "桥接服务已记录错误摘要。"
  }
}
```

## 校验和签名

基础校验：

- 校验 `taskToken`。
- 校验 `platformWorkOrderId` / `workOrderId`。
- 校验 `callbackId` 幂等。
- 如有 `externalRunId`，必须匹配。

HMAC header：

- `x-awm-timestamp`
- `x-awm-key-id`
- `x-awm-signature`
- `x-awm-work-order-id`

签名为 `hex(hmac_sha256(secret, timestamp + "." + rawBody))`，secret 只通过 `secretRef` 管理。

## 错误码建议

- `INVALID_INPUT`: 参数缺失或任务类型不支持。
- `UNAUTHORIZED`: 百炼 API key 无效。
- `SIGNATURE_INVALID`: callback 签名无效。
- `TIMEOUT`: 百炼应用或桥接服务超时。
- `RATE_LIMITED`: 百炼 API 限流。
- `INTERNAL_ERROR`: 桥接服务或百炼应用内部错误。

## 待适配清单

- 确认百炼应用调用 API、鉴权 header 和响应结构。
- 确认应用是否支持异步任务 ID。
- 确认结果结构如何映射为 `delivery.summary`、`delivery.text`、`delivery.structuredResult`。
- 实现真实测试派单；纯 mock 不得写入 `testStatus=passed`。
