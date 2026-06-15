import { desc, eq } from "drizzle-orm";
import {
  isAdapterTestPassed,
  isAutomaticallyTestableAdapterProvider,
  normalizeAdapterProvider,
  normalizePlatformAdapterConfig
} from "@ai-worker-market/shared";
import {
  auditLogEntries,
  digitalWorkers,
  taskProducts
} from "../../db/schema";
import { getSharedDrizzleDb } from "../../db/mysql";
import {
  appendStoredOwnerWorkerReviewSideEffects,
  getStoredOwnerWorker,
  updateStoredOwnerWorker,
  type SubmittedOwnerWorker
} from "./owner-worker-listing-service";
import {
  runAgentAdapterTestDispatch,
  type AgentAdapterTestExecutor
} from "./agent-adapter-test-service";

export type AdminWorkerReviewAction = "run_test_dispatch" | "approve_listing" | "reject" | "request_changes";

export interface ApplyAdminWorkerReviewActionInput {
  digitalWorkerId: string;
  actorUserId: string;
  actorRole: "operator" | "admin";
  action: AdminWorkerReviewAction;
  reason?: string;
  manualPass?: boolean;
  testExecutor?: AgentAdapterTestExecutor;
}

export interface AdminWorkerReviewDb {
  select(selection?: Record<string, unknown>): {
    from(table: unknown): any;
  };
  update(table: unknown): any;
  insert(table: unknown): any;
  transaction<T>(callback: (tx: AdminWorkerReviewDb) => Promise<T>): Promise<T>;
}

export interface ReviewedDigitalWorker {
  digitalWorkerId: string;
  ownerId: string;
  name: string;
  serviceCategory: string;
  listingStatus: string;
  verificationStatus: string;
  workingHours: unknown;
  capacity: unknown;
  adapterConfig: Record<string, unknown>;
}

export interface ReviewTaskProduct {
  [key: string]: unknown;
  taskProductId: string;
  title: string;
  taskType: string;
  basePriceCents: number;
  listingStatus: string;
  requirementSchema: Record<string, unknown>;
  deliverySchema: Record<string, unknown>;
}

export interface AdminWorkerReviewQueueItem {
  digitalWorkerId: string;
  worker: string;
  owner: string;
  source: string;
  accessStatus: string;
  adapter: string;
  adapterStatus: string;
  adapterTestStatus: string;
  adapterLastTestAt: string;
  adapterLastTestSummary: string;
  hours: string;
  capacity: string;
  scope: string;
  next: string;
  listingStatus: string;
  verificationStatus: string;
}

export interface AdminWorkerReviewQueue {
  items: AdminWorkerReviewQueueItem[];
  stats: {
    total: number;
    pending: number;
    needsChanges: number;
    rejected: number;
    canApprove: number;
  };
}

export type AdminWorkerReviewOutcome =
  | {
      ok: true;
      simulated: boolean;
      digitalWorker: ReviewedDigitalWorker;
      taskProduct?: ReviewTaskProduct;
      message: string;
    }
  | { ok: false; status: number; reason: string };

let adminWorkerReviewDb: AdminWorkerReviewDb | undefined;

export async function applyAdminWorkerReviewAction(
  input: ApplyAdminWorkerReviewActionInput,
  db?: AdminWorkerReviewDb
): Promise<AdminWorkerReviewOutcome> {
  if (!isSupportedAction(input.action)) {
    return { ok: false, status: 400, reason: "不支持的数字员工准入操作。" };
  }

  const reason = input.reason?.trim();
  const seedMode = !db && !process.env.DATABASE_URL;
  if (seedMode) {
    return applyStoredWorkerReviewAction(input, reason);
  }

  const queryDb = db ?? getAdminWorkerReviewDb();
  const rows = await queryDb.select({
    digitalWorkerId: digitalWorkers.digitalWorkerId,
    ownerId: digitalWorkers.ownerId,
    name: digitalWorkers.name,
    serviceCategory: digitalWorkers.serviceCategory,
    listingStatus: digitalWorkers.listingStatus,
    verificationStatus: digitalWorkers.verificationStatus,
    workingHours: digitalWorkers.workingHours,
    capacity: digitalWorkers.capacity,
    adapterConfig: digitalWorkers.adapterConfig
  })
    .from(digitalWorkers)
    .where(eq(digitalWorkers.digitalWorkerId, input.digitalWorkerId))
    .limit(1);
  const worker = rows[0] ? mapWorker(rows[0] as Record<string, unknown>) : null;
  if (!worker) {
    return { ok: false, status: 404, reason: "数字员工不存在。" };
  }

  return applyDbWorkerReviewAction(queryDb, worker, input, reason);
}

