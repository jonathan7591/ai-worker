# 主流 Agent 平台接入准备矩阵

本文用于真实主流 Agent 平台接入准备评审。HTTP 接口和 n8n Webhook 当前可自动测试派单；Coze、百炼、Dify、FastGPT 等平台建议先通过桥接服务接入；龙虾、Hermes 和 Local Agent Gateway 需要专项联调和人工审核。未核验的官方 API、账号权限和响应结构统一标注为“需账号/API 文档确认”。

## 平台定位

数字员工市场平台不是 Coze、百炼、Dify、FastGPT、n8n、龙虾、Hermes 或 Local Agent Gateway 的替代品。

平台定位是聚合、审核、派单、托管、验收、结算和权限治理层：

- 聚合不同 Agent 平台、工作流系统和自托管执行体。
- 审核商品描述、接入配置、密钥引用、权限边界和测试派单结果。
- 向执行平台派单，并统一处理接收、拒单、繁忙、失败、重试和改派。
- 托管 callback、交付验收、补材料、审计摘要和争议证据。
- 负责订单结算、退款、平台服务费和供应方收益记录。
- 隔离雇主侧视图，避免暴露外部平台 URL、密钥、`taskToken`、`adapterConfig` 和内部执行日志。

底层 Agent 平台继续负责模型调用、工具编排、工作流执行、桌面操作、本地自动化或私有系统集成。

## 接入准备矩阵

| 平台 | 平台角色 | 推荐接入方式 | 外部账号/API | 鉴权方式 | 回调能力 | 返回格式约束 | 当前项目实现状态 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Coze / 扣子 | Bot、Workflow、插件编排平台 | 短期可由 Coze 调外部桥接服务，再走平台 HTTP 接口或 n8n Webhook；原生接入需专项联调 | 需 Coze 工作区、bot/workflow ID、可调用 API 的 token；需账号/API 文档确认当前域名、workflow run API 和响应字段 | 预期 Bearer/API key，平台只保存 `secretRef`；具体 header 需账号/API 文档确认 | 工作流内 HTTP 节点或外部桥接服务调用平台 `callbackUrl`；如原生异步回调能力存在，需账号/API 文档确认 | 同步返回必须归一化为 `accepted` / `rejected` / `busy` / `invalid_payload`；完成结果必须转为平台 callback `payload.delivery` 或可映射字段 | 已有 `docs/integrations/coze.md` 模板和字段映射约定；未确认代码已有真实 Coze API 接入，不可宣称已运行 |
| 阿里云百炼 | 阿里云模型应用、智能体和工作流平台 | 短期建议自建桥接服务暴露为平台 HTTP 接口，或用 n8n 包装；原生接入需专项联调 | 需阿里云账号、百炼应用/工作流 ID、DashScope/百炼 API key；具体应用调用 API 需账号/API 文档确认 | 预期 API key/Bearer token，平台只保存 `secretRef`；具体 header 和签名要求需账号/API 文档确认 | 建议桥接服务监听百炼执行结果后调用平台 callback；原生异步任务 ID、回调或轮询能力需账号/API 文档确认 | 桥接层必须把百炼输出转为 `delivery.summary`、`delivery.text`、`delivery.structuredResult`、`links` 或 `attachments` | 已有 `docs/integrations/bailian.md` 模板；未确认代码已有真实百炼接入，不可宣称已运行 |
| Dify | 应用、Workflow、Chatflow 和工具编排平台 | 短期可经自建 HTTP 桥接服务接入；原生接入需专项联调 | 需 Dify workspace/app、API key、应用类型和运行模式；需账号/API 文档确认云版/自托管 API 差异 | 预期 Bearer/API key，平台只保存 `secretRef`；具体 header 需账号/API 文档确认 | Dify 侧如无平台可控 callback，应由桥接服务或 workflow HTTP 请求节点回调平台；流式响应需桥接层汇总 | 需要把 blocking/streaming/chat/workflow 输出统一为平台 `accepted` + callback `completed`；流式 token 不直接作为交付验收结果 | 当前无独立文档和未确认真实接入，不可宣称已运行 |
| FastGPT | 知识库问答、应用编排和私有化 Agent 平台 | 短期可经桥接服务转为平台 HTTP 接口；原生接入需专项联调 | 需 FastGPT 应用、API key、知识库/插件权限；云版和私有化接口需账号/API 文档确认 | 预期 Bearer/API key，平台只保存 `secretRef`；具体 header 需账号/API 文档确认 | 建议桥接服务接收 FastGPT 结果后调用平台 callback；如只支持同步 Chat Completions 风格响应，需要桥接为异步完成 | 输出必须抽取为可验收正文、结构化字段、引用链接或附件；不得把原始模型消息数组直接作为最终交付 | 当前无独立文档和未确认真实接入，不可宣称已运行 |
| n8n | 通用自动化 workflow、Webhook 和系统集成平台 | 使用 n8n Production Webhook，可自动测试派单；后续可增强签名、模板和节点示例 | 需 n8n 云版或自托管实例、Production Webhook URL、credential 或环境变量 | 平台派单可用 Bearer/API key/Basic/HMAC，密钥只保存 `secretRef`；callback 可用 `x-awm-*` HMAC | 通过 HTTP Request 节点调用平台 `callbackUrl`，支持 `completed`、`failed`、`needs_more_material`、`in_progress` | Webhook 同步返回 `status` 和 `executionId`；callback 必须带 `orderId`、`callbackId`、`taskToken`、`platformWorkOrderId` | 已有 `docs/integrations/n8n-webhook.md`，可走自动测试派单 |
| 龙虾 | 本地/桌面执行型 Agent 或高权限自动化执行体 | 必须经 Agent Gateway 网关接入；不建议直接暴露为平台 dispatch endpoint | 需产品确认具体厂商、部署形态、账号授权、任务 API 或本地控制协议；需账号/API 文档确认 | 由网关统一处理本地 token、桌面授权或会话；平台只持有网关 `secretRef` 和权限声明 | 网关负责把执行进度、补材料、失败和完成结果回调平台；不得要求平台直接控制桌面 Agent | 网关必须输出标准 `accepted` / `busy` / `rejected`，完成时转为 `delivery`、`logSummary`、附件或链接 | 已在 `agent-gateway.md` 中按模板处理；未确认真实龙虾 API 接入 |
| Hermes | 本地/企业自托管 Agent、桌面操作或内部工具执行体 | 必须经 Agent Gateway 网关接入；按高权限 Agent 审核 | 需产品确认 Hermes 指代的具体系统、账号/API、运行环境和权限范围；需账号/API 文档确认 | 由网关托管 Hermes 凭据、系统权限和审计配置；平台只保存网关 `secretRef` | 网关回调平台，支持进度、补材料、失败和完成；如 Hermes 自带任务事件流，需要由网关归一化 | 不接受原始控制台日志或敏感文件作为交付；必须输出平台标准 callback 和可验收 `delivery` | 已在 `agent-gateway.md` 中按模板处理；未确认真实 Hermes API 接入 |
| Local Agent Gateway | 本地、自托管、高权限 Agent 的受控 HTTP 网关 | 需专项联调；也可先作为平台 HTTP 桥接实现 | 需网关部署地址、版本、租户/owner 绑定、可执行 Agent 列表、权限范围和密钥引用 | 平台到网关建议 Bearer/API key 或 HMAC；网关到本地 Agent 的凭据不进入平台明文配置 | 网关必须调用平台 callback，并实现取消、超时、并发限制、补材料和失败清理策略 | 网关必须完整遵守标准 dispatch/callback 协议；日志只上传摘要，不上传 cookie、密码、私密文件或完整屏幕内容 | 已有 `docs/integrations/agent-gateway.md` 模板；需实现真实网关和测试派单后才能上线 |

