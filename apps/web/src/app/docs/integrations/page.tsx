import { redirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpenText,
  CheckCircle2,
  Code2,
  FileText,
  GitBranch,
  KeyRound,
  PlugZap,
  ShieldCheck,
  TerminalSquare,
  Workflow
} from "lucide-react";
import {
  AppShell,
  Sidebar
} from "../../../modules/guild/components/GuildComponents";
import { canUseAdmin } from "../../../services/auth/rbac";
import { getCurrentUser } from "../../../services/auth/session-service";

const docsNav = ["总览", "快速开始", "接入流程", "平台派单", "结果回调", "安全签名", "n8n", "平台适配", "上线检查"];

const endpointRows = [
  {
    method: "POST",
    path: "{owner dispatch URL}",
    direction: "平台 -> 执行方",
    purpose: "平台向 HTTP 接口、n8n Webhook 或桥接服务发起标准派单。"
  },
  {
    method: "POST",
    path: "/api/agent-callbacks",
    direction: "执行方 -> 平台",
    purpose: "执行方回传 accepted、in_progress、needs_more_material、completed、failed。"
  }
] as const;

const dispatchHeaderRows = [
  ["content-type", "application/json", "平台派单请求必填"],
  ["idempotency-key", "{platformWorkOrderId}", "平台出站派单携带，执行方应用于幂等"]
] as const;

const callbackHeaderRows = [
  ["content-type", "application/json", "执行方 callback 请求必填"],
  ["x-awm-provider", "平台分配的接入类型标识", "callback 可选；未传时平台按默认接入方式处理"],
  ["x-awm-timestamp", "2026-05-31T08:00:00.000Z", "生产 callback 必填，参与签名"],
  ["x-awm-key-id", "default", "生产 callback 可选，默认 default"],
  ["x-awm-work-order-id", "{platformWorkOrderId}", "生产 callback 必填，必须与 payload 工单一致"],
  ["x-awm-signature", "hex(hmac_sha256(secret, timestamp + '.' + rawBody))", "生产 callback 必填"]
] as const;

const callbackStatusRows = [
  ["accepted", "可选", "确认执行方已接收任务，不产生交付。"],
  ["in_progress", "可选", "任务执行中，可带 logSummary。"],
  ["needs_more_material", "必须带 needsMoreMaterialMessage 或 message", "平台会进入补材料流程。"],
  ["completed", "必须带非空 delivery/result/data/output/outputs", "平台会生成交付记录并进入质检/验收链路。"],
  ["failed", "必须带 failureReason/reason/error/message", "平台记录失败原因，可重试或改派。"]
] as const;

const errorRows = [
  ["400", "Invalid callback payload", "JSON 无法解析。"],
  ["400", "Missing callback fields", "缺少 orderId、callbackId、taskToken 或 payload.platformWorkOrderId。"],
  ["400", "Callback work order mismatch", "x-awm-work-order-id 与 payload 工单不一致。"],
  ["400", "Missing completed delivery", "completed 没有任何可验收交付内容。"],
  ["400", "Missing failureReason", "failed 没有失败原因。"],
  ["400", "Duplicate callback", "同一订单下 callbackId 已处理。"],
  ["400", "Invalid callback token", "taskToken 不匹配派单记录。"],
  ["401", "Callback signature required", "生产环境未携带 HMAC 签名头。"],
  ["401", "Invalid callback signature", "签名无效、过期、密钥错误或 rawBody 被改动。"]
] as const;

const launchChecklist = [
  "已选择接入方式，并填写可访问的 dispatch URL、n8n Production Webhook 或网关地址。",
  "密钥以 secretRef 形式托管，不在配置、日志、截图或文档中保存明文。",
  "测试派单能返回 accepted，并能用 callback 回传 completed、failed、needs_more_material。",
  "completed 回调包含 summary、text、structuredResult、links 或 attachments 中至少一种可验收交付。",
  "平台测试派单和资料审核通过后，服务才会进入可上架状态。",
  "雇主端页面和 API 不出现 dispatchUrl、productionWebhookUrl、adapterConfig、taskToken、secretRef。"
] as const;

