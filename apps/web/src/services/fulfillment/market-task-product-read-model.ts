import { desc, eq } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isAdapterTestPassed } from "@ai-worker-market/shared";
import { digitalWorkers, taskProducts } from "../../db/schema";
import { seedDigitalWorkers, seedTaskProducts } from "../../db/seed-data";
import { getSharedDrizzleDb } from "../../db/mysql";
import {
  createMarketSnapshotCache,
  type MarketSnapshotSource
} from "./market-snapshot-cache";

export interface MarketTaskProduct {
  taskProductId: string;
  taskType: string;
  title: string;
  workerName: string;
  workerId?: string;
  serviceCategory: string;
  departmentLabel: string;
  amountInCents: number;
  priceLabel: string;
  etaLabel: string;
  resultSummary: string;
  deliverables: string[];
  requirementChecks: string[];
  taskScopes: string[];
  successRateLabel: string;
  hiredLabel: string;
  ratingLabel: string;
}

export interface MarketTaskProductCatalog {
  products: MarketTaskProduct[];
  source: MarketSnapshotSource;
  capturedAt?: string;
}

export interface MarketTaskProductDb {
  select(selection: Record<string, unknown>): {
    from(table: unknown): any;
  };
}

interface RawWorkerRow {
  digitalWorkerId: string;
  name: string;
  serviceCategory: string;
  listingStatus: string;
  verificationStatus: string;
  adapterConfig?: unknown;
}

interface RawTaskProductRow {
  taskProductId: string;
  title: string;
  taskType: string;
  basePriceCents: number;
  listingStatus: string;
  requirementSchema?: unknown;
  deliverySchema?: unknown;
}

interface StoredMarketFile {
  workers?: RawWorkerRow[];
  taskProducts?: RawTaskProductRow[];
}

let marketTaskProductDb: MarketTaskProductDb | undefined;
const marketSnapshotCache = createMarketSnapshotCache<MarketTaskProduct[]>();

export async function listMarketTaskProducts(db?: MarketTaskProductDb): Promise<MarketTaskProduct[]> {
  return (await listMarketTaskProductCatalog(db)).products;
}

export async function listMarketTaskProductCatalog(db?: MarketTaskProductDb): Promise<MarketTaskProductCatalog> {
  if (!db && !process.env.DATABASE_URL) {
    return createSeedMarketCatalog();
  }

  try {
    return await createDatabaseMarketCatalog(db ?? getMarketTaskProductDb());
  } catch (error) {
    const cached = await readCachedMarketCatalog();
    if (cached) {
      console.warn("[market] using cached market products", getMarketReadErrorSummary(error));
      return cached;
    }

    console.warn("[market] falling back to seed market products", getMarketReadErrorSummary(error));
    return createSeedMarketCatalog();
  }
}

async function listMarketTaskProductRows(db?: MarketTaskProductDb): Promise<[RawWorkerRow[], RawTaskProductRow[]]> {
  if (!db && !process.env.DATABASE_URL) return listSeedAndStoredRows();
  if (db) return listDbRows(db);

  try {
    return await withMarketReadTimeout(listDbRows(getMarketTaskProductDb()));
  } catch (error) {
    console.warn("[market] falling back to seed market products", getMarketReadErrorSummary(error));
    return listSeedAndStoredRows();
  }
}

async function createDatabaseMarketCatalog(db: MarketTaskProductDb): Promise<MarketTaskProductCatalog> {
  const [workers, products] = await withMarketReadTimeout(listDbRows(db));
  const publicProducts = mapPublicProducts(workers, products);
  if (publicProducts.length > 0) {
    const capturedAt = new Date();
    const snapshot = await marketSnapshotCache.set(publicProducts, capturedAt).catch((error) => {
      console.warn("[market] could not persist market snapshot", getMarketReadErrorSummary(error));
      return {
        data: publicProducts,
        source: "database" as const,
        capturedAt: capturedAt.toISOString()
      };
    });
    return {
      products: snapshot.data,
      source: "database",
      capturedAt: snapshot.capturedAt
    };
  }
  if (process.env.NODE_ENV !== "production") return createSeedMarketCatalog();
  return {
    products: publicProducts,
    source: "database",
    capturedAt: new Date().toISOString()
  };
}

async function createSeedMarketCatalog(): Promise<MarketTaskProductCatalog> {
  return {
    products: mapPublicProducts(...await listSeedAndStoredRows()),
    source: "seed"
  };
}

