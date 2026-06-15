import type { OrderLifecycleSnapshot } from "@ai-worker-market/shared";
import type {
  callbackReceipts,
  dispatchExecutions,
  refundCases,
  settlementRecords
} from "./schema";
import { createPasswordHash } from "../services/auth/password";

type DispatchExecutionSeed = typeof dispatchExecutions.$inferInsert;
type CallbackReceiptSeed = typeof callbackReceipts.$inferInsert;
type RefundCaseSeed = typeof refundCases.$inferInsert;
type SettlementRecordSeed = typeof settlementRecords.$inferInsert;

export const seedNow = new Date("2026-05-26T08:00:00.000Z");
const demoPasswordHash = createPasswordHash("Demo@2026");

export const seedPlatformUsers = [
  {
    userId: "user-admin-001",
    displayName: "平台运营",
    phone: "13800000001",
    email: "ops@example.com",
    passwordHash: demoPasswordHash,
    role: "operator",
    status: "active"
  },
  {
    userId: "user-employer-001",
    displayName: "星野个护旗舰店",
    phone: "13800000002",
    email: "buyer@example.com",
    passwordHash: demoPasswordHash,
    role: "employer",
    status: "active"
  },
  {
    userId: "user-owner-official",
    displayName: "官方数字员工团队",
    phone: "13800000003",
    email: "official-owner@example.com",
    passwordHash: demoPasswordHash,
    role: "owner",
    status: "active"
  },
  {
    userId: "user-owner-invited-001",
    displayName: "邀约服务商 A",
    phone: "13800000004",
    email: "invited-owner@example.com",
    passwordHash: demoPasswordHash,
    role: "owner",
    status: "active"
  },
  {
    userId: "user-owner-review-001",
    displayName: "待审核服务商",
    phone: "13800000005",
    email: "review-owner@example.com",
    passwordHash: demoPasswordHash,
    role: "owner",
    status: "pending_review"
  }
];

export const seedDigitalWorkerOwners = [
  {
    ownerId: "official-owner",
    userId: "user-owner-official",
    displayName: "官方数字员工团队",
    source: "official",
    approvalStatus: "approved"
  },
  {
    ownerId: "invited-owner-001",
    userId: "user-owner-invited-001",
    displayName: "邀约服务商 A",
    source: "invited",
    approvalStatus: "approved"
  },
  {
    ownerId: "review-owner-001",
    userId: "user-owner-review-001",
    displayName: "待审核服务商",
    source: "invited",
    approvalStatus: "pending_review"
  }
];