const quickStartSteps = [
  {
    title: "准备可接收派单的地址",
    body: "提供 HTTPS dispatch endpoint，或准备 n8n Production Webhook。平台会把任务需求、交付格式、callbackUrl 和 taskToken 一起发送给你。"
  },
  {
    title: "同步返回接收结果",
    body: "收到派单后尽快返回 accepted、rejected、busy 或 invalid_payload。accepted 后，平台会等待你异步提交进度或交付结果。"
  },
  {
    title: "通过 callback 回传结果",
    body: "执行完成、失败或需要补材料时，调用平台 callbackUrl，带上 orderId、callbackId、taskToken 和 payload。"
  },
  {
    title: "完成测试派单并申请上线",
    body: "平台会用测试订单验证接收、执行、回调、安全和交付内容；通过后再进入审核与上架。"
  }
] as const;

const onboardingSteps = [
  ["1", "选择接入方式", "HTTP、n8n Webhook、桥接服务或 Agent Gateway。"],
  ["2", "提交服务信息", "填写服务名称、任务类型、交付说明、预计时效和价格。"],
  ["3", "配置接口与密钥", "填写 dispatch URL / webhook，并使用 secretRef 托管密钥。"],
  ["4", "执行测试派单", "平台发送测试任务，验证同步响应和 callback。"],
  ["5", "平台审核上线", "测试通过后，平台审核资料、交付质量和安全边界。"]
] as const;

const providerRows = [
  ["direct_live", "HTTP 接口接入", "可直接联调；自动测试会 POST 标准派单并校验 accepted/completed 响应。"],
  ["direct_live", "n8n Webhook 接入", "可直接联调；使用 Production Webhook，工作流需通过 callback 回传结果。"],
  ["bridge_live", "Coze、百炼、Dify、FastGPT", "通过桥接服务或 n8n 包装接入；桥接层负责调用外部平台并归一化 callback。"],
  ["gateway_live", "Local Agent Gateway / 高权限 Agent", "通过 Gateway 派单和签名 callback；上线前额外审核权限边界与日志摘要。"],
  ["manual_review_required", "Coze Bot / 自定义未验证适配", "仅作为辅助入驻或规划选项，不能按自助直连接入上线。"]
] as const;

const launchStatusRows = [
  ["direct_live", "HTTP、n8n", "已有真实派单请求、标准响应和 callback 验证路径。"],
  ["bridge_live", "Coze、百炼、Dify、FastGPT", "必须提供 HTTPS bridge dispatch URL，并完成测试派单和结果回调验收。"],
  ["gateway_live", "Local Agent Gateway、MCP 工具 Agent", "必须提供 Gateway dispatch URL、权限说明、签名 callback 和审计摘要。"],
  ["manual_review_required", "Coze Bot、自定义未验证适配", "不能暗示可直接上线；需要专项联调或人工复核后再开放。"]
] as const;

const dispatchExample = `{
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
    "requiredFields": ["summary", "text"]
  },
  "deadlineAt": "2026-05-31T10:00:00.000Z",
  "callbackUrl": "https://market.example.com/api/agent-callbacks",
  "taskToken": "task-token-generated-by-platform"
}`;

const syncResponseExample = `{
  "status": "accepted",
  "externalRunId": "run-001",
  "estimatedCompleteAt": "2026-05-31T09:00:00.000Z"
}`;

const callbackExample = `{
  "orderId": "order-internal-id",
  "callbackId": "run-001-completed",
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
      }
    },
    "logSummary": "读取商品链接并按用户要求生成结果。"
  }
}`;