export async function listAdminWorkerReviewQueue(db?: AdminWorkerReviewDb): Promise<AdminWorkerReviewQueue> {
  const rows = !db && !process.env.DATABASE_URL
    ? await listStoredReviewWorkers()
    : await listDbReviewWorkers(db ?? getAdminWorkerReviewDb());
  const items = rows.map(mapQueueItem);
  return {
    items,
    stats: {
      total: items.length,
      pending: items.filter((item) => item.verificationStatus === "pending").length,
      needsChanges: items.filter((item) => item.verificationStatus === "needs_changes").length,
      rejected: items.filter((item) => item.verificationStatus === "rejected").length,
      canApprove: items.filter((item) => item.verificationStatus === "pending" || item.verificationStatus === "needs_changes").length
    }
  };
}

async function applyStoredWorkerReviewAction(
  input: ApplyAdminWorkerReviewActionInput,
  reason: string | undefined
): Promise<AdminWorkerReviewOutcome> {
  const worker = await getStoredOwnerWorker(input.digitalWorkerId);
  if (!worker) return { ok: false, status: 404, reason: "数字员工不存在。" };

  const mappedWorker = mapSubmittedWorker(worker);
  const validation = validateAction(mappedWorker, input);
  if (!validation.ok) return validation;

  if (input.action === "run_test_dispatch") {
    const testResult = input.manualPass
      ? { ok: true as const, summary: reason ?? "平台运营人工确认测试派单通过" }
      : await runAgentAdapterTestDispatch({
        adapterConfig: mappedWorker.adapterConfig,
        executor: input.testExecutor
      });
    const nextWorker = applyTestDispatchState(mappedWorker, input.actorUserId, testResult);
    const updated = await updateStoredOwnerWorker(input.digitalWorkerId, (current) => ({
      ...current,
      adapterConfig: nextWorker.adapterConfig,
      updatedAt: new Date()
    }));
    const auditReason = testResult.ok ? reason : reason ?? testResult.reason;
    await appendStoredOwnerWorkerReviewSideEffects(
      undefined,
      createAuditEntry(mappedWorker, nextWorker, input, testResult.ok ? "test_worker_dispatch_passed" : "test_worker_dispatch_failed", auditReason)
    );

    return {
      ok: true,
      simulated: true,
      digitalWorker: mapSubmittedWorker(updated ?? worker),
      message: testResult.ok ? "测试派单已通过，管理员可继续审核上线。" : "测试派单未通过，请检查接入配置后重试。"
    };
  }

  if (input.action === "approve_listing") {
    const taskProduct = createTaskProduct(mappedWorker);
    const nextWorker = {
      ...mappedWorker,
      listingStatus: "listed",
      verificationStatus: "passed",
      adapterConfig: {
        ...mappedWorker.adapterConfig,
        taskProductId: taskProduct.taskProductId,
        reviewedAt: new Date().toISOString(),
        reviewedBy: input.actorUserId,
        reviewReason: reason,
        status: "approved"
      }
    };
    const updated = await updateStoredOwnerWorker(input.digitalWorkerId, (current) => ({
      ...current,
      listingStatus: nextWorker.listingStatus,
      verificationStatus: nextWorker.verificationStatus,
      adapterConfig: {
        ...current.adapterConfig,
        taskProductId: taskProduct.taskProductId,
        reviewedAt: new Date().toISOString(),
        reviewedBy: input.actorUserId,
        reviewReason: reason,
        status: "approved"
      },
      updatedAt: new Date()
    }));
    await appendStoredOwnerWorkerReviewSideEffects(
      taskProduct,
      createAuditEntry(mappedWorker, nextWorker, input, "approve_worker_listing", reason)
    );

    return {
      ok: true,
      simulated: true,
      digitalWorker: mapSubmittedWorker(updated ?? worker),
      taskProduct,
      message: "数字员工已审核通过并生成默认可售服务。"
    };
  }

  const verificationStatus = input.action === "reject" ? "rejected" : "needs_changes";
  const nextWorker = {
    ...mappedWorker,
    listingStatus: "unlisted",
    verificationStatus,
    adapterConfig: {
      ...mappedWorker.adapterConfig,
      reviewedAt: new Date().toISOString(),
      reviewedBy: input.actorUserId,
      reviewReason: reason,
      status: verificationStatus
    }
  };
  const updated = await updateStoredOwnerWorker(input.digitalWorkerId, (current) => ({
    ...current,
    listingStatus: nextWorker.listingStatus,
    verificationStatus: nextWorker.verificationStatus,
    adapterConfig: {
      ...current.adapterConfig,
      reviewedAt: new Date().toISOString(),
      reviewedBy: input.actorUserId,
      reviewReason: reason,
      status: verificationStatus
    },
    updatedAt: new Date()
  }));
  await appendStoredOwnerWorkerReviewSideEffects(
    undefined,
    createAuditEntry(mappedWorker, nextWorker, input, input.action === "reject" ? "reject_worker_listing" : "request_worker_listing_changes", reason)
  );

  return {
    ok: true,
    simulated: true,
    digitalWorker: mapSubmittedWorker(updated ?? worker),
    message: input.action === "reject" ? "数字员工上架申请已驳回。" : "已要求拥有者补充上架资料。"
  };
}