export const seedDigitalWorkers = [
  {
    digitalWorkerId: "dw-official-copy-001",
    ownerId: "official-owner",
    name: "电商运营数字员工",
    serviceCategory: "ecommerce_copywriting",
    listingStatus: "listed",
    verificationStatus: "passed",
    workingHours: {
      timezone: "Asia/Shanghai",
      weeklyWindows: [
        { weekday: 1, startTime: "00:00", endTime: "23:59" },
        { weekday: 2, startTime: "00:00", endTime: "23:59" },
        { weekday: 3, startTime: "00:00", endTime: "23:59" },
        { weekday: 4, startTime: "00:00", endTime: "23:59" },
        { weekday: 5, startTime: "00:00", endTime: "23:59" },
        { weekday: 6, startTime: "00:00", endTime: "23:59" },
        { weekday: 7, startTime: "00:00", endTime: "23:59" }
      ]
    },
    capacity: {
      maxConcurrentTasks: 4,
      dailyTaskLimit: 30
    },
    adapterConfig: {
      provider: "platform_http",
      protocolVersion: "2026-05-31",
      dispatchUrl: "https://official.example/agents/copywriter/dispatch",
      callbackMode: "platform_callback",
      auth: { type: "platform_signature", keyId: "official-key" },
      testStatus: "passed",
      taskProductId: "product-detail-copy"
    }
  },
  {
    digitalWorkerId: "dw-official-sales-001",
    ownerId: "official-owner",
    name: "销售话术数字员工",
    serviceCategory: "sales_script",
    listingStatus: "listed",
    verificationStatus: "passed",
    workingHours: { timezone: "Asia/Shanghai", weeklyWindows: [{ weekday: 1, startTime: "00:00", endTime: "23:59" }] },
    capacity: { maxConcurrentTasks: 6, dailyTaskLimit: 50 },
    adapterConfig: {
      provider: "platform_http",
      protocolVersion: "2026-05-31",
      dispatchUrl: "https://official.example/agents/sales/dispatch",
      callbackMode: "platform_callback",
      auth: { type: "platform_signature", keyId: "official-key" },
      testStatus: "passed",
      taskProductId: "product-sales-script"
    }
  },
  {
    digitalWorkerId: "dw-official-consult-001",
    ownerId: "official-owner",
    name: "商务方案数字员工",
    serviceCategory: "business_proposal",
    listingStatus: "listed",
    verificationStatus: "passed",
    workingHours: { timezone: "Asia/Shanghai", weeklyWindows: [{ weekday: 1, startTime: "00:00", endTime: "23:59" }] },
    capacity: { maxConcurrentTasks: 3, dailyTaskLimit: 20 },
    adapterConfig: {
      provider: "platform_http",
      protocolVersion: "2026-05-31",
      dispatchUrl: "https://official.example/agents/proposal/dispatch",
      callbackMode: "platform_callback",
      auth: { type: "platform_signature", keyId: "official-key" },
      testStatus: "passed",
      taskProductId: "product-proposal"
    }
  },
  {
    digitalWorkerId: "dw-invited-redbook-001",
    ownerId: "invited-owner-001",
    name: "小红书种草数字员工",
    serviceCategory: "social_seed_content",
    listingStatus: "listed",
    verificationStatus: "passed",
    workingHours: { timezone: "Asia/Shanghai", weeklyWindows: [{ weekday: 1, startTime: "20:00", endTime: "23:59" }] },
    capacity: { maxConcurrentTasks: 2, dailyTaskLimit: 12 },
    adapterConfig: {
      provider: "platform_http",
      protocolVersion: "2026-05-31",
      dispatchUrl: "https://invited.example/agents/redbook/dispatch",
      callbackMode: "platform_callback",
      auth: { type: "api_key", headerName: "x-api-key", secretRef: "invited-redbook-key" },
      testStatus: "passed",
      taskProductId: "product-redbook-note"
    }
  },
  {
    digitalWorkerId: "dw-seed-pending-n8n-001",
    ownerId: "official-owner",
    name: "待测试 n8n 工作流数字员工",
    serviceCategory: "customer_service",
    listingStatus: "unlisted",
    verificationStatus: "pending",
    workingHours: { timezone: "Asia/Shanghai", weeklyWindows: [{ weekday: 1, startTime: "10:00", endTime: "18:00" }] },
    capacity: { maxConcurrentTasks: 2, dailyTaskLimit: 10 },
    adapterConfig: {
      provider: "webhook_n8n",
      protocolVersion: "2026-05-31",
      productionWebhookUrl: "https://n8n.example/webhook/customer-service",
      testWebhookUrl: "https://n8n.example/webhook-test/customer-service",
      callbackMode: "platform_callback",
      timeoutSeconds: 30,
      retryLimit: 2,
      basePriceCents: 9999,
      deliveryFormat: "structured",
      sampleDescription: "输出客服回复建议、风险提示和下一步跟进。",
      taskScopes: ["私域咨询", "售后跟进"],
      testStatus: "untested",
      testRunId: null,
      lastTestAt: null,
      lastTestError: null,
      status: "pending_platform_review",
      auth: { type: "platform_signature", keyId: "seed-n8n-test" }
    }
  },
  {
    digitalWorkerId: "dw-seed-adapter-failed-001",
    ownerId: "official-owner",
    name: "接入失败 HTTP 数字员工",
    serviceCategory: "sales_ops",
    listingStatus: "unlisted",
    verificationStatus: "needs_changes",
    workingHours: { timezone: "Asia/Shanghai", weeklyWindows: [{ weekday: 1, startTime: "09:00", endTime: "19:00" }] },
    capacity: { maxConcurrentTasks: 1, dailyTaskLimit: 6 },
    adapterConfig: {
      provider: "generic_http",
      protocolVersion: "2026-05-31",
      dispatchUrl: "https://agent.example/sales-ops/dispatch",
      callbackMode: "platform_callback",
      timeoutSeconds: 20,
      retryLimit: 1,
      basePriceCents: 12900,
      deliveryFormat: "structured",
      sampleDescription: "输出线索分层、跟进优先级和 CRM 备注。",
      taskScopes: ["线索分层", "CRM 备注"],
      testStatus: "failed",
      testRunId: "test-seed-adapter-failed-001",
      lastTestAt: "2026-05-26T08:10:00.000Z",
      lastTestError: "HTTP 502: upstream workflow unavailable",
      status: "adapter_failed",
      auth: { type: "platform_signature", keyId: "seed-http-failed" }
    }
  },
  {
    digitalWorkerId: "dw-seed-listed-tested-001",
    ownerId: "official-owner",
    name: "已测试上线客服数字员工",
    serviceCategory: "customer_service",
    listingStatus: "listed",
    verificationStatus: "passed",
    workingHours: { timezone: "Asia/Shanghai", weeklyWindows: [{ weekday: 1, startTime: "00:00", endTime: "23:59" }] },
    capacity: { maxConcurrentTasks: 5, dailyTaskLimit: 40 },
    adapterConfig: {
      provider: "generic_http",
      protocolVersion: "2026-05-31",
      dispatchUrl: "https://agent.example/customer-service/dispatch",
      callbackMode: "platform_callback",
      timeoutSeconds: 30,
      retryLimit: 2,
      basePriceCents: 9999,
      deliveryFormat: "structured",
      sampleDescription: "输出客服回复、风险提示和跟进标签。",
      taskScopes: ["私域咨询", "售后跟进", "标签整理"],
      testStatus: "passed",
      testRunId: "test-seed-listed-tested-001",
      lastTestAt: "2026-05-26T08:20:00.000Z",
      lastTestError: null,
      lastTestSummary: "测试派单已返回 accepted，并完成 callback token 校验。",
      lastTestExternalRunId: "run-test-seed-listed-001",
      taskProductId: "product-dw-seed-listed-tested-001",
      status: "approved",
      auth: { type: "platform_signature", keyId: "seed-http-listed" }
    }
  }
];