async function readCachedMarketCatalog(): Promise<MarketTaskProductCatalog | null> {
  try {
    const cached = await marketSnapshotCache.get();
    return cached ? {
      products: cached.data,
      source: "cache",
      capturedAt: cached.capturedAt
    } : null;
  } catch (error) {
    console.warn("[market] could not read cached market products", getMarketReadErrorSummary(error));
    return null;
  }
}

export async function getMarketTaskProduct(
  taskProductId: string | undefined,
  db?: MarketTaskProductDb
): Promise<MarketTaskProduct | null> {
  if (!taskProductId) return null;
  const products = await listMarketTaskProducts(db);
  return products.find((product) => product.taskProductId === taskProductId) ?? null;
}

export async function clearMarketTaskProductSnapshotCacheForTests(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Market snapshot cache test reset is disabled in production.");
  }
  await marketSnapshotCache.clear();
}

function mapPublicProducts(workers: RawWorkerRow[], products: RawTaskProductRow[]): MarketTaskProduct[] {
  const eligibleWorkers = workers.filter(isPublicWorker);
  const productsById = new Map(products
    .filter((product) => product.listingStatus === "listed")
    .map((product) => [product.taskProductId, product]));

  const workerBacked = eligibleWorkers
    .map((worker) => {
      const product = productsById.get(`product-${worker.digitalWorkerId}`);
      return product ? mapMarketProduct(product, worker) : null;
    })
    .filter((item): item is MarketTaskProduct => Boolean(item));

  const legacyProducts = products
    .filter((product) => product.listingStatus === "listed" && !product.taskProductId.startsWith("product-dw-"))
    .map((product) => {
      const worker = eligibleWorkers.find((item) => item.serviceCategory === product.taskType);
      return worker ? mapMarketProduct(product, worker) : null;
    })
    .filter((item): item is MarketTaskProduct => Boolean(item));

  return dedupeProducts([...workerBacked, ...legacyProducts]);
}

async function listDbRows(db: MarketTaskProductDb): Promise<[RawWorkerRow[], RawTaskProductRow[]]> {
  const [workerRows, productRows] = await Promise.all([
    db.select({
      digitalWorkerId: digitalWorkers.digitalWorkerId,
      name: digitalWorkers.name,
      serviceCategory: digitalWorkers.serviceCategory,
      listingStatus: digitalWorkers.listingStatus,
      verificationStatus: digitalWorkers.verificationStatus,
      adapterConfig: digitalWorkers.adapterConfig
    } as Record<string, unknown>)
      .from(digitalWorkers)
      .where(eq(digitalWorkers.listingStatus, "listed"))
      .orderBy(desc(digitalWorkers.updatedAt), desc(digitalWorkers.digitalWorkerId))
      .limit(100),
    db.select({
      taskProductId: taskProducts.taskProductId,
      title: taskProducts.title,
      taskType: taskProducts.taskType,
      basePriceCents: taskProducts.basePriceCents,
      listingStatus: taskProducts.listingStatus,
      requirementSchema: taskProducts.requirementSchema,
      deliverySchema: taskProducts.deliverySchema
    } as Record<string, unknown>)
      .from(taskProducts)
      .where(eq(taskProducts.listingStatus, "listed"))
      .orderBy(desc(taskProducts.updatedAt), desc(taskProducts.taskProductId))
      .limit(100)
  ]);

  return [
    workerRows.map(mapWorkerRow),
    productRows.map(mapProductRow)
  ];
}