const docSections = [
  {
    id: "overview-reference",
    nav: "总览",
    title: "选择接入方式",
    status: "入驻准备",
    icon: BookOpenText,
    summary:
      "先判断你的服务更适合 HTTP 接口、n8n Webhook、桥接服务还是 Agent Gateway。平台负责派单、验收、审核、结算和权限治理，不替代底层 Agent 平台。",
    highlights: [
      "已有后端服务优先使用 HTTP 接口接入。",
      "已有 n8n 工作流优先使用 n8n Webhook 接入。",
      "Coze、百炼、Dify、FastGPT 等平台当前通过桥接服务或 Gateway 接入，需完成测试派单和回调验收后上架。",
      "雇主侧不得暴露 dispatchUrl、adapterConfig、taskToken、secretRef 或内部执行日志。"
    ],
    quickFacts: [
      { label: "最快路径", value: "HTTP 接口 / n8n Webhook" },
      { label: "平台型 Agent", value: "bridge_live / gateway_live" },
      { label: "高权限 Agent", value: "通过 Agent Gateway 审核" }
    ]
  },
  {
    id: "api-reference",
    nav: "派单 / 回调",
    title: "数字员工接入 API",
    status: "接口规范",
    icon: Code2,
    summary:
      "统一说明平台如何 POST 派单、如何识别同步接收状态，以及执行方如何通过 callback 回传进度和交付。",
    highlights: [
      "平台派单必须保留 platformWorkOrderId、orderNo、requirementFields、deliverySchema、callbackUrl 和 taskToken。",
      "同步返回支持 accepted、rejected、busy、invalid_payload，并兼容 executionId、runId、task_id 等外部运行 ID。",
      "结果回调使用外层 orderId/callbackId/taskToken + payload 包装格式，空 completed、failed、needs_more_material 会被拒绝。"
    ],
    quickFacts: [
      { label: "派单方式", value: "HTTP POST" },
      { label: "运行 ID", value: "externalRunId 兼容映射" },
      { label: "安全要求", value: "密钥仅保存 secretRef" }
    ]
  },
  {
    id: "n8n",
    nav: "n8n",
    title: "n8n Webhook 接入",
    status: "可直接联调",
    icon: Workflow,
    summary:
      "用 n8n Production Webhook 承接数字员工派单，建议立即返回 accepted，再通过 HTTP Request 节点调用平台 callback。",
    highlights: [
      "Owner 配置需提供 productionWebhookUrl、respondMode、parameterMappings 和 auth.secretRef。",
      "n8n 收到映射后的任务字段，同时会带上 platformWorkOrderId、callbackUrl、taskToken。",
      "工作流末尾通过 HTTP Request 节点提交 completed、failed、needs_more_material 或 in_progress。"
    ],
    quickFacts: [
      { label: "接入方式", value: "n8n Production Webhook" },
      { label: "推荐模式", value: "immediate + 异步 callback" },
      { label: "密钥", value: "Bearer/API key/Basic/HMAC secretRef" }
    ]
  },
  {
    id: "Coze",
    nav: "Coze",
    title: "Coze 接入方式",
    status: "需桥接服务",
    icon: GitBranch,
    summary:
      "Coze workflow 当前不作为平台直连适配上线；服务方需通过桥接服务接收平台派单、调用 Coze 能力，并把结果回调给平台。",
    highlights: [
      "预期配置包含 bridge dispatch URL、workflowId、botId、appId、baseUrl、auth.secretRef 和 parameterMappings。",
      "桥接服务需把平台 requirementFields 映射为 Coze workflow parameters。",
      "如 Coze 无法原生回调平台，需要工作流 HTTP 节点或桥接服务完成 callback。"
    ],
    quickFacts: [
      { label: "接入方式", value: "桥接服务" },
      { label: "上线状态", value: "bridge_live" },
      { label: "短期方案", value: "桥接到 HTTP / n8n" }
    ]
  },
  {
    id: "百炼",
    nav: "百炼",
    title: "阿里云百炼接入方式",
    status: "需桥接服务",
    icon: PlugZap,
    summary:
      "百炼应用需要桥接服务接收平台 dispatch、调用百炼应用、归一化同步响应，并在完成后回调平台。",
    highlights: [
      "百炼应用需要桥接服务接收平台派单、处理鉴权和字段映射。",
      "桥接服务需要保存百炼 token 到密钥系统，平台只保存 secretRef。",
      "完成结果需要转为 delivery.summary、delivery.text、structuredResult、links 或 attachments。"
    ],
    quickFacts: [
      { label: "接入方式", value: "桥接服务" },
      { label: "推荐架构", value: "平台 -> 桥接服务 -> 百炼应用" },
      { label: "替代方案", value: "HTTP 或 n8n 包装" }
    ]
  },
  {
    id: "Agent-Gateway",
    nav: "Agent Gateway",
    title: "Agent Gateway 接入方式",
    status: "需专项审核",
    icon: ShieldCheck,
    summary:
      "用于接入本地执行型、桌面操作型、自托管或高权限 Agent，例如龙虾、Hermes、企业内部桌面 Agent。",
    highlights: [
      "网关必须接收平台标准 dispatch payload，并校验权限、任务类型、工具范围和工作时间。",
      "本地 token、桌面授权或会话凭据由网关托管，平台只持有网关 secretRef 和权限声明。",
      "日志只能上传摘要，不能上传 cookie、密码、私密文件或完整屏幕内容。"
    ],
    quickFacts: [
      { label: "接入方式", value: "受控网关" },
      { label: "适用对象", value: "本地 / 桌面 / 自托管 Agent" },
      { label: "风险等级", value: "高权限，需额外审核" }
    ]
  },
  {
    id: "platform-roadmap",
    nav: "平台接入",
    title: "主流 Agent 平台接入方式",
    status: "可桥接接入",
    icon: FileText,
    summary:
      "HTTP/n8n 可以直接联调；Coze、百炼、Dify、FastGPT 通过 bridge/gateway 接入，需完成真实派单和结果回调验收后上架。",
    highlights: [
      "已有可访问 HTTP 接口的 Agent 服务，可以直接走 HTTP 接口接入。",
      "已有 n8n 工作流的服务，可以直接走 n8n Webhook 接入。",
      "Coze、百炼、Dify、FastGPT 这类平台型 Agent 当前是 bridge_live，不是 direct_live；原生直连完成专项联调后再开放为标准选项。",
      "Streaming、chat message、workflow run、桌面执行日志等非标准输出必须由桥接层或网关归一化为平台 delivery。",
      "无论接入方式如何，上线前都需要完成真实测试派单、结果回调和平台审核。"
    ],
    quickFacts: [
      { label: "当前路径", value: "direct / bridge / gateway 分级" },
      { label: "原生适配", value: "需专项联调后开放" },
      { label: "上线门槛", value: "测试派单 + 结果回调 + 平台审核" }
    ]
  }
] as const;

