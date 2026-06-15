import { createHash, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { normalizeAdapterProvider } from "@ai-worker-market/shared";
import {
  auditLogEntries,
  digitalWorkers
} from "../../db/schema";
import { getSharedDrizzleDb } from "../../db/mysql";

export interface OwnerWorkerListingInput {
  name?: unknown;
  serviceCategory?: unknown;
  taskScopes?: unknown;
  deliveryFormat?: unknown;
  sampleDescription?: unknown;
  workingHours?: unknown;
  workingDays?: unknown;
  startTime?: unknown;
  endTime?: unknown;
  capacityTier?: unknown;
  maxConcurrentTasks?: unknown;
  dailyTaskLimit?: unknown;
  integrationMode?: unknown;
  integrationMethod?: unknown;
  bridgePlatform?: unknown;
  adapterType?: unknown;
  dispatchUrl?: unknown;
  productionWebhookUrl?: unknown;
  gatewayEndpoint?: unknown;
  gatewayScope?: unknown;
  externalAppId?: unknown;
  externalWorkflowId?: unknown;
  externalBaseUrl?: unknown;
}

export interface NormalizedOwnerWorkerListingInput {
  name: string;
  serviceCategory: string;
  taskScopes: string[];
  deliveryFormat: string;
  sampleDescription: string;
  workingHours: NormalizedWorkingHours;
  capacityTier: string;
  maxConcurrentTasks: number;
  dailyTaskLimit: number;
  integrationMode: string;
  bridgePlatform?: string;
  adapterType: string;
  dispatchUrl?: string;
  productionWebhookUrl?: string;
  gatewayEndpoint?: string;
  gatewayScope?: string;
  externalAppId?: string;
  externalWorkflowId?: string;
  externalBaseUrl?: string;
}

export interface SubmittedOwnerWorker {
  digitalWorkerId: string;
  ownerId: string;
  name: string;
  serviceCategory: string;
  listingStatus: string;
  verificationStatus: string;
  workingHours: {
    timezone: string;
    weeklyWindows: Array<{ weekday: number; startTime: string; endTime: string }>;
    label: string;
  };
  capacity: {
    tier?: string;
    maxConcurrentTasks: number;
    dailyTaskLimit: number;
  };
  adapterConfig: {
    [key: string]: unknown;
    integrationMode?: string;
    bridgePlatform?: string;
    adapterType?: string;
    provider?: string;
    dispatchUrl?: string;
    productionWebhookUrl?: string;
    gatewayEndpoint?: string;
    gatewayScope?: string;
    externalAppId?: string;
    externalWorkflowId?: string;
    externalBaseUrl?: string;
    callbackMode?: string;
    deliveryFormat?: string;
    sampleDescription?: string;
    taskScopes?: string[];
    submittedAt?: string;
    status?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export type OwnerWorkerListingValidationResult =
  | { ok: true; value: NormalizedOwnerWorkerListingInput }
  | { ok: false; reason: string };

export type OwnerWorkerListingOutcome =
  | {
      ok: true;
      simulated: boolean;
      digitalWorker: SubmittedOwnerWorker;
      message: string;
    }
  | { ok: false; reason: string };

interface SubmitOwnerWorkerListingInput {
  ownerId: string;
  actorUserId: string;
  payload: OwnerWorkerListingInput;
}

interface StoredOwnerWorkersFile {
  workers: SubmittedOwnerWorker[];
  taskProducts?: Array<Record<string, unknown>>;
  auditLogs?: Array<Record<string, unknown>>;
}

interface DeliveryFormatOption {
  value: string;
  label: string;
}

interface NormalizedWorkingHours {
  label: string;
  timezone: string;
  weeklyWindows: Array<{ weekday: number; startTime: string; endTime: string }>;
}

interface CapacityTierOption {
  value: string;
  label: string;
  maxConcurrentTasks: number;
  dailyTaskLimit: number;
}

const deliveryFormatOptions: DeliveryFormatOption[] = [
  { value: "structured_text", label: "结构化文本" },
  { value: "table", label: "表格" },
  { value: "image_text", label: "图文草稿" },
  { value: "link_attachment", label: "链接/附件" },
  { value: "json_data", label: "JSON 数据" }
];

const capacityTierOptions: CapacityTierOption[] = [
  { value: "low", label: "低容量", maxConcurrentTasks: 1, dailyTaskLimit: 5 },
  { value: "standard", label: "标准", maxConcurrentTasks: 2, dailyTaskLimit: 10 },
  { value: "high", label: "高容量", maxConcurrentTasks: 5, dailyTaskLimit: 30 },
  { value: "enterprise", label: "企业", maxConcurrentTasks: 10, dailyTaskLimit: 100 }
];

let ownerWorkerListingDb: any;

export function validateOwnerWorkerListingInput(input: OwnerWorkerListingInput): OwnerWorkerListingValidationResult {
  const name = stringValue(input.name);
  const serviceCategory = stringValue(input.serviceCategory);
  const taskScopes = normalizeTaskScopes(input.taskScopes);
  const deliveryFormat = normalizeDeliveryFormat(input.deliveryFormat);
  const sampleDescription = stringValue(input.sampleDescription);
  const workingHours = normalizeWorkingHours(input);
  const capacity = normalizeCapacity(input.capacityTier);
  const adapterTypeInput = stringValue(input.adapterType);
  const integrationMode = normalizeIntegrationMode(input.integrationMode ?? input.integrationMethod, adapterTypeInput);
  const adapterType = adapterTypeInput || getDefaultAdapterTypeForIntegrationMode(integrationMode);
  const bridgePlatform = normalizeBridgePlatform(input.bridgePlatform);
  const gatewayEndpoint = optionalUrl(input.gatewayEndpoint);
  const dispatchUrl = optionalUrl(input.dispatchUrl) || (integrationMode === "gateway" ? gatewayEndpoint : "");
  const productionWebhookUrl = optionalUrl(input.productionWebhookUrl);
  const gatewayScope = stringValue(input.gatewayScope);
  const externalAppId = stringValue(input.externalAppId);
  const externalWorkflowId = stringValue(input.externalWorkflowId);
  const externalBaseUrl = optionalUrl(input.externalBaseUrl);
  const provider = normalizeAdapterProvider(adapterType);

  if (!name) return { ok: false, reason: "请填写数字员工名称。" };
  if (name.length > 80) return { ok: false, reason: "数字员工名称不能超过 80 个字符。" };
  if (!serviceCategory) return { ok: false, reason: "请选择服务分类。" };
  if (taskScopes.length === 0) return { ok: false, reason: "请至少填写一个任务范围。" };
  if (taskScopes.length > 8) return { ok: false, reason: "任务范围最多选择或填写 8 个。" };
  if (!deliveryFormat) return { ok: false, reason: "请选择平台支持的交付格式。" };
  if (!sampleDescription || sampleDescription.length < 6) return { ok: false, reason: "请填写可验收的样例说明。" };
  if (!workingHours.ok) return { ok: false, reason: workingHours.reason };
  if (!capacity) return { ok: false, reason: "请选择平台支持的容量档位。" };
  if (!Number.isInteger(capacity.maxConcurrentTasks) || capacity.maxConcurrentTasks < 1 || capacity.maxConcurrentTasks > 50) {
    return { ok: false, reason: "并发数需要在 1-50 之间。" };
  }
  if (!Number.isInteger(capacity.dailyTaskLimit) || capacity.dailyTaskLimit < 1 || capacity.dailyTaskLimit > 500) {
    return { ok: false, reason: "每日接单上限需要在 1-500 之间。" };
  }
  if (capacity.dailyTaskLimit < capacity.maxConcurrentTasks) {
    return { ok: false, reason: "每日接单上限不能小于并发数。" };
  }
  if (!adapterType) return { ok: false, reason: "请选择接入方式。" };
  if (input.dispatchUrl && !dispatchUrl) return { ok: false, reason: "派单接口 URL 格式不正确。" };
  if (input.productionWebhookUrl && !productionWebhookUrl) return { ok: false, reason: "n8n webhook URL 格式不正确。" };
  if (input.externalBaseUrl && !externalBaseUrl) return { ok: false, reason: "外部平台 API 地址格式不正确。" };
  if (integrationMode === "http" && !dispatchUrl) return { ok: false, reason: "HTTP 接口接入需要填写 HTTPS 派单接口 URL。" };
  if (integrationMode === "bridge" && !dispatchUrl) return { ok: false, reason: "桥接服务需要填写 HTTPS 接收地址。" };
  if (integrationMode === "gateway" && !dispatchUrl) return { ok: false, reason: "Agent Gateway 接入需要填写 HTTPS Gateway 派单地址。" };
  if (provider === "webhook_n8n" && !productionWebhookUrl) return { ok: false, reason: "n8n Webhook 需要填写生产 Webhook URL。" };

  return {
    ok: true,
    value: {
      name,
      serviceCategory,
      taskScopes,
      deliveryFormat,
      sampleDescription,
      workingHours: workingHours.value,
      capacityTier: capacity.value,
      maxConcurrentTasks: capacity.maxConcurrentTasks,
      dailyTaskLimit: capacity.dailyTaskLimit,
      integrationMode,
      ...(bridgePlatform ? { bridgePlatform } : {}),
      adapterType,
      ...(dispatchUrl ? { dispatchUrl } : {}),
      ...(productionWebhookUrl ? { productionWebhookUrl } : {}),
      ...(integrationMode === "gateway" && dispatchUrl ? { gatewayEndpoint: gatewayEndpoint || dispatchUrl } : {}),
      ...(gatewayScope ? { gatewayScope } : {}),
      ...(externalAppId ? { externalAppId } : {}),
      ...(externalWorkflowId ? { externalWorkflowId } : {}),
      ...(externalBaseUrl ? { externalBaseUrl } : {})
    }
  };
}

export async function submitOwnerWorkerListing(
  input: SubmitOwnerWorkerListingInput,
  db?: any
): Promise<OwnerWorkerListingOutcome> {
  const validated = validateOwnerWorkerListingInput(input.payload);
  if (!validated.ok) return validated;

  const now = new Date();
  const worker = createSubmittedWorker(input.ownerId, validated.value, now);

  if (!db && !process.env.DATABASE_URL) {
    await saveStoredOwnerWorker(worker);
    return {
      ok: true,
      simulated: true,
      digitalWorker: worker,
      message: "已提交上架申请，本地预览模式已保存到测试数据。"
    };
  }

  const queryDb = db ?? getOwnerWorkerListingDb();
  await queryDb.transaction(async (tx: any) => {
    await tx.insert(digitalWorkers).values(toDigitalWorkerInsert(worker));
    await tx.insert(auditLogEntries).values({
      auditLogId: `audit-worker-listing-${Date.now()}-${worker.digitalWorkerId}`,
      orderId: null,
      actorUserId: input.actorUserId,
      actorRole: "owner",
      action: "submit_worker_listing",
      beforeState: null,
      afterState: {
        digitalWorkerId: worker.digitalWorkerId,
        ownerId: worker.ownerId,
        listingStatus: worker.listingStatus,
        verificationStatus: worker.verificationStatus
      },
      reason: "拥有者提交数字员工上架申请",
      createdAt: now
    });
  });

  return {
    ok: true,
    simulated: false,
    digitalWorker: worker,
    message: "已提交上架申请，等待平台审核。"
  };
}

export async function listStoredOwnerWorkers(ownerId: string): Promise<SubmittedOwnerWorker[]> {
  if (process.env.DATABASE_URL) return [];
  const store = await readOwnerWorkerStore();
  return store.workers.filter((worker) => worker.ownerId === ownerId);
}

export async function getStoredOwnerWorker(digitalWorkerId: string): Promise<SubmittedOwnerWorker | null> {
  if (process.env.DATABASE_URL) return null;
  const store = await readOwnerWorkerStore();
  return store.workers.find((worker) => worker.digitalWorkerId === digitalWorkerId) ?? null;
}

export async function updateStoredOwnerWorker(
  digitalWorkerId: string,
  updater: (worker: SubmittedOwnerWorker, store: StoredOwnerWorkersFile) => SubmittedOwnerWorker
): Promise<SubmittedOwnerWorker | null> {
  if (process.env.DATABASE_URL) return null;
  const store = await readOwnerWorkerStore();
  const index = store.workers.findIndex((worker) => worker.digitalWorkerId === digitalWorkerId);
  if (index < 0) return null;
  const updated = updater(store.workers[index], store);
  store.workers[index] = updated;
  await writeOwnerWorkerStore(store);
  return updated;
}

export async function appendStoredOwnerWorkerReviewSideEffects(
  taskProduct: Record<string, unknown> | undefined,
  auditLog: Record<string, unknown>
): Promise<void> {
  if (process.env.DATABASE_URL) return;
  const store = await readOwnerWorkerStore();
  if (taskProduct) {
    const taskProductId = String(taskProduct.taskProductId);
    store.taskProducts = [
      taskProduct,
      ...(store.taskProducts ?? []).filter((item) => String(item.taskProductId) !== taskProductId)
    ];
  }
  store.auditLogs = [auditLog, ...(store.auditLogs ?? [])];
  await writeOwnerWorkerStore(store);
}

function createSubmittedWorker(
  ownerId: string,
  input: NormalizedOwnerWorkerListingInput,
  now: Date
): SubmittedOwnerWorker {
  const digest = createHash("sha1")
    .update(`${ownerId}:${input.name}:${now.toISOString()}:${randomUUID()}`)
    .digest("hex")
    .slice(0, 10);

  return {
    digitalWorkerId: `dw-owner-${digest}`,
    ownerId,
    name: input.name,
    serviceCategory: input.serviceCategory,
    listingStatus: "unlisted",
    verificationStatus: "pending",
    workingHours: {
      timezone: input.workingHours.timezone,
      weeklyWindows: input.workingHours.weeklyWindows,
      label: input.workingHours.label
    },
    capacity: {
      tier: input.capacityTier,
      maxConcurrentTasks: input.maxConcurrentTasks,
      dailyTaskLimit: input.dailyTaskLimit
    },
    adapterConfig: {
      integrationMode: input.integrationMode,
      ...(input.bridgePlatform ? { bridgePlatform: input.bridgePlatform } : {}),
      adapterType: input.adapterType,
      provider: normalizeAdapterProvider(input.adapterType),
      protocolVersion: "2026-05-31",
      ...(input.dispatchUrl ? { dispatchUrl: input.dispatchUrl } : {}),
      ...(input.productionWebhookUrl ? { productionWebhookUrl: input.productionWebhookUrl } : {}),
      ...(input.gatewayEndpoint ? { gatewayEndpoint: input.gatewayEndpoint } : {}),
      ...(input.gatewayScope ? { gatewayScope: input.gatewayScope } : {}),
      ...(input.externalAppId ? { externalAppId: input.externalAppId } : {}),
      ...(input.externalWorkflowId ? { externalWorkflowId: input.externalWorkflowId } : {}),
      ...(input.externalBaseUrl ? { externalBaseUrl: input.externalBaseUrl } : {}),
      callbackMode: "pending_platform_review",
      timeoutSeconds: 30,
      retryLimit: 2,
      deliveryFormat: input.deliveryFormat,
      sampleDescription: input.sampleDescription,
      taskScopes: input.taskScopes,
      testStatus: "untested",
      submittedAt: now.toISOString(),
      status: "pending_platform_review"
    },
    createdAt: now,
    updatedAt: now
  };
}

function toDigitalWorkerInsert(worker: SubmittedOwnerWorker) {
  return {
    digitalWorkerId: worker.digitalWorkerId,
    ownerId: worker.ownerId,
    name: worker.name,
    serviceCategory: worker.serviceCategory,
    listingStatus: worker.listingStatus,
    verificationStatus: worker.verificationStatus,
    workingHours: worker.workingHours,
    capacity: worker.capacity,
    adapterConfig: worker.adapterConfig,
    createdAt: worker.createdAt,
    updatedAt: worker.updatedAt
  };
}

async function saveStoredOwnerWorker(worker: SubmittedOwnerWorker): Promise<void> {
  const store = await readOwnerWorkerStore();
  store.workers = [worker, ...store.workers.filter((item) => item.digitalWorkerId !== worker.digitalWorkerId)];
  await writeOwnerWorkerStore(store);
}

async function readOwnerWorkerStore(): Promise<StoredOwnerWorkersFile> {
  try {
    const raw = await readFile(getOwnerWorkerStorePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<StoredOwnerWorkersFile>;
    return {
      workers: Array.isArray(parsed.workers) ? parsed.workers.map(normalizeStoredWorker) : [],
      taskProducts: Array.isArray(parsed.taskProducts) ? parsed.taskProducts : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : []
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return { workers: [] };
  }
}

async function writeOwnerWorkerStore(store: StoredOwnerWorkersFile): Promise<void> {
  const storePath = getOwnerWorkerStorePath();
  await mkdir(dirname(storePath), { recursive: true });
  await writeFile(storePath, JSON.stringify(store, null, 2), "utf8");
}

function normalizeStoredWorker(worker: SubmittedOwnerWorker): SubmittedOwnerWorker {
  return {
    ...worker,
    createdAt: new Date(worker.createdAt),
    updatedAt: new Date(worker.updatedAt)
  };
}

function getOwnerWorkerStorePath(): string {
  return process.env.OWNER_WORKER_STORE_PATH ?? join(tmpdir(), "ai-worker-market-owner-workers.json");
}

function normalizeTaskScopes(value: unknown): string[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[、,，;；\n]/)
      : [];
  return Array.from(new Set(raw.map((item) => stringValue(item)).filter(Boolean)));
}

function normalizeDeliveryFormat(value: unknown): string {
  const raw = stringValue(value);
  return deliveryFormatOptions.some((option) => option.value === raw) ? raw : "";
}

function normalizeWorkingHours(input: OwnerWorkerListingInput): { ok: true; value: NormalizedWorkingHours } | { ok: false; reason: string } {
  const workingDays = normalizeWorkingDays(input.workingDays);
  if (workingDays.length === 0) return { ok: false, reason: "请至少选择一个可接单日期。" };

  const startTime = normalizeTime(input.startTime);
  const endTime = normalizeTime(input.endTime);
  if (!startTime || !endTime) return { ok: false, reason: "请选择有效的服务开始和结束时间。" };
  if (timeToMinutes(startTime) >= timeToMinutes(endTime)) {
    return { ok: false, reason: "服务开始时间必须早于结束时间。" };
  }

  return {
    ok: true,
    value: {
      label: `${formatWorkingDays(workingDays)} ${startTime}-${endTime}`,
      timezone: "Asia/Shanghai",
      weeklyWindows: workingDays.map((weekday) => ({ weekday, startTime, endTime }))
    }
  };
}

function normalizeWorkingDays(value: unknown): number[] {
  const raw = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[、,，;；\s]+/)
      : [];
  const days = raw
    .map((item) => Number(item))
    .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7);
  return Array.from(new Set(days)).sort((a, b) => a - b);
}

function normalizeTime(value: unknown): string {
  const raw = stringValue(value);
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : "";
}

function timeToMinutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function formatWorkingDays(days: number[]): string {
  const dayNames: Record<number, string> = {
    1: "周一",
    2: "周二",
    3: "周三",
    4: "周四",
    5: "周五",
    6: "周六",
    7: "周日"
  };
  const workdays = [1, 2, 3, 4, 5];
  const everyDay = [1, 2, 3, 4, 5, 6, 7];
  if (sameNumberArray(days, workdays)) return "周一至周五";
  if (sameNumberArray(days, everyDay)) return "每天";
  return days.map((day) => dayNames[day]).join("、");
}

function sameNumberArray(left: number[], right: number[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function normalizeCapacity(tierValue: unknown): CapacityTierOption | undefined {
  const tier = stringValue(tierValue) || "standard";
  const option = capacityTierOptions.find((item) => item.value === tier);
  return option ? { ...option } : undefined;
}

function normalizeIntegrationMode(value: unknown, adapterType: string): string {
  const raw = stringValue(value);
  if (raw === "http" || raw === "n8n" || raw === "bridge" || raw === "gateway") return raw;
  const provider = normalizeAdapterProvider(adapterType);
  if (provider === "webhook_n8n") return "n8n";
  if (provider === "local_agent_gateway" || provider === "mcp_tool_agent") return "gateway";
  if (["coze_workflow", "coze_bot", "bailian_app", "dify_app", "dify_workflow", "fastgpt_app", "custom_adapter"].includes(provider)) {
    return "bridge";
  }
  return "http";
}

function getDefaultAdapterTypeForIntegrationMode(integrationMode: string): string {
  if (integrationMode === "n8n") return "webhook_n8n";
  if (integrationMode === "gateway") return "local_agent_gateway";
  return "generic_http";
}

function normalizeBridgePlatform(value: unknown): string {
  const raw = stringValue(value);
  return ["coze", "bailian", "dify", "fastgpt", "other"].includes(raw) ? raw : "";
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function optionalUrl(value: unknown): string | undefined {
  const raw = stringValue(value);
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function getOwnerWorkerListingDb(): any {
  if (!ownerWorkerListingDb) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required to submit owner worker listings.");
    }
    ownerWorkerListingDb = getSharedDrizzleDb();
  }
  return ownerWorkerListingDb;
}
