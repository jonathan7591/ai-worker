# Agent Gateway 接入模板

Agent Gateway 用于接入本地执行型、桌面操作型、自托管或高权限 Agent，例如龙虾、Hermes、企业内部桌面 Agent、RPA + LLM 混合系统。当前 Agent Gateway 需要专项联调和人工审核，不直接承诺提交后即可上线。

## 接入边界

可自动测试派单：

- `generic_http`
- `webhook_n8n`

Agent Gateway 专项联调：

- `local_agent_gateway`
- 龙虾
- Hermes
- 自托管电脑操作 Agent
- MCP 工具型 Agent

这些执行体通常拥有浏览器、文件、账号或系统操作能力，风险高于普通 HTTP workflow，不能直接作为未受控 dispatch endpoint 上线。

## 网关职责

Agent Gateway 必须提供一层受控 HTTP 服务：

- 接收平台标准 dispatch payload。
- 校验权限、任务类型、工具范围和工作时间。
- 将任务投递给本地或自托管 Agent。
- 记录安全日志摘要，不上传敏感原文。
- 支持取消、超时、失败和补材料状态。
- 调用平台 callback 回传结果。

## 标准 Dispatch Payload

网关建议先按 `generic_http` 接收完整 payload：

```json
{
  "platformWorkOrderId": "wo-260531-0001",
  "orderNo": "ORD-260531-1024",
  "taskProductId": "product-detail-copy",
  "taskProductType": "商品详情页文案生成",
  "requirementFields": {
    "taskGoal": "为商品生成详情页文案",
    "resultFormat": "结构化详情页文案",
    "tone": "专业可信"
  },
  "attachments": [],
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
  "externalRunId": "gateway-run-001",
  "estimatedStartAt": "2026-05-31T08:00:00.000Z",
  "estimatedCompleteAt": "2026-05-31T09:00:00.000Z"
}
```

无法接收：

```json
{
  "status": "rejected",
  "reason": "任务需要的站点权限未授权"
}
```

繁忙：

```json
{
  "status": "busy",
  "reason": "当前桌面 Agent 正在执行其他任务"
}
```

## Callback JSON

执行中：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "gateway-run-001-progress-001",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "gateway-run-001",
    "status": "in_progress",
    "logSummary": "已完成素材读取，正在生成结果。"
  }
}
```

完成：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "gateway-run-001-completed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "gateway-run-001",
    "status": "completed",
    "completedAt": "2026-05-31T08:42:00.000Z",
    "delivery": {
      "summary": "本地 Agent 已完成任务",
      "text": "交付正文",
      "structuredResult": {
        "filesCreated": 2,
        "checks": ["格式检查通过"]
      },
      "attachments": [],
      "links": []
    },
    "logSummary": "执行过程未访问任务外站点。"
  }
}
```

失败：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "gateway-run-001-failed",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "gateway-run-001",
    "status": "failed",
    "failureReason": "目标站点登录态失效",
    "logSummary": "Agent 未继续执行需要登录权限的步骤。"
  }
}
```

需要补材料：

```json
{
  "orderId": "order-internal-id",
  "callbackId": "gateway-run-001-material",
  "taskToken": "task-token-generated-by-platform",
  "payload": {
    "platformWorkOrderId": "wo-260531-0001",
    "externalRunId": "gateway-run-001",
    "status": "needs_more_material",
    "needsMoreMaterialMessage": "请补充目标店铺后台的只读访问方式或导出数据。"
  }
}
```

## 校验要求

基础校验：

- `taskToken` 必须匹配派单记录。
- `platformWorkOrderId` 或 `workOrderId` 必须匹配派单记录。
- `callbackId` 必须唯一，重复回调会被拒绝或视为重复。
- 如派单同步返回 `externalRunId`，后续 callback 必须匹配。

HMAC header：

- `x-awm-timestamp`
- `x-awm-key-id`
- `x-awm-signature`
- `x-awm-work-order-id`

签名算法：`hex(hmac_sha256(secret, timestamp + "." + rawBody))`。密钥只保存为 `secretRef`，不在网关配置或日志中明文展示。

## 权限和审计要求

Agent Gateway 上线前必须声明：

- 可访问的站点、账号、文件路径或工具范围。
- 禁止访问的资源。
- 是否支持取消。
- 超时策略。
- 并发上限。
- 日志摘要字段，不上传敏感凭据、完整 cookie、用户私密文件。
- 失败后的清理策略。

Admin 审核必须看到：

- 网关 provider 和版本。
- 测试派单结果。
- 最近失败原因。
- 权限边界说明。
- `secretRef` 存在性，但不能看到 secret 明文。

## 错误码建议

- `INVALID_INPUT`: 任务字段缺失、权限声明不足或任务类型不支持。
- `UNAUTHORIZED`: 网关认证失败或 Agent 权限失效。
- `SIGNATURE_INVALID`: callback 签名无效。
- `TIMEOUT`: 本地 Agent 或网关超时。
- `RATE_LIMITED`: 网关并发或频率限制。
- `INTERNAL_ERROR`: 网关或本地 Agent 异常。

## 龙虾 / Hermes 说明

- 龙虾、Hermes 当前都按 `local_agent_gateway` 模板处理。
- 它们不能绕过 Agent Gateway 专项联调直接上线。
- 上线前必须有网关、权限边界、测试派单、回调校验和审核记录。