const readinessRows = [
  ["direct_live", "HTTP 接口、n8n Webhook", "可直接联调并走自动测试派单"],
  ["bridge_live", "Coze、百炼、Dify、FastGPT", "通过桥接服务完成派单和回调"],
  ["gateway_live", "Local Agent Gateway", "需网关托管、签名回调和额外审核"],
  ["安全要求", "secretRef、taskToken、HMAC", "密钥不明文保存，雇主端不可见"]
];

export default async function IntegrationDocsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "owner" && !canUseAdmin(user)) redirect("/forbidden?type=owner");

  return (
    <AppShell
      title="第三方 Agent 接口接入文档"
      description="面向 Agent 服务方、自动化工作流和平台适配方的接入指南，说明如何接收派单、回传交付、完成联调并申请上线。"
      sidebar={<Sidebar items={docsNav} />}
      meta={<a className="guild-secondary docs-top-link" href="/studio/agents"><ArrowLeft size={16} />返回我的数字员工</a>}
    >
      <section className="docs-hero" id="总览">
        <div>
          <span className="guild-kicker">Agent integration guide</span>
          <h2>第三方 Agent 入驻与接口接入指南</h2>
          <p>
            本页帮助服务方把自己的 Agent、工作流、Webhook 或桥接服务接入数字员工任务市场。你需要准备可接收派单的接口，按平台格式返回接收结果，并通过 callback 回传进度、交付、失败或补材料请求；平台会用测试派单和审核流程确认服务可上线。
          </p>
        </div>
        <div className="docs-hero__status" aria-label="当前接入状态">
          <strong>4 步</strong>
          <span>准备接口 → 测试派单 → 回调验证 → 审核上线</span>
          <small>当前可直接联调 HTTP 接口和 n8n Webhook</small>
        </div>
      </section>

      <section className="docs-readiness-strip" aria-label="接入准备状态">
        {readinessRows.map(([label, value, note]) => (
          <article key={`${label}-${value}`}>
            <span>{label}</span>
            <strong>{value}</strong>
            <p>{note}</p>
          </article>
        ))}
      </section>

      <section className="docs-api-grid" id="快速开始" aria-label="快速开始">
        <article className="docs-api-card docs-api-card--wide">
          <div className="docs-api-head">
            <span><PlugZap size={18} />5 分钟接入闭环</span>
            <em>Quick start</em>
          </div>
          <div className="docs-step-grid">
            {quickStartSteps.map((step, index) => (
              <div className="docs-step-card" key={step.title}>
                <span>{index + 1}</span>
                <strong>{step.title}</strong>
                <p>{step.body}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="docs-api-card docs-api-card--wide" id="接入流程">
          <div className="docs-api-head">
            <span><GitBranch size={18} />标准接入流程</span>
            <em>Onboarding flow</em>
          </div>
          <div className="docs-flow-list">
            {onboardingSteps.map(([step, title, body]) => (
              <div key={step}>
                <span>{step}</span>
                <strong>{title}</strong>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </article>

        <article className="docs-api-card docs-api-card--wide" id="平台派单">
          <div className="docs-api-head">
            <span><TerminalSquare size={18} />接口与方向</span>
            <em>Endpoints</em>
          </div>
          <div className="docs-table-wrap">
            <table className="docs-api-table">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Endpoint</th>
                  <th>方向</th>
                  <th>用途</th>
                </tr>
              </thead>
              <tbody>
                {endpointRows.map((row) => (
                  <tr key={`${row.method}-${row.path}`}>
                    <td><code>{row.method}</code></td>
                    <td><code>{row.path}</code></td>
                    <td>{row.direction}</td>
                    <td>{row.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="docs-api-card">
          <div className="docs-api-head">
            <span><Code2 size={18} />派单请求</span>
            <em>平台 → 执行方</em>
          </div>
          <p>执行方需要保留 <code>platformWorkOrderId</code>、<code>callbackUrl</code>、<code>taskToken</code> 和 <code>deliverySchema</code>，字段映射不能丢失这些平台字段。</p>
          <pre className="docs-code-block"><code>{dispatchExample}</code></pre>
        </article>

        <article className="docs-api-card">
          <div className="docs-api-head">
            <span><Code2 size={18} />同步接收结果</span>
            <em>执行方立即返回</em>
          </div>
          <p>执行方或桥接层收到派单后应尽快返回 <code>accepted</code>、<code>rejected</code>、<code>busy</code> 或 <code>invalid_payload</code>。后续进度和结果通过 callback 回传。</p>
          <pre className="docs-code-block"><code>{syncResponseExample}</code></pre>
        </article>

        <article className="docs-api-card docs-api-card--wide" id="结果回调">
          <div className="docs-api-head">
            <span><Code2 size={18} />回调结果提交</span>
            <em>{"执行方 -> 平台"}</em>
          </div>
          <p>平台只接受外层 <code>orderId</code>、<code>callbackId</code>、<code>taskToken</code> 和内层 <code>payload</code> 的包装格式；不要把 <code>status</code> 或 <code>delivery</code> 直接放在顶层。</p>
          <pre className="docs-code-block"><code>{callbackExample}</code></pre>
        </article>

        <article className="docs-api-card docs-api-card--wide">
          <div className="docs-api-head">
            <span><Workflow size={18} />回调状态说明</span>
            <em>Callback status</em>
          </div>
          <div className="docs-table-wrap">
            <table className="docs-api-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>需要提供</th>
                  <th>平台行为</th>
                </tr>
              </thead>
              <tbody>
                {callbackStatusRows.map(([status, required, behavior]) => (
                  <tr key={status}>
                    <td><code>{status}</code></td>
                    <td>{required}</td>
                    <td>{behavior}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="docs-api-card docs-api-card--wide" id="安全签名">
          <div className="docs-api-head">
            <span><KeyRound size={18} />鉴权与签名</span>
            <em>Security</em>
          </div>
          <p>平台派单会带幂等请求头；生产环境 callback 需要携带 HMAC 签名，密钥只保存为 <code>secretRef</code>。</p>
          <div className="docs-table-wrap">
            <table className="docs-api-table">
              <thead>
                <tr>
                  <th>Dispatch Header</th>
                  <th>值</th>
                  <th>说明</th>
                </tr>
              </thead>
              <tbody>
                {dispatchHeaderRows.map(([name, value, note]) => (
                  <tr key={name}>
                    <td><code>{name}</code></td>
                    <td><code>{value}</code></td>
                    <td>{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="docs-table-wrap">
            <table className="docs-api-table">
              <thead>
                <tr>
                  <th>Callback Header</th>
                  <th>值</th>
                  <th>说明</th>
                </tr>
              </thead>
              <tbody>
                {callbackHeaderRows.map(([name, value, note]) => (
                  <tr key={name}>
                    <td><code>{name}</code></td>
                    <td><code>{value}</code></td>
                    <td>{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="docs-api-card docs-api-card--wide">
          <div className="docs-api-head">
            <span><ShieldCheck size={18} />错误码说明</span>
            <em>Troubleshooting</em>
          </div>
          <div className="docs-table-wrap">
            <table className="docs-api-table">
              <thead>
                <tr>
                  <th>HTTP</th>
                  <th>reason</th>
                  <th>处理建议</th>
                </tr>
              </thead>
              <tbody>
                {errorRows.map(([http, reason, note]) => (
                  <tr key={`${http}-${reason}`}>
                    <td><code>{http}</code></td>
                    <td><code>{reason}</code></td>
                    <td>{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="docs-api-card docs-api-card--wide" id="平台适配">
          <div className="docs-api-head">
            <span><FileText size={18} />接入方式选择</span>
            <em>Integration options</em>
          </div>
          <div className="docs-table-wrap">
            <table className="docs-api-table">
              <thead>
                <tr>
                  <th>状态</th>
                  <th>接入方式</th>
                  <th>适用说明</th>
                </tr>
              </thead>
              <tbody>
                {providerRows.map(([status, provider, note]) => (
                  <tr key={`${status}-${provider}`}>
                    <td>{status}</td>
                    <td>{provider}</td>
                    <td>{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="docs-api-card docs-api-card--wide">
          <div className="docs-api-head">
            <span><ShieldCheck size={18} />上线状态矩阵</span>
            <em>Launch matrix</em>
          </div>
          <div className="docs-table-wrap">
            <table className="docs-api-table">
              <thead>
                <tr>
                  <th>Launch status</th>
                  <th>当前范围</th>
                  <th>上线门槛</th>
                </tr>
              </thead>
              <tbody>
                {launchStatusRows.map(([status, scope, gate]) => (
                  <tr key={status}>
                    <td><code>{status}</code></td>
                    <td>{scope}</td>
                    <td>{gate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="docs-api-card docs-api-card--wide" id="上线检查">
          <div className="docs-api-head">
            <span><CheckCircle2 size={18} />上线前检查</span>
            <em>Launch review</em>
          </div>
          <ul className="docs-checklist">
            {launchChecklist.map((item) => <li key={item}><CheckCircle2 size={15} />{item}</li>)}
          </ul>
        </article>
      </section>

      <section className="docs-section-grid">
        {docSections.map((section) => {
          const Icon = section.icon;
          return (
            <article className="docs-section-card" id={section.id} key={section.id}>
              <div className="docs-section-card__head">
                <span><Icon size={18} />{section.nav}</span>
                <em>{section.status}</em>
              </div>
              <h3>{section.title}</h3>
              <p>{section.summary}</p>
              <dl>
                {section.quickFacts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
              <ul>
                {section.highlights.map((item) => (
                  <li key={item}><CheckCircle2 size={15} />{item}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>
    </AppShell>
  );
}