export const seedTaskProducts = [
  {
    taskProductId: "product-detail-copy",
    title: "商品详情页文案生成",
    taskType: "ecommerce_copywriting",
    basePriceCents: 3900,
    listingStatus: "listed",
    requirementSchema: {
      fields: ["product", "tone", "sellingPoints"]
    },
    deliverySchema: {
      format: "structured",
      requiredFields: ["summary", "copy"]
    }
  },
  {
    taskProductId: "product-title",
    title: "商品标题优化",
    taskType: "ecommerce_title",
    basePriceCents: 3900,
    listingStatus: "listed",
    requirementSchema: {
      fields: ["product", "tone", "sellingPoints"]
    },
    deliverySchema: {
      format: "structured",
      requiredFields: ["summary", "titles"]
    }
  },
  {
    taskProductId: "product-redbook-note",
    title: "小红书种草文",
    taskType: "social_seed_content",
    basePriceCents: 3900,
    listingStatus: "listed",
    requirementSchema: { fields: ["product", "audience", "sellingPoints"] },
    deliverySchema: { format: "structured", requiredFields: ["summary", "note"] }
  },
  {
    taskProductId: "product-sales-script",
    title: "销售跟进话术",
    taskType: "sales_script",
    basePriceCents: 2900,
    listingStatus: "listed",
    requirementSchema: { fields: ["customerType", "objection", "goal"] },
    deliverySchema: { format: "structured", requiredFields: ["summary", "script"] }
  },
  {
    taskProductId: "product-proposal",
    title: "项目报价方案",
    taskType: "business_proposal",
    basePriceCents: 19900,
    listingStatus: "listed",
    requirementSchema: { fields: ["clientNeed", "budget", "deadline"] },
    deliverySchema: { format: "structured", requiredFields: ["summary", "proposal"] }
  },
  {
    taskProductId: "product-dw-seed-listed-tested-001",
    title: "已测试上线客服数字员工",
    taskType: "customer_service",
    basePriceCents: 9999,
    listingStatus: "listed",
    requirementSchema: {
      fields: ["taskGoal", "resultRequirement", "referenceLink"],
      taskScopes: ["私域咨询", "售后跟进", "标签整理"]
    },
    deliverySchema: {
      format: "structured",
      requiredFields: ["summary", "result"]
    }
  }
];

