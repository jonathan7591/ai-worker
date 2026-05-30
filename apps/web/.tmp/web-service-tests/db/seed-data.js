"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedAuditLogEntries = exports.seedPaymentRecords = exports.seedDispatchExecutions = exports.seedOrderSnapshots = exports.seedTaskProducts = exports.seedDigitalWorkers = exports.seedDigitalWorkerOwners = exports.seedPlatformUsers = exports.seedNow = void 0;
exports.seedNow = new Date("2026-05-26T08:00:00.000Z");
exports.seedPlatformUsers = [
    {
        userId: "user-admin-001",
        displayName: "平台运营",
        phone: "13800000001",
        email: "ops@example.com",
        role: "operator",
        status: "active"
    },
    {
        userId: "user-employer-001",
        displayName: "星野个护旗舰店",
        phone: "13800000002",
        email: "buyer@example.com",
        role: "employer",
        status: "active"
    },
    {
        userId: "user-owner-official",
        displayName: "官方数字员工团队",
        phone: "13800000003",
        email: "official-owner@example.com",
        role: "owner",
        status: "active"
    },
    {
        userId: "user-owner-invited-001",
        displayName: "邀约服务商 A",
        phone: "13800000004",
        email: "invited-owner@example.com",
        role: "owner",
        status: "active"
    },
    {
        userId: "user-owner-review-001",
        displayName: "待审核服务商",
        phone: "13800000005",
        email: "review-owner@example.com",
        role: "owner",
        status: "pending_review"
    }
];
exports.seedDigitalWorkerOwners = [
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
exports.seedDigitalWorkers = [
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
            dispatchUrl: "https://official.example/agents/copywriter/dispatch",
            callbackMode: "platform_callback",
            auth: { type: "platform_signature", keyId: "official-key" }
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
            dispatchUrl: "https://official.example/agents/sales/dispatch",
            callbackMode: "platform_callback",
            auth: { type: "platform_signature", keyId: "official-key" }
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
            dispatchUrl: "https://official.example/agents/proposal/dispatch",
            callbackMode: "platform_callback",
            auth: { type: "platform_signature", keyId: "official-key" }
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
            dispatchUrl: "https://invited.example/agents/redbook/dispatch",
            callbackMode: "platform_callback",
            auth: { type: "api_key", headerName: "x-api-key", secretRef: "invited-redbook-key" }
        }
    }
];
exports.seedTaskProducts = [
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
    }
];
exports.seedOrderSnapshots = [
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
                summary: "已回传小红书种草文初稿"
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
exports.seedDispatchExecutions = [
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
exports.seedPaymentRecords = [
    {
        paymentId: "pay-seed-001",
        orderId: "order-seed-001",
        provider: "mock",
        providerTradeNo: "mock-pay-seed-001",
        amountInCents: 3900,
        status: "paid",
        paidAt: new Date("2026-05-26T07:20:00.000Z")
    }
];
exports.seedAuditLogEntries = [
    {
        auditLogId: "audit-seed-001",
        orderId: "order-seed-001",
        actorUserId: "user-admin-001",
        actorRole: "operator",
        action: "seed_order",
        beforeState: null,
        afterState: { orderStatus: "in_progress" },
        reason: "阶段 0 官方数字员工内测种子数据"
    }
];