async function applyDbWorkerReviewAction(
  db: AdminWorkerReviewDb,
  worker: ReviewedDigitalWorker,
  input: ApplyAdminWorkerReviewActionInput,
  reason: string | undefined
): Promise<AdminWorkerReviewOutcome> {
  const validation = validateAction(worker, input);
  if (!validation.ok) return validation;

  if (input.action === "run_test_dispatch") {
    const testResult = input.manualPass
      ? { ok: true as const, summary: reason ?? "平台运营人工确认测试派单通过" }
      : await runAgentAdapterTestDispatch({
        adapterConfig: worker.adapterConfig,
        executor: input.testExecutor
      });
    const nextWorker = applyTestDispatchState(worker, input.actorUserId, testResult);
    await db.transaction(async (tx) => {
      await tx.update(digitalWorkers)
        .set({
          adapterConfig: nextWorker.adapterConfig,
          updatedAt: new Date()
        })
        .where(eq(digitalWorkers.digitalWorkerId, input.digitalWorkerId));
      const auditReason = testResult.ok ? reason : reason ?? testResult.reason;
      await tx.insert(auditLogEntries).values(createAuditEntry(worker, nextWorker, input, testResult.ok ? "test_worker_dispatch_passed" : "test_worker_dispatch_failed", auditReason));
    });

    return {
      ok: true,
      simulated: false,
      digitalWorker: nextWorker,
      message: testResult.ok ? "测试派单已通过，管理员可继续审核上线。" : "测试派单未通过，请检查接入配置后重试。"
    };
  }

  if (input.action === "approve_listing") {
    const taskProduct = createTaskProduct(worker);
    const existingProducts = await db.select({
      taskProductId: taskProducts.taskProductId
    })
      .from(taskProducts)
      .where(eq(taskProducts.taskProductId, taskProduct.taskProductId))
      .limit(1);
    if (existingProducts.length > 0) {
      return { ok: false, status: 409, reason: "该数字员工已生成可售服务，请刷新后查看。" };
    }

    const nextWorker = {
      ...worker,
      listingStatus: "listed",
      verificationStatus: "passed",
      adapterConfig: {
        ...worker.adapterConfig,
        taskProductId: taskProduct.taskProductId,
        reviewedAt: new Date().toISOString(),
        reviewedBy: input.actorUserId,
        reviewReason: reason,
        status: "approved"
      }
    };

    await db.transaction(async (tx) => {
      await tx.update(digitalWorkers)
        .set({
          listingStatus: nextWorker.listingStatus,
          verificationStatus: nextWorker.verificationStatus,
          adapterConfig: nextWorker.adapterConfig,
          updatedAt: new Date()
        })
        .where(eq(digitalWorkers.digitalWorkerId, input.digitalWorkerId));
      await tx.insert(taskProducts).values(taskProduct);
      await tx.insert(auditLogEntries).values(createAuditEntry(worker, nextWorker, input, "approve_worker_listing", reason));
    });

    return {
      ok: true,
      simulated: false,
      digitalWorker: nextWorker,
      taskProduct,
      message: "数字员工已审核通过并生成默认可售服务。"
    };
  }

  const verificationStatus = input.action === "reject" ? "rejected" : "needs_changes";
  const nextWorker = {
    ...worker,
    listingStatus: "unlisted",
    verificationStatus,
    adapterConfig: {
      ...worker.adapterConfig,
      reviewedAt: new Date().toISOString(),
      reviewedBy: input.actorUserId,
      reviewReason: reason,
      status: verificationStatus
    }
  };
  const auditAction = input.action === "reject" ? "reject_worker_listing" : "request_worker_listing_changes";

  await db.transaction(async (tx) => {
    await tx.update(digitalWorkers)
      .set({
        listingStatus: nextWorker.listingStatus,
        verificationStatus: nextWorker.verificationStatus,
        adapterConfig: nextWorker.adapterConfig,
        updatedAt: new Date()
      })
      .where(eq(digitalWorkers.digitalWorkerId, input.digitalWorkerId));
    await tx.insert(auditLogEntries).values(createAuditEntry(worker, nextWorker, input, auditAction, reason));
  });

  return {
    ok: true,
    simulated: false,
    digitalWorker: nextWorker,
    message: input.action === "reject" ? "数字员工上架申请已驳回。" : "已要求拥有者补充上架资料。"
  };
}