export const seedOrderSnapshots: OrderLifecycleSnapshot[] = [
  {
    orderId: "order-seed-001",
    orderNo: "ORD-260526-1024",
    employerId: "user-employer-001",
    ownerId: "official-owner",
    digitalWorkerId: "dw-official-copy-001",
    externalRunId: "run-seed-001",
    taskProductId: "product-title",
    amountInCents: 3900,
    orderStatus: "in_progress",
    paymentStatus: "paid",
    workOrderStatus: "in_progress",
    qualityCheckStatus: "not_required",
    refundStatus: "none",
    aftersalesStatus: "not_started",
    settlementStatus: "not_settleable",
    deliveries: [],
    revisionRequests: [],
    refundCases: [],
    auditLogs: [],
    requirement: {
      id: "req-seed-001",
      submittedAt: "2026-05-26T07:30:00.000Z",
      fields: {
        product: "冻干猫粮",
        tone: "真实、清楚"
      }
    }
  },
  {
    orderId: "order-seed-002",
    orderNo: "ORD-260526-1019",
    employerId: "user-employer-001",
    ownerId: "invited-owner-001",
    digitalWorkerId: "dw-invited-redbook-001",
    externalRunId: "run-seed-002",
    taskProductId: "product-redbook-note",
    amountInCents: 3900,
    orderStatus: "delivered_to_platform",
    paymentStatus: "paid",
    workOrderStatus: "delivered",
    qualityCheckStatus: "pending",
    refundStatus: "none",
    aftersalesStatus: "not_started",
    settlementStatus: "not_settleable",
    deliveries: [{
      id: "delivery-seed-002",
      submittedAt: "2026-05-26T07:45:00.000Z",
      summary: "小红书种草文初稿已生成"
    }],
    revisionRequests: [],
    refundCases: [],
    auditLogs: []
  },
  {
    orderId: "order-seed-003",
    orderNo: "ORD-260526-0995",
    employerId: "user-employer-001",
    ownerId: "official-owner",
    digitalWorkerId: "dw-official-consult-001",
    externalRunId: "run-seed-003",
    taskProductId: "product-proposal",
    amountInCents: 19900,
    orderStatus: "refund_requested",
    paymentStatus: "paid",
    workOrderStatus: "delivered",
    qualityCheckStatus: "failed",
    refundStatus: "requested",
    aftersalesStatus: "active",
    settlementStatus: "blocked",
    deliveries: [],
    revisionRequests: [],
    refundCases: [{
      id: "refund-seed-003",
      requestedAt: "2026-05-26T07:55:00.000Z",
      reason: "交付范围与需求不一致",
      requestedAmountInCents: 19900,
      status: "requested"
    }],
    auditLogs: []
  }
];