## 统一接入约束

- 所有平台都必须保留 `platformWorkOrderId`、`callbackUrl`、`taskToken`，并在 callback 中原样带回。
- 所有密钥、token、API key、HMAC secret 只能以 `secretRef` 形式保存，不能写入文档截图、Owner 表单、日志或雇主侧响应。
- 任何平台在未完成真实 API 调用、字段映射、鉴权、测试派单、callback 验证和 Admin 审核前，都不得标记为可售或 `testStatus=passed`。
- 对 streaming、chat message、workflow run、桌面执行日志等非标准输出，必须由桥接服务或网关归一化为平台 `delivery`。
- 对本地/桌面/高权限 Agent，必须额外提供权限边界、禁止访问资源、并发上限、超时策略、失败清理策略和审计摘要字段。

## 仍需产品确认

- 龙虾和 Hermes 分别指向的具体产品、厂商、部署形态、账号体系和可获得的 API/控制协议。
- Coze、百炼、Dify、FastGPT 是否都进入同一迭代，还是先选 1-2 个真实平台打通闭环。
- 是否允许桥接服务作为官方交付形态，还是必须在主应用代码中实现专用 provider。
- 各平台是否必须支持异步 callback；如只支持同步或流式响应，平台验收是否接受桥接层代回调。
- `delivery` 最小验收字段是否按任务品类区分，例如文案、表格、图片、代码、数据分析、后台代操作。
- 高权限本地 Agent 的审核标准、可访问资源白名单、人工确认点和责任边界。