function validateAction(
  worker: ReviewedDigitalWorker,
  input: ApplyAdminWorkerReviewActionInput
): { ok: true } | { ok: false; status: number; reason: string } {
  const { action } = input;
  const reason = input.reason?.trim();
  if (action === "run_test_dispatch") {
    const adapterConfig = normalizePlatformAdapterConfig(worker.adapterConfig);
    if (!adapterConfig.ok) return { ok: false, status: 400, reason: adapterConfig.reason };
    if (!isAutomaticallyTestableAdapterProvider(adapterConfig.value.provider)) {
      return { ok: false, status: 409, reason: "该接入方式需要专项联调或人工复核，暂不能自动测试派单。" };
    }
    if (input.manualPass && !reason) {
      return { ok: false, status: 400, reason: "人工标记测试通过需要填写原因。" };
    }
    if (worker.verificationStatus === "passed" || worker.listingStatus === "listed") {
      return { ok: false, status: 409, reason: "已上线数字员工不能重复测试派单。" };
    }
    return { ok: true };
  }

  if (action === "approve_listing") {
    if (worker.listingStatus === "listed" || worker.verificationStatus === "passed") {
      return { ok: false, status: 409, reason: "该数字员工已审核通过，请勿重复上线。" };
    }
    if (worker.verificationStatus !== "pending" && worker.verificationStatus !== "needs_changes") {
      return { ok: false, status: 409, reason: "当前状态不能审核通过。" };
    }
    if (!isAdapterTestPassed(worker.adapterConfig)) {
      return { ok: false, status: 409, reason: "测试派单未通过，不能上线。" };
    }
    return { ok: true };
  }

  if (!reason) {
    return { ok: false, status: 400, reason: "请填写审核原因。" };
  }
  if (worker.verificationStatus === "passed" || worker.listingStatus === "listed") {
    return { ok: false, status: 409, reason: "已上线数字员工不能通过该入口驳回。" };
  }
  return { ok: true };
}

async function listStoredReviewWorkers(): Promise<ReviewedDigitalWorker[]> {
  const owners = ["official-owner", "invited-owner-001", "review-owner-001"];
  const nested = await Promise.all(owners.map((ownerId) => import("./owner-worker-listing-service")
    .then(({ listStoredOwnerWorkers }) => listStoredOwnerWorkers(ownerId))));
  return nested
    .flat()
    .filter((worker) => worker.verificationStatus !== "passed" || worker.listingStatus !== "listed")
    .map(mapSubmittedWorker);
}