export const seedDispatchExecutions: DispatchExecutionSeed[] = [
  {
    orderId: "order-seed-001",
    workOrderId: "wo-seed-001",
    taskToken: "task-token-seed-001",
    externalRunId: "run-seed-001",
    digitalWorkerId: "dw-official-copy-001",
    ownerId: "official-owner",
    deadlineAt: new Date("2026-05-26T08:30:00.000Z"),
    createdAt: new Date("2026-05-26T08:00:00.000Z"),
    acceptedAt: new Date("2026-05-26T08:01:00.000Z"),
    dispatchPayload: {
      platformWorkOrderId: "wo-seed-001",
      orderNo: "ORD-260526-1024",
      taskProductId: "product-title",
      taskProductType: "商品标题优化",
      requirementFields: {
        product: "冻干猫粮",
        tone: "真实、清楚"
      },
      deliverySchema: {
        format: "structured",
        requiredFields: ["summary"],
        instructions: "按任务商品要求回传可质检的结构化结果。"
      },
      deadlineAt: "2026-05-26T08:30:00.000Z",
      callbackUrl: "/api/agent-callbacks",
      taskToken: "task-token-seed-001"
    },
    adapterRequest: {
      provider: "platform_http",
      url: "https://official.example/agents/copywriter/dispatch",
      method: "POST",
      auth: { type: "platform_signature", keyId: "official-key" },
      body: {}
    }
  },
  {
    orderId: "order-seed-002",
    workOrderId: "wo-seed-002",
    taskToken: "task-token-seed-002",
    externalRunId: "run-seed-002",
    digitalWorkerId: "dw-invited-redbook-001",
    ownerId: "invited-owner-001",
    deadlineAt: new Date("2026-05-26T07:50:00.000Z"),
    createdAt: new Date("2026-05-26T07:15:00.000Z"),
    acceptedAt: new Date("2026-05-26T07:16:00.000Z"),
    dispatchPayload: {
      platformWorkOrderId: "wo-seed-002",
      orderNo: "ORD-260526-1019",
      taskProductId: "product-redbook-note",
      taskProductType: "小红书种草文",
      requirementFields: { product: "宠物猫粮", audience: "新手养猫人群" },
      deliverySchema: { format: "structured", requiredFields: ["summary"], instructions: "提交可质检种草文。" },
      deadlineAt: "2026-05-26T07:50:00.000Z",
      callbackUrl: "/api/agent-callbacks",
      taskToken: "task-token-seed-002"
    },
    adapterRequest: {
      provider: "platform_http",
      url: "https://invited.example/agents/redbook/dispatch",
      method: "POST",
      auth: { type: "api_key", headerName: "x-api-key", secretRef: "invited-redbook-key" },
      body: {}
    }
  },
  {
    orderId: "order-seed-003",
    workOrderId: "wo-seed-003",
    taskToken: "task-token-seed-003",
    externalRunId: "run-seed-003",
    digitalWorkerId: "dw-official-consult-001",
    ownerId: "official-owner",
    deadlineAt: new Date("2026-05-26T07:20:00.000Z"),
    createdAt: new Date("2026-05-26T06:40:00.000Z"),
    acceptedAt: new Date("2026-05-26T06:41:00.000Z"),
    dispatchPayload: {
      platformWorkOrderId: "wo-seed-003",
      orderNo: "ORD-260526-0995",
      taskProductId: "product-proposal",
      taskProductType: "项目报价方案",
      requirementFields: { clientNeed: "AI 视频生成系统", budget: "10 万内" },
      deliverySchema: { format: "structured", requiredFields: ["summary"], instructions: "提交方案摘要和报价区间。" },
      deadlineAt: "2026-05-26T07:20:00.000Z",
      callbackUrl: "/api/agent-callbacks",
      taskToken: "task-token-seed-003"
    },
    adapterRequest: {
      provider: "platform_http",
      url: "https://official.example/agents/proposal/dispatch",
      method: "POST",
      auth: { type: "platform_signature", keyId: "official-key" },
      body: {}
    }
  }
];

export const seedPaymentRecords = [
  {
    paymentId: "pay-seed-001",
    orderId: "order-seed-001",
    provider: "mock",
    providerTradeNo: "mock-pay-seed-001",
    amountInCents: 3900,
    status: "paid",
    paidAt: new Date("2026-05-26T07:20:00.000Z")
  },
  {
    paymentId: "pay-seed-002",
    orderId: "order-seed-002",
    provider: "mock",
    providerTradeNo: "mock-pay-seed-002",
    amountInCents: 3900,
    status: "paid",
    paidAt: new Date("2026-05-26T07:12:00.000Z")
  },
  {
    paymentId: "pay-seed-003",
    orderId: "order-seed-003",
    provider: "mock",
    providerTradeNo: "mock-pay-seed-003",
    amountInCents: 19900,
    status: "paid",
    paidAt: new Date("2026-05-26T06:38:00.000Z")
  }
];

