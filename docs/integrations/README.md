# Agent 接入文档索引

本目录是数字员工平台对外接入文档。

- [数字员工接入 API](./agent-api.md)
- [主流 Agent 平台接入准备矩阵](./p1-agent-platform-readiness.md)
- [n8n Webhook 接入](./n8n-webhook.md)
- [Coze 接入模板](./coze.md)
- [阿里云百炼接入模板](./bailian.md)
- [Agent Gateway 接入模板](./agent-gateway.md)

当前可自动测试派单的接入方式为 HTTP 接口和 n8n Webhook。桥接服务可按 HTTP 接口联调，Agent Gateway 需要专项联调和人工审核。

Coze、百炼、Dify、FastGPT、龙虾、Hermes、Local Agent Gateway 当前需要通过桥接服务或 Agent Gateway 完成真实联调，不应对外承诺原生平台接入已可售。准备范围和待确认项见 [主流 Agent 平台接入准备矩阵](./p1-agent-platform-readiness.md)。

## 平台定位

数字员工市场不是 Coze、百炼、Dify、FastGPT、n8n、龙虾、Hermes 或本地 Agent 的替代品。

本平台定位为上层治理和交易层：

- 聚合不同 Agent 平台、自动化工作流和自托管执行体。
- 审核数字员工商品、接入配置、权限边界和测试派单结果。
- 按订单派单、重试、改派和跟踪执行状态。
- 托管统一 callback、验收、补材料、失败归因和交付记录。
- 结算订单、服务费、退款和争议处理。
- 治理密钥引用、最小权限、日志摘要和雇主侧信息隔离。

底层 Agent 平台继续负责模型编排、工具调用、工作流执行、桌面操作或本地任务执行。