async function withMarketReadTimeout<T>(operation: Promise<T>): Promise<T> {
  const timeoutMs = readMarketReadTimeoutMs();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => {
          const error = new Error("Market task product read timed out.") as Error & { code: string };
          error.code = "MARKET_READ_TIMEOUT";
          reject(error);
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function readMarketReadTimeoutMs(): number {
  const parsed = Number(process.env.MARKET_READ_TIMEOUT_MS);
  if (!Number.isInteger(parsed)) return 2500;
  return Math.min(Math.max(parsed, 250), 10_000);
}

function getMarketReadErrorSummary(error: unknown): Record<string, string> {
  const record = asRecord(error);
  const cause = asRecord(record.cause);
  return {
    name: typeof record.name === "string" ? record.name : "Error",
    message: sanitizeMarketDiagnosticValue(typeof record.message === "string" ? record.message : "Unknown market read error"),
    ...(typeof record.code === "string" ? { code: sanitizeMarketDiagnosticValue(record.code) } : {}),
    ...(typeof cause.code === "string" ? { causeCode: sanitizeMarketDiagnosticValue(cause.code) } : {})
  };
}

function sanitizeMarketDiagnosticValue(value: string): string {
  return value
    .replace(/mysql:\/\/[^\s'"]+/gi, "[redacted-mysql-url]")
    .replace(/Failed query:[\s\S]*/gi, "Failed query: [redacted]")
    .replace(/\b(select|insert|update|delete|alter|create|drop)\b[\s\S]*/gi, "[redacted-sql]")
    .slice(0, 500);
}

async function listSeedAndStoredRows(): Promise<[RawWorkerRow[], RawTaskProductRow[]]> {
  const stored = await readStoredMarketFile();
  return [
    [...(stored.workers ?? []).map((row) => mapWorkerRow(row as unknown as Record<string, unknown>)), ...seedDigitalWorkers.map(mapWorkerRow)],
    [...(stored.taskProducts ?? []).map((row) => mapProductRow(row as unknown as Record<string, unknown>)), ...seedTaskProducts.map(mapProductRow)]
  ];
}

function isPublicWorker(worker: RawWorkerRow): boolean {
  return worker.listingStatus === "listed" &&
    worker.verificationStatus === "passed" &&
    isAdapterTestPassed(worker.adapterConfig);
}

function mapMarketProduct(product: RawTaskProductRow, worker: RawWorkerRow): MarketTaskProduct {
  const taskScopes = getTaskScopes(product, worker);
  const title = product.title || worker.name;
  return {
    taskProductId: product.taskProductId,
    taskType: title,
    title,
    workerName: worker.name,
    workerId: worker.digitalWorkerId,
    serviceCategory: worker.serviceCategory,
    departmentLabel: formatDepartment(worker.serviceCategory || product.taskType),
    amountInCents: normalizeAmount(product.basePriceCents),
    priceLabel: `${formatCny(product.basePriceCents)} / 次`,
    etaLabel: formatEta(worker.serviceCategory || product.taskType),
    resultSummary: formatResultSummary(product, worker.serviceCategory),
    deliverables: getDeliverables(product, worker.serviceCategory),
    requirementChecks: getRequirementChecks(product, worker.serviceCategory),
    taskScopes,
    successRateLabel: "待累计",
    hiredLabel: "新服务",
    ratingLabel: "内测"
  };
}

function getTaskScopes(product: RawTaskProductRow, worker: RawWorkerRow): string[] {
  const requirementSchema = asRecord(product.requirementSchema);
  const schemaScopes = Array.isArray(requirementSchema.taskScopes)
    ? requirementSchema.taskScopes.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  if (schemaScopes.length > 0) return schemaScopes.slice(0, 5);
  return defaultScopes(worker.serviceCategory || product.taskType);
}

function getDeliverables(product: RawTaskProductRow, serviceCategory: string): string[] {
  const deliverySchema = asRecord(product.deliverySchema);
  const requiredFields = Array.isArray(deliverySchema.requiredFields)
    ? deliverySchema.requiredFields.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  if (requiredFields.length > 0) return requiredFields.map(formatFieldLabel).slice(0, 5);
  return defaultDeliverables(serviceCategory || product.taskType);
}

function getRequirementChecks(product: RawTaskProductRow, serviceCategory: string): string[] {
  const requirementSchema = asRecord(product.requirementSchema);
  const fields = Array.isArray(requirementSchema.fields)
    ? requirementSchema.fields.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  if (fields.length > 0) return fields.map(formatFieldLabel).slice(0, 5);
  return defaultRequirementChecks(serviceCategory || product.taskType);
}

function formatResultSummary(product: RawTaskProductRow, serviceCategory: string): string {
  return getDeliverables(product, serviceCategory).slice(0, 3).join("、") || "结构化结果、验收说明、修改建议";
}

function defaultScopes(serviceCategory: string): string[] {
  const scopes: Record<string, string[]> = {
    ecommerce_copywriting: ["商品标题", "主图卖点", "详情页文案"],
    ecommerce_title: ["标题优化", "关键词拆解", "风险表达提醒"],
    social_seed_content: ["小红书标题", "正文初稿", "话题标签"],
    sales_script: ["销售跟进", "异议处理", "成交话术"],
    business_proposal: ["需求分析", "报价方案", "客户确认文档"]
  };
  return scopes[serviceCategory] ?? ["任务处理", "结果说明", "验收清单"];
}

function defaultDeliverables(serviceCategory: string): string[] {
  const deliverables: Record<string, string[]> = {
    ecommerce_copywriting: ["卖点结构", "详情页分段文案", "标题优化建议", "主图短句方向"],
    ecommerce_title: ["标题方案", "关键词拆解", "使用建议", "风险表达提醒"],
    social_seed_content: ["种草标题", "正文初稿", "话题标签", "发布建议"],
    sales_script: ["跟进话术", "异议处理", "成交推进建议", "风险提醒"],
    business_proposal: ["报价结构", "服务范围", "交付周期", "客户确认要点"]
  };
  return deliverables[serviceCategory] ?? ["结果摘要", "结构化内容", "验收说明"];
}

function defaultRequirementChecks(serviceCategory: string): string[] {
  const checks: Record<string, string[]> = {
    ecommerce_copywriting: ["商品基础信息", "目标人群", "核心卖点", "参考风格", "禁用表达"],
    ecommerce_title: ["商品名称与规格", "核心卖点", "目标人群", "平台类目", "禁用词"],
    social_seed_content: ["产品信息", "目标人群", "卖点素材", "参考账号", "禁用表达"],
    sales_script: ["客户类型", "当前阻碍", "沟通目标", "产品优势", "边界说明"],
    business_proposal: ["客户背景", "需求描述", "交付边界", "预算范围", "期望周期"]
  };
  return checks[serviceCategory] ?? ["任务目标", "资料链接", "结果要求", "验收标准"];
}

function formatDepartment(serviceCategory: string): string {
  const labels: Record<string, string> = {
    ecommerce_copywriting: "电商运营",
    ecommerce_title: "电商运营",
    social_seed_content: "内容创作",
    sales_script: "客服销售",
    business_proposal: "商务方案"
  };
  return labels[serviceCategory] ?? "专业服务";
}

function formatEta(serviceCategory: string): string {
  const labels: Record<string, string> = {
    ecommerce_copywriting: "30 分钟内",
    ecommerce_title: "15 分钟内",
    social_seed_content: "45 分钟内",
    sales_script: "2 小时内",
    business_proposal: "4 小时内"
  };
  return labels[serviceCategory] ?? "今日可执行";
}

function formatFieldLabel(value: string): string {
  const labels: Record<string, string> = {
    product: "商品信息",
    tone: "语气风格",
    sellingPoints: "核心卖点",
    audience: "目标人群",
    clientNeed: "客户需求",
    budget: "预算范围",
    deadline: "期望周期",
    customerType: "客户类型",
    objection: "当前阻碍",
    goal: "任务目标",
    taskGoal: "任务目标",
    resultRequirement: "结果要求",
    referenceLink: "参考链接",
    summary: "结果摘要",
    result: "完整结果"
  };
  return labels[value] ?? value;
}

function dedupeProducts(products: MarketTaskProduct[]): MarketTaskProduct[] {
  const seen = new Set<string>();
  return products.filter((product) => {
    if (seen.has(product.taskProductId)) return false;
    seen.add(product.taskProductId);
    return true;
  });
}

async function readStoredMarketFile(): Promise<StoredMarketFile> {
  try {
    const raw = await readFile(getOwnerWorkerStorePath(), "utf8");
    const parsed = JSON.parse(raw) as StoredMarketFile;
    return {
      workers: Array.isArray(parsed.workers) ? parsed.workers : [],
      taskProducts: Array.isArray(parsed.taskProducts) ? parsed.taskProducts : []
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return {};
  }
}

function mapWorkerRow(row: Record<string, unknown>): RawWorkerRow {
  return {
    digitalWorkerId: String(row.digitalWorkerId),
    name: String(row.name),
    serviceCategory: String(row.serviceCategory),
    listingStatus: String(row.listingStatus),
    verificationStatus: String(row.verificationStatus),
    adapterConfig: row.adapterConfig
  };
}

function mapProductRow(row: Record<string, unknown>): RawTaskProductRow {
  return {
    taskProductId: String(row.taskProductId),
    title: String(row.title),
    taskType: String(row.taskType),
    basePriceCents: normalizeAmount(row.basePriceCents),
    listingStatus: String(row.listingStatus),
    requirementSchema: row.requirementSchema,
    deliverySchema: row.deliverySchema
  };
}

function normalizeAmount(value: unknown): number {
  const amount = Number(value);
  return Number.isInteger(amount) && amount > 0 ? amount : 3900;
}

function formatCny(amountInCents: number): string {
  return `¥${Math.round(normalizeAmount(amountInCents) / 100).toLocaleString("zh-CN")}`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function getOwnerWorkerStorePath(): string {
  return process.env.OWNER_WORKER_STORE_PATH ?? join(tmpdir(), "ai-worker-market-owner-workers.json");
}

function getMarketTaskProductDb(): MarketTaskProductDb {
  if (!marketTaskProductDb) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required for market task product reads.");
    }
    marketTaskProductDb = getSharedDrizzleDb<MarketTaskProductDb>();
  }
  return marketTaskProductDb;
}