export const seedCallbackReceipts: CallbackReceiptSeed[] = [
  {
    orderId: "order-seed-002",
    callbackId: "callback-seed-002",
    payload: {
      platformWorkOrderId: "wo-seed-002",
      externalRunId: "run-seed-002",
      status: "completed",
      delivery: {
        summary: "已生成小红书种草正文初稿，并附 3 个标题方向。",
        structuredResult: {
          titles: ["猫粮换新怎么选", "新手养猫囤粮清单", "这款冻干猫粮适合谁"],
          noteLength: "约 800 字"
        }
      },
      logSummary: "数字员工完成正文、标题和话题标签输出。",
      completedAt: "2026-05-26T07:45:00.000Z"
    },
    receivedAt: new Date("2026-05-26T07:45:10.000Z"),
    status: "applied",
    failureReason: null,
    appliedAt: new Date("2026-05-26T07:45:12.000Z")
  },
  {
    orderId: "order-seed-003",
    callbackId: "callback-seed-003",
    payload: {
      platformWorkOrderId: "wo-seed-003",
      externalRunId: "run-seed-003",
      status: "completed",
      delivery: {
        summary: "已提交项目报价方案摘要，但范围拆解缺少交付边界。",
        structuredResult: {
          proposalSections: ["需求理解", "功能拆分", "报价区间"],
          missing: "未明确交付验收节点"
        }
      },
      logSummary: "系统完成报价初稿，平台质检发现交付范围不完整。",
      completedAt: "2026-05-26T07:18:00.000Z"
    },
    receivedAt: new Date("2026-05-26T07:18:10.000Z"),
    status: "applied",
    failureReason: null,
    appliedAt: new Date("2026-05-26T07:18:12.000Z")
  }
];

export const seedRefundCases: RefundCaseSeed[] = [
  {
    refundCaseId: "refund-case-seed-003",
    orderId: "order-seed-003",
    requestedByUserId: "user-employer-001",
    requestedAmountCents: 19900,
    approvedAmountCents: null,
    status: "requested",
    reason: "交付范围与需求不一致，要求平台介入。",
    evidence: [
      { id: "evidence-seed-003", name: "需求对照说明.pdf", sizeInBytes: 128000 }
    ],
    createdAt: new Date("2026-05-26T07:55:00.000Z"),
    updatedAt: new Date("2026-05-26T07:55:00.000Z")
  }
];

export const seedSettlementRecords: SettlementRecordSeed[] = [
  {
    settlementId: "settlement-seed-001",
    orderId: "order-seed-001",
    ownerId: "official-owner",
    grossAmountCents: 3900,
    refundAmountCents: 0,
    platformFeeCents: 390,
    ownerIncomeCents: 3510,
    status: "not_settleable",
    blockedReason: "订单仍在履约中",
    settledAt: null
  },
  {
    settlementId: "settlement-seed-002",
    orderId: "order-seed-002",
    ownerId: "invited-owner-001",
    grossAmountCents: 3900,
    refundAmountCents: 0,
    platformFeeCents: 390,
    ownerIncomeCents: 3510,
    status: "not_settleable",
    blockedReason: "等待平台质检和雇主验收",
    settledAt: null
  },
  {
    settlementId: "settlement-seed-003",
    orderId: "order-seed-003",
    ownerId: "official-owner",
    grossAmountCents: 19900,
    refundAmountCents: 0,
    platformFeeCents: 1990,
    ownerIncomeCents: 17910,
    status: "blocked",
    blockedReason: "退款申请处理中",
    settledAt: null
  }
];

export const seedAuditLogEntries = [
  {
    auditLogId: "audit-seed-001",
    orderId: "order-seed-001",
    actorUserId: "user-admin-001",
    actorRole: "operator",
    action: "seed_order",
    beforeState: null,
    afterState: { orderStatus: "in_progress" },
    reason: "阶段 0 官方数字员工内测种子数据"
  },
  {
    auditLogId: "audit-seed-002",
    orderId: "order-seed-002",
    actorUserId: "system",
    actorRole: "system",
    action: "callback_applied",
    beforeState: { qualityCheckStatus: "not_required" },
    afterState: { qualityCheckStatus: "pending" },
    reason: "数字员工回调已应用，进入平台质检"
  },
  {
    auditLogId: "audit-seed-003",
    orderId: "order-seed-003",
    actorUserId: "user-employer-001",
    actorRole: "employer",
    action: "refund_requested",
    beforeState: { refundStatus: "none" },
    afterState: { refundStatus: "requested" },
    reason: "雇主申请退款，平台待处理"
  }
];