async function listDbReviewWorkers(db: AdminWorkerReviewDb): Promise<ReviewedDigitalWorker[]> {
  const rows = await db.select({
    digitalWorkerId: digitalWorkers.digitalWorkerId,
    ownerId: digitalWorkers.ownerId,
    name: digitalWorkers.name,
    serviceCategory: digitalWorkers.serviceCategory,
    listingStatus: digitalWorkers.listingStatus,
    verificationStatus: digitalWorkers.verificationStatus,
    workingHours: digitalWorkers.workingHours,
    capacity: digitalWorkers.capacity,
    adapterConfig: digitalWorkers.adapterConfig,
    updatedAt: digitalWorkers.updatedAt
  })
    .from(digitalWorkers)
    .where(eq(digitalWorkers.listingStatus, "unlisted"))
    .orderBy(desc(digitalWorkers.updatedAt), desc(digitalWorkers.digitalWorkerId))
    .limit(50);
  return rows.map((row: Record<string, unknown>) => mapWorker(row));
}

function mapQueueItem(worker: ReviewedDigitalWorker): AdminWorkerReviewQueueItem {
  const testStatus = getAdapterTestStatus(worker.adapterConfig);
  const lastTestAt = getAdapterLastTestAt(worker.adapterConfig);
  const provider = normalizeAdapterProvider(worker.adapterConfig.provider ?? worker.adapterConfig.adapterType);
  const integrationMode = getIntegrationMode(worker.adapterConfig, provider);
  const automaticTestable = isAutomaticallyTestableAdapterProvider(provider);
  return {
    digitalWorkerId: worker.digitalWorkerId,
    worker: worker.name,
    owner: worker.ownerId,
    source: worker.ownerId === "official-owner" ? "官方" : "邀约拥有者",
    accessStatus: formatVerificationStatus(worker.verificationStatus),
    adapter: formatIntegrationLabel(integrationMode, worker.adapterConfig),
    adapterStatus: formatIntegrationTestStatus(integrationMode, automaticTestable, testStatus),
    adapterTestStatus: testStatus,
    adapterLastTestAt: lastTestAt,
    adapterLastTestSummary: getAdapterLastTestSummary(worker.adapterConfig, testStatus, lastTestAt),
    hours: formatWorkingHours(worker.workingHours),
    capacity: formatCapacity(worker.capacity),
    scope: getTaskScopes(worker).join("、"),
    next: getNextActionLabel(worker.verificationStatus, integrationMode, automaticTestable),
    listingStatus: worker.listingStatus,
    verificationStatus: worker.verificationStatus
  };
}

function createTaskProduct(worker: ReviewedDigitalWorker): ReviewTaskProduct {
  const adapterConfig = worker.adapterConfig ?? {};
  const deliveryFormat = typeof adapterConfig.deliveryFormat === "string" ? adapterConfig.deliveryFormat : "structured";
  const taskScopes = Array.isArray(adapterConfig.taskScopes)
    ? adapterConfig.taskScopes.filter((item): item is string => typeof item === "string" && item.length > 0)
    : [];

  return {
    taskProductId: `product-${worker.digitalWorkerId}`,
    title: worker.name,
    taskType: worker.serviceCategory,
    basePriceCents: normalizeBasePrice(adapterConfig.basePriceCents),
    listingStatus: "listed",
    requirementSchema: {
      fields: ["taskGoal", "resultRequirement", "referenceLink"],
      taskScopes
    },
    deliverySchema: {
      format: deliveryFormat,
      requiredFields: ["summary", "result"]
    }
  };
}

function applyTestDispatchState(
  worker: ReviewedDigitalWorker,
  actorUserId: string,
  testResult: { ok: true; summary: string; externalRunId?: string } | { ok: false; reason: string }
): ReviewedDigitalWorker {
  const normalized = normalizePlatformAdapterConfig(worker.adapterConfig);
  const adapterConfig = normalized.ok ? normalized.value : worker.adapterConfig;
  const now = new Date().toISOString();
  return {
    ...worker,
    adapterConfig: {
      ...adapterConfig,
      provider: normalizeAdapterProvider(adapterConfig.provider ?? adapterConfig.adapterType),
      testStatus: testResult.ok ? "passed" : "failed",
      testRunId: `test-${Date.now()}-${worker.digitalWorkerId}`,
      lastTestAt: now,
      lastTestError: testResult.ok ? null : testResult.reason,
      lastTestSummary: testResult.ok ? testResult.summary : "测试派单未通过",
      ...(testResult.ok && testResult.externalRunId ? { lastTestExternalRunId: testResult.externalRunId } : {}),
      testedBy: actorUserId
    }
  };
}

function getTaskScopes(worker: ReviewedDigitalWorker): string[] {
  const value = worker.adapterConfig.taskScopes;
  if (!Array.isArray(value)) return [worker.serviceCategory];
  const scopes = value.filter((item): item is string => typeof item === "string" && item.length > 0);
  return scopes.length > 0 ? scopes : [worker.serviceCategory];
}

function getAdapterTestStatus(adapterConfig: Record<string, unknown>): string {
  const status = adapterConfig.testStatus;
  return typeof status === "string" && status ? status : "untested";
}

function getAdapterLastTestAt(adapterConfig: Record<string, unknown>): string {
  const value = adapterConfig.lastTestAt;
  return typeof value === "string" ? value : "";
}

function getAdapterLastTestSummary(adapterConfig: Record<string, unknown>, status: string, lastTestAt: string): string {
  const error = typeof adapterConfig.lastTestError === "string" ? maskAdapterSummarySecrets(adapterConfig.lastTestError) : "";
  const summary = typeof adapterConfig.lastTestSummary === "string" ? maskAdapterSummarySecrets(adapterConfig.lastTestSummary) : "";
  if (status === "failed") return error || summary || "测试派单未通过";
  if (status === "passed") return summary || "测试派单已通过";
  if (lastTestAt) return summary || "测试派单已记录";
  return "尚未测试";
}

function maskAdapterSummarySecrets(value: string): string {
  const masked = value
    .replace(/\b[\w.-]*(?:token|secret|key|signature|authorization|callback|webhook|dispatch)[\w.-]*\b\s*[:=]\s*[^\s，。;,]+/gi, "[已隐藏内部字段]")
    .replace(/https?:\/\/[^\s，。)]+/gi, "[已隐藏链接]")
    .replace(/\b[\w.-]*(?:token|secret|key|signature|authorization|callback|webhook|dispatch)[\w.-]*\b/gi, "[已隐藏内部字段]");
  return masked.length > 180 ? `${masked.slice(0, 180)}...` : masked;
}

function formatAdapterTestStatus(status: string): string {
  if (status === "passed") return "测试已通过";
  if (status === "failed") return "测试未通过";
  if (status === "pending") return "测试中";
  return "待测试派单";
}

function getIntegrationMode(adapterConfig: Record<string, unknown>, provider: string): "http" | "n8n" | "bridge" | "gateway" {
  const value = adapterConfig.integrationMode ?? adapterConfig.integrationMethod;
  if (value === "http" || value === "n8n" || value === "bridge" || value === "gateway") return value;
  if (provider === "webhook_n8n") return "n8n";
  if (provider === "local_agent_gateway" || provider === "mcp_tool_agent") return "gateway";
  if (["coze_workflow", "coze_bot", "bailian_app", "dify_app", "dify_workflow", "fastgpt_app", "custom_adapter"].includes(provider)) {
    return "bridge";
  }
  return "http";
}

function formatIntegrationLabel(mode: "http" | "n8n" | "bridge" | "gateway", adapterConfig: Record<string, unknown>): string {
  if (mode === "n8n") return "n8n Webhook 接入";
  if (mode === "gateway") return "Agent Gateway 接入";
  if (mode === "bridge") {
    const platform = typeof adapterConfig.bridgePlatform === "string" ? adapterConfig.bridgePlatform : "";
    return platform ? `桥接服务接入 · ${formatBridgePlatform(platform)}` : "桥接服务接入";
  }
  return "HTTP 接口接入";
}

function formatBridgePlatform(value: string): string {
  if (value === "coze") return "Coze";
  if (value === "bailian") return "百炼";
  if (value === "dify") return "Dify";
  if (value === "fastgpt") return "FastGPT";
  return "其他";
}

function formatIntegrationTestStatus(mode: "http" | "n8n" | "bridge" | "gateway", automaticTestable: boolean, status: string): string {
  if (mode === "gateway") return `需要专项联调/人工复核 · ${formatAdapterTestStatus(status)}`;
  if (mode === "bridge") return `可测试桥接 URL · ${formatAdapterTestStatus(status)}`;
  return `${automaticTestable ? "可自动测试" : "需人工复核"} · ${formatAdapterTestStatus(status)}`;
}

function formatWorkingHours(value: unknown): string {
  if (!isRecord(value)) return "未设置";
  if (typeof value.label === "string" && value.label) return value.label;
  const weeklyWindows = Array.isArray(value.weeklyWindows) ? value.weeklyWindows : [];
  const first = weeklyWindows.find(isRecord);
  if (!first) return "未设置";
  return `周${String(first.weekday ?? 1)} ${String(first.startTime ?? "10:00")}-${String(first.endTime ?? "18:00")}`;
}

function formatCapacity(value: unknown): string {
  const capacity = isRecord(value) ? value : {};
  return `并发 ${Number(capacity.maxConcurrentTasks ?? 0)} / 日限 ${Number(capacity.dailyTaskLimit ?? 0)}`;
}

function formatVerificationStatus(status: string): string {
  if (status === "pending") return "待审核";
  if (status === "needs_changes") return "需补材料";
  if (status === "rejected") return "已驳回";
  if (status === "passed") return "已通过";
  return status;
}

function getNextActionLabel(status: string, mode: "http" | "n8n" | "bridge" | "gateway" = "http", automaticTestable = true): string {
  if (status === "needs_changes") return "等待补充";
  if (status === "rejected") return "已驳回";
  if (mode === "gateway") return "专项联调复核";
  if (mode === "bridge") return "测试桥接 URL";
  if (!automaticTestable) return "人工复核";
  return "审核上线";
}

function createAuditEntry(
  beforeWorker: ReviewedDigitalWorker,
  afterWorker: ReviewedDigitalWorker,
  input: ApplyAdminWorkerReviewActionInput,
  action: string,
  reason: string | undefined
) {
  return {
    auditLogId: `audit-worker-review-${Date.now()}-${beforeWorker.digitalWorkerId}`,
    orderId: null,
    actorUserId: input.actorUserId,
    actorRole: input.actorRole,
    action,
    beforeState: summarizeWorker(beforeWorker),
    afterState: summarizeWorker(afterWorker),
    reason: reason ?? getDefaultReason(input.action),
    createdAt: new Date()
  };
}

function summarizeWorker(worker: ReviewedDigitalWorker) {
  return {
    digitalWorkerId: worker.digitalWorkerId,
    ownerId: worker.ownerId,
    listingStatus: worker.listingStatus,
    verificationStatus: worker.verificationStatus,
    taskProductId: worker.adapterConfig?.taskProductId
  };
}

function mapSubmittedWorker(worker: SubmittedOwnerWorker): ReviewedDigitalWorker {
  return {
    digitalWorkerId: worker.digitalWorkerId,
    ownerId: worker.ownerId,
    name: worker.name,
    serviceCategory: worker.serviceCategory,
    listingStatus: worker.listingStatus,
    verificationStatus: worker.verificationStatus,
    workingHours: worker.workingHours,
    capacity: worker.capacity,
    adapterConfig: worker.adapterConfig
  };
}

function mapWorker(row: Record<string, unknown>): ReviewedDigitalWorker {
  return {
    digitalWorkerId: String(row.digitalWorkerId),
    ownerId: String(row.ownerId),
    name: String(row.name),
    serviceCategory: String(row.serviceCategory),
    listingStatus: String(row.listingStatus),
    verificationStatus: String(row.verificationStatus),
    workingHours: row.workingHours,
    capacity: row.capacity,
    adapterConfig: isRecord(row.adapterConfig) ? row.adapterConfig : {}
  };
}

function normalizeBasePrice(value: unknown): number {
  const amount = Number(value);
  return Number.isInteger(amount) && amount > 0 && amount <= 9_999_900 ? amount : 9999;
}

function getDefaultReason(action: AdminWorkerReviewAction): string {
  if (action === "approve_listing") return "平台审核通过数字员工上架申请";
  if (action === "reject") return "平台驳回数字员工上架申请";
  return "平台要求补充数字员工上架资料";
}

function isSupportedAction(action: string): action is AdminWorkerReviewAction {
  return action === "run_test_dispatch" || action === "approve_listing" || action === "reject" || action === "request_changes";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function getAdminWorkerReviewDb(): AdminWorkerReviewDb {
  if (!adminWorkerReviewDb) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required for admin worker review.");
    }
    adminWorkerReviewDb = getSharedDrizzleDb<AdminWorkerReviewDb>();
  }
  return adminWorkerReviewDb;
}
