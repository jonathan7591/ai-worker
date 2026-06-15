import { and, desc, eq, or } from "drizzle-orm";
import type {
  AgentCallbackPayload,
  AttachmentRef,
  OrderLifecycleSnapshot
} from "@ai-worker-market/shared";
import {
  callbackReceipts,
  digitalWorkers,
  dispatchExecutions,
  fulfillmentOrders,
  platformUsers,
  settlementRecords,
  taskProducts
} from "../../db/schema";
import {
  seedCallbackReceipts,
  seedDigitalWorkers,
  seedDispatchExecutions,
  seedOrderSnapshots,
  seedPlatformUsers,
  seedSettlementRecords,
  seedTaskProducts
} from "../../db/seed-data";
import { getSharedDrizzleDb } from "../../db/mysql";
import { listStoredOwnerWorkers } from "./owner-worker-listing-service";

export interface OwnerWorkbenchSummary {
  ownerId: string;
  stats: OwnerWorkbenchStat[];
  workers: OwnerWorkerListItem[];
  orders: OwnerOrderListItem[];
  settlement: OwnerSettlementSummary;
  orderBuckets: OwnerOrderBucket[];
}

export interface OwnerWorkbenchStat {
  label: string;
  value: string;
  hint: string;
}

export interface OwnerWorkerListItem {
  digitalWorkerId: string;
  name: string;
  serviceCategory: string;
  integrationMode?: string;
  bridgePlatform?: string;
  adapterType?: string;
  testStatus?: string;
  lastTestAt?: string;
  lastTestError?: string;
  lastTestSummary?: string;
  testRunId?: string;
  lastTestExternalRunId?: string;
  listingStatus: string;
  listingStatusLabel: string;
  verificationStatus: string;
  verificationStatusLabel: string;
  workingHoursLabel: string;
  capacityLabel: string;
  maxConcurrentTasks: number;
  dailyTaskLimit: number;
  availableTodayLabel: string;
  activeOrderCount: number;
  completedOrderCount: number;
  successRateLabel: string;
  taskScopes: string[];
}

export interface OwnerOrderListItem {
  orderId: string;
  orderNo: string;
  taskTitle: string;
  employerName: string;
  digitalWorkerId?: string;
  workerName?: string;
  amountInCents: number;
  ownerIncomeCents: number;
  orderStatus: string;
  orderStatusLabel: string;
  workOrderStatus: string;
  qualityCheckStatus: string;
  refundStatus: string;
  settlementStatus: string;
  priorityLabel: string;
  nextAction: string;
  ownerStatus: OwnerOrderFilterValue;
  ownerStatusLabel: string;
  deadlineLabel: string;
  updatedAt: string;
}

export type OwnerOrderFilterValue =
  | "all"
  | "assigned"
  | "in_progress"
  | "revision"
  | "awaiting_acceptance"
  | "refund"
  | "completed";

export interface OwnerOrderBucket {
  count: number;
  href: string;
  label: string;
  value: OwnerOrderFilterValue;
}

export interface OwnerSettlementSummary {
  pendingAmountInCents: number;
  blockedAmountInCents: number;
  settledAmountInCents: number;
  pendingLabel: string;
  blockedLabel: string;
  settledLabel: string;
}

export interface OwnerOrderDetailView extends OwnerOrderListItem {
  requirementFields: Array<{ label: string; value: string }>;
  requirementAttachments: OwnerAttachmentView[];
  dispatch?: OwnerDispatchView;
  deliveries: OwnerDeliveryView[];
  callbacks: OwnerCallbackView[];
  materialRequests: OwnerMaterialRequestView[];
  revisionRequests: OwnerRevisionRequestView[];
  refundCases: OwnerRefundCaseView[];
  settlement?: OwnerSettlementView;
  timeline: Array<{ label: string; detail: string; done: boolean }>;
}

export interface OwnerAttachmentView {
  id: string;
  name: string;
  sizeLabel?: string;
}

export interface OwnerDispatchView {
  workOrderId: string;
  deadlineAt: string;
  acceptedAt: string;
  dispatchStatus: string;
}

export interface OwnerDeliveryView {
  id: string;
  submittedAt: string;
  summary: string;
  attachments: OwnerAttachmentView[];
  isRevisionDelivery: boolean;
}

export interface OwnerCallbackView {
  callbackId: string;
  status: string;
  receivedAt: string;
  appliedAt?: string;
  failureReason?: string;
  deliverySummary?: string;
  logSummary?: string;
}

export interface OwnerMaterialRequestView {
  id: string;
  requestedAt: string;
  message: string;
  status: string;
  answer?: string;
  answeredAt?: string;
}

export interface OwnerRevisionRequestView {
  id: string;
  requestedAt: string;
  reason: string;
  status: string;
}

export interface OwnerRefundCaseView {
  id: string;
  requestedAt: string;
  reason: string;
  requestedAmountInCents: number;
  approvedAmountInCents?: number;
  status: string;
  evidence: OwnerAttachmentView[];
}

export interface OwnerSettlementView {
  grossAmountCents: number;
  refundAmountCents: number;
  ownerIncomeCents: number;
  status: string;
  blockedReason?: string;
}

export interface OwnerWorkbenchDb {
  select(selection: Record<string, unknown>): {
    from(table: unknown): any;
  };
}

interface OwnerWorkerRow {
  digitalWorkerId: unknown;
  name: unknown;
  serviceCategory: unknown;
  listingStatus: unknown;
  verificationStatus: unknown;
  workingHours?: unknown;
  capacity?: unknown;
  adapterConfig?: unknown;
}

const OWNER_CHILD_LIMIT = 20;
let ownerWorkbenchDb: OwnerWorkbenchDb | undefined;

export async function getOwnerWorkbenchSummary(
  ownerId: string,
  db?: OwnerWorkbenchDb
): Promise<OwnerWorkbenchSummary> {
  const [workers, orders, settlement] = await Promise.all([
    readOwnerWorkbench("listOwnerWorkers", () => listOwnerWorkers(ownerId, db), { ownerId }, []),
    readOwnerWorkbench("listOwnerOrders", () => listOwnerOrders(ownerId, { pageSize: 6 }, db), { ownerId }, []),
    readOwnerWorkbench("getOwnerSettlementSummary", () => getOwnerSettlementSummary(ownerId, db), { ownerId }, emptyOwnerSettlementSummary())
  ]);

  return {
    ownerId,
    stats: buildOwnerStats(workers, orders, settlement),
    workers: workers.slice(0, 4),
    orders,
    settlement,
    orderBuckets: buildOwnerOrderBuckets(orders)
  };
}

export async function listOwnerWorkers(
  ownerId: string,
  db?: OwnerWorkbenchDb
): Promise<OwnerWorkerListItem[]> {
  if (!db && !process.env.DATABASE_URL) {
    return listSeedOwnerWorkers(ownerId, await listStoredOwnerWorkers(ownerId));
  }

  const queryDb = db ?? getOwnerWorkbenchDb();
  const rows = await readOwnerWorkbench("queryOwnerWorkers", () => queryDb.select({
    digitalWorkerId: digitalWorkers.digitalWorkerId,
    name: digitalWorkers.name,
    serviceCategory: digitalWorkers.serviceCategory,
    listingStatus: digitalWorkers.listingStatus,
    verificationStatus: digitalWorkers.verificationStatus,
    workingHours: digitalWorkers.workingHours,
    capacity: digitalWorkers.capacity,
    adapterConfig: digitalWorkers.adapterConfig
  })
    .from(digitalWorkers)
    .where(eq(digitalWorkers.ownerId, ownerId))
    .orderBy(desc(digitalWorkers.createdAt), desc(digitalWorkers.digitalWorkerId)), { ownerId }, []);

  const orders = await readOwnerWorkbench("listOwnerOrdersForWorkers", () => listOwnerOrders(ownerId, { pageSize: 100 }, db), { ownerId }, []);
  return (rows as OwnerWorkerRow[]).map((row) => mapWorkerRow(row, orders));
}

export async function listOwnerOrders(
  ownerId: string,
  options: { pageSize?: number; status?: OwnerOrderFilterValue } = {},
  db?: OwnerWorkbenchDb
): Promise<OwnerOrderListItem[]> {
  if (!db && !process.env.DATABASE_URL) {
    return filterOwnerOrders(listSeedOwnerOrders(ownerId, options), options.status);
  }

  const queryDb = db ?? getOwnerWorkbenchDb();
  const limit = Math.min(Math.max(options.pageSize ?? 20, 1), 100);
  const rows = await readOwnerWorkbench("queryOwnerOrders", () => queryDb.select({
    orderId: fulfillmentOrders.orderId,
    orderNo: fulfillmentOrders.orderNo,
    taskProductId: fulfillmentOrders.taskProductId,
    taskTitle: taskProducts.title,
    employerId: fulfillmentOrders.employerId,
    employerName: platformUsers.displayName,
    digitalWorkerId: fulfillmentOrders.digitalWorkerId,
    workerName: digitalWorkers.name,
    amountInCents: fulfillmentOrders.amountInCents,
    orderStatus: fulfillmentOrders.orderStatus,
    paymentStatus: fulfillmentOrders.paymentStatus,
    workOrderStatus: fulfillmentOrders.workOrderStatus,
    qualityCheckStatus: fulfillmentOrders.qualityCheckStatus,
    refundStatus: fulfillmentOrders.refundStatus,
    settlementStatus: fulfillmentOrders.settlementStatus,
    updatedAt: fulfillmentOrders.updatedAt,
    snapshot: fulfillmentOrders.snapshot
  })
    .from(fulfillmentOrders)
    .leftJoin(taskProducts, eq(fulfillmentOrders.taskProductId, taskProducts.taskProductId))
    .leftJoin(platformUsers, eq(fulfillmentOrders.employerId, platformUsers.userId))
    .leftJoin(digitalWorkers, eq(fulfillmentOrders.digitalWorkerId, digitalWorkers.digitalWorkerId))
    .where(eq(fulfillmentOrders.ownerId, ownerId))
    .orderBy(desc(fulfillmentOrders.updatedAt), desc(fulfillmentOrders.orderId))
    .limit(limit), { ownerId }, []);

  const settlements = await readOwnerWorkbench("listOwnerSettlementRowsForOrders", () => listOwnerSettlementRows(ownerId, db), { ownerId }, []);
  return filterOwnerOrders(rows.map((row: Record<string, unknown>) => mapOwnerOrderRow(row, settlements)), options.status);
}

export async function getOwnerOrderDetail(
  ownerId: string,
  orderKey: string,
  db?: OwnerWorkbenchDb
): Promise<OwnerOrderDetailView | null> {
  if (!db && !process.env.DATABASE_URL) {
    return getSeedOwnerOrderDetail(ownerId, orderKey);
  }

  const queryDb = db ?? getOwnerWorkbenchDb();
  const orderRows = await readOwnerWorkbench("queryOwnerOrderDetail", () => queryDb.select({
    orderId: fulfillmentOrders.orderId,
    orderNo: fulfillmentOrders.orderNo,
    taskProductId: fulfillmentOrders.taskProductId,
    taskTitle: taskProducts.title,
    employerId: fulfillmentOrders.employerId,
    employerName: platformUsers.displayName,
    digitalWorkerId: fulfillmentOrders.digitalWorkerId,
    workerName: digitalWorkers.name,
    amountInCents: fulfillmentOrders.amountInCents,
    orderStatus: fulfillmentOrders.orderStatus,
    paymentStatus: fulfillmentOrders.paymentStatus,
    workOrderStatus: fulfillmentOrders.workOrderStatus,
    qualityCheckStatus: fulfillmentOrders.qualityCheckStatus,
    refundStatus: fulfillmentOrders.refundStatus,
    settlementStatus: fulfillmentOrders.settlementStatus,
    updatedAt: fulfillmentOrders.updatedAt,
    snapshot: fulfillmentOrders.snapshot
  })
    .from(fulfillmentOrders)
    .leftJoin(taskProducts, eq(fulfillmentOrders.taskProductId, taskProducts.taskProductId))
    .leftJoin(platformUsers, eq(fulfillmentOrders.employerId, platformUsers.userId))
    .leftJoin(digitalWorkers, eq(fulfillmentOrders.digitalWorkerId, digitalWorkers.digitalWorkerId))
    .where(and(
      eq(fulfillmentOrders.ownerId, ownerId),
      or(eq(fulfillmentOrders.orderId, orderKey), eq(fulfillmentOrders.orderNo, orderKey))
    ))
    .limit(1), { ownerId, orderKey }, []);

  const orderRow = orderRows[0] as Record<string, unknown> | undefined;
  if (!orderRow) return null;

  const orderId = String(orderRow.orderId);
  const [dispatchRows, callbackRows, settlementRows] = await Promise.all([
    readOwnerWorkbench("queryOwnerOrderDispatch", () => queryDb.select({
      workOrderId: dispatchExecutions.workOrderId,
      deadlineAt: dispatchExecutions.deadlineAt,
      acceptedAt: dispatchExecutions.acceptedAt,
      dispatchStatus: dispatchExecutions.dispatchStatus
    }).from(dispatchExecutions)
      .where(and(eq(dispatchExecutions.ownerId, ownerId), eq(dispatchExecutions.orderId, orderId)))
      .limit(1), { ownerId, orderId }, []),
    readOwnerWorkbench("queryOwnerOrderCallbacks", () => queryDb.select({
      callbackId: callbackReceipts.callbackId,
      payload: callbackReceipts.payload,
      receivedAt: callbackReceipts.receivedAt,
      status: callbackReceipts.status,
      failureReason: callbackReceipts.failureReason,
      appliedAt: callbackReceipts.appliedAt
    }).from(callbackReceipts)
      .where(eq(callbackReceipts.orderId, orderId))
      .orderBy(desc(callbackReceipts.receivedAt), desc(callbackReceipts.callbackId))
      .limit(OWNER_CHILD_LIMIT), { ownerId, orderId }, []),
    readOwnerWorkbench("queryOwnerOrderSettlement", () => queryDb.select({
      grossAmountCents: settlementRecords.grossAmountCents,
      refundAmountCents: settlementRecords.refundAmountCents,
      ownerIncomeCents: settlementRecords.ownerIncomeCents,
      status: settlementRecords.status,
      blockedReason: settlementRecords.blockedReason
    }).from(settlementRecords)
      .where(and(eq(settlementRecords.ownerId, ownerId), eq(settlementRecords.orderId, orderId)))
      .limit(1), { ownerId, orderId }, [])
  ]);

  return mapOwnerOrderDetail(orderRow, dispatchRows[0], callbackRows, settlementRows[0]);
}

export async function getOwnerSettlementSummary(
  ownerId: string,
  db?: OwnerWorkbenchDb
): Promise<OwnerSettlementSummary> {
  const rows = await readOwnerWorkbench("listOwnerSettlementRows", () => listOwnerSettlementRows(ownerId, db), { ownerId }, []);
  const pendingAmountInCents = rows
    .filter((row) => ["not_settleable", "after_sale", "settleable"].includes(String(row.status)))
    .reduce((sum, row) => sum + Number(row.ownerIncomeCents ?? 0), 0);
  const blockedAmountInCents = rows
    .filter((row) => String(row.status) === "blocked")
    .reduce((sum, row) => sum + Number(row.ownerIncomeCents ?? 0), 0);
  const settledAmountInCents = rows
    .filter((row) => String(row.status) === "settled")
    .reduce((sum, row) => sum + Number(row.ownerIncomeCents ?? 0), 0);

  return {
    pendingAmountInCents,
    blockedAmountInCents,
    settledAmountInCents,
    pendingLabel: formatCny(pendingAmountInCents),
    blockedLabel: formatCny(blockedAmountInCents),
    settledLabel: formatCny(settledAmountInCents)
  };
}

function listSeedOwnerWorkers(
  ownerId: string,
  storedWorkers: OwnerWorkerRow[] = []
): OwnerWorkerListItem[] {
  const orders = listSeedOwnerOrders(ownerId, { pageSize: 100 });
  const seedWorkers = seedDigitalWorkers
    .filter((worker) => worker.ownerId === ownerId)
    .filter((worker) => !storedWorkers.some((stored) => stored.digitalWorkerId === worker.digitalWorkerId));
  return [...storedWorkers, ...seedWorkers].map((worker) => mapWorkerRow(worker, orders));
}

function listSeedOwnerOrders(
  ownerId: string,
  options: { pageSize?: number } = {}
): OwnerOrderListItem[] {
  const settlements = seedSettlementRecords.filter((row) => row.ownerId === ownerId);
  return seedOrderSnapshots
    .filter((order) => order.ownerId === ownerId)
    .map((order) => mapOwnerOrderRow({
      ...order,
      taskTitle: seedTaskProducts.find((item) => item.taskProductId === order.taskProductId)?.title,
      employerName: seedPlatformUsers.find((item) => item.userId === order.employerId)?.displayName,
      workerName: seedDigitalWorkers.find((item) => item.digitalWorkerId === order.digitalWorkerId)?.name,
      snapshot: order,
      updatedAt: order.requirement?.submittedAt ?? "2026-05-26T08:00:00.000Z"
    }, settlements))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, Math.min(Math.max(options.pageSize ?? 20, 1), 100));
}

function getSeedOwnerOrderDetail(ownerId: string, orderKey: string): OwnerOrderDetailView | null {
  const order = seedOrderSnapshots.find((item) =>
    item.ownerId === ownerId && (item.orderId === orderKey || item.orderNo === orderKey)
  );
  if (!order) return null;

  const dispatch = seedDispatchExecutions.find((item) => item.ownerId === ownerId && item.orderId === order.orderId);
  const callbacks = seedCallbackReceipts.filter((item) => item.orderId === order.orderId);
  const settlement = seedSettlementRecords.find((item) => item.ownerId === ownerId && item.orderId === order.orderId);
  return mapOwnerOrderDetail({
    ...order,
    taskTitle: seedTaskProducts.find((item) => item.taskProductId === order.taskProductId)?.title,
    employerName: seedPlatformUsers.find((item) => item.userId === order.employerId)?.displayName,
    workerName: seedDigitalWorkers.find((item) => item.digitalWorkerId === order.digitalWorkerId)?.name,
    snapshot: order,
    updatedAt: order.requirement?.submittedAt ?? "2026-05-26T08:00:00.000Z"
  }, dispatch, callbacks, settlement);
}

async function listOwnerSettlementRows(ownerId: string, db?: OwnerWorkbenchDb): Promise<Array<Record<string, unknown>>> {
  if (!db && !process.env.DATABASE_URL) {
    return seedSettlementRecords.filter((row) => row.ownerId === ownerId);
  }

  const queryDb = db ?? getOwnerWorkbenchDb();
  return readOwnerWorkbench("queryOwnerSettlementRows", () => queryDb.select({
    orderId: settlementRecords.orderId,
    grossAmountCents: settlementRecords.grossAmountCents,
    refundAmountCents: settlementRecords.refundAmountCents,
    ownerIncomeCents: settlementRecords.ownerIncomeCents,
    status: settlementRecords.status,
    blockedReason: settlementRecords.blockedReason
  })
    .from(settlementRecords)
    .where(eq(settlementRecords.ownerId, ownerId)), { ownerId }, []);
}

async function readOwnerWorkbench<T>(
  operation: string,
  read: () => Promise<T>,
  context: Record<string, string>,
  fallback: T
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    console.error("[owner-workbench] query failed", {
      operation,
      ...context,
      ...getDatabaseErrorSummary(error)
    });
    return fallback;
  }
}

function emptyOwnerSettlementSummary(): OwnerSettlementSummary {
  return {
    pendingAmountInCents: 0,
    blockedAmountInCents: 0,
    settledAmountInCents: 0,
    pendingLabel: "¥0",
    blockedLabel: "¥0",
    settledLabel: "¥0"
  };
}

function getDatabaseErrorSummary(error: unknown): Record<string, string> {
  const record = asRecord(error);
  const cause = asRecord(record.cause);
  return {
    name: typeof record.name === "string" ? record.name : "Error",
    message: typeof record.message === "string" ? record.message : "Unknown owner workbench database error",
    ...(typeof record.code === "string" ? { code: record.code } : {}),
    ...(typeof cause.code === "string" ? { causeCode: cause.code } : {}),
    ...(typeof cause.errno === "number" ? { causeErrno: String(cause.errno) } : {}),
    ...(typeof cause.sqlState === "string" ? { causeSqlState: cause.sqlState } : {}),
    ...(typeof cause.sqlMessage === "string" ? { causeSqlMessage: cause.sqlMessage } : {})
  };
}

function getOwnerWorkbenchDb(): OwnerWorkbenchDb {
  if (!ownerWorkbenchDb) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to read owner workbench.");
    }
    ownerWorkbenchDb = getSharedDrizzleDb<OwnerWorkbenchDb>(databaseUrl);
  }

  return ownerWorkbenchDb;
}

function buildOwnerStats(
  workers: OwnerWorkerListItem[],
  orders: OwnerOrderListItem[],
  settlement: OwnerSettlementSummary
): OwnerWorkbenchStat[] {
  const availableWorkers = workers.filter((worker) => worker.listingStatus === "listed" && worker.verificationStatus === "passed");
  const listed = availableWorkers.length;
  const available = availableWorkers.length;
  const running = orders.filter((order) => order.ownerStatus === "assigned" || order.ownerStatus === "in_progress" || order.ownerStatus === "awaiting_acceptance").length;
  const actionable = orders.filter((order) => ["assigned", "in_progress", "revision", "refund"].includes(order.ownerStatus)).length;
  const totalCapacity = availableWorkers.reduce((sum, worker) => sum + worker.dailyTaskLimit, 0);
  const usedCapacity = availableWorkers.reduce((sum, worker) => sum + worker.activeOrderCount, 0);
  return [
    { label: "在售数字员工", value: String(listed), hint: `${available} 个可接单` },
    { label: "待处理工单", value: String(actionable), hint: actionable > 0 ? "优先处理派单、返修和退款说明" : "暂无待处理派单" },
    { label: "运行中工单", value: String(running), hint: running > 0 ? "按交付时限优先处理" : "暂无进行中的派单" },
    { label: "今日可接容量", value: `${Math.max(0, totalCapacity - usedCapacity)} 单`, hint: `总容量 ${totalCapacity} 单` },
    { label: "待结算金额", value: settlement.pendingLabel, hint: settlement.blockedAmountInCents > 0 ? `冻结 ${settlement.blockedLabel}` : "验收后进入结算" }
  ];
}

export const ownerOrderFilterOptions: Array<{ label: string; value: OwnerOrderFilterValue }> = [
  { label: "全部", value: "all" },
  { label: "待接单", value: "assigned" },
  { label: "进行中", value: "in_progress" },
  { label: "待修改", value: "revision" },
  { label: "待验收", value: "awaiting_acceptance" },
  { label: "退款中", value: "refund" },
  { label: "已完成", value: "completed" }
];

export function normalizeOwnerOrderFilter(value: string | null | undefined): OwnerOrderFilterValue {
  return ownerOrderFilterOptions.some((item) => item.value === value) ? value as OwnerOrderFilterValue : "all";
}

export function buildOwnerOrderBuckets(orders: OwnerOrderListItem[]): OwnerOrderBucket[] {
  return ownerOrderFilterOptions.map((option) => ({
    ...option,
    count: option.value === "all" ? orders.length : orders.filter((order) => order.ownerStatus === option.value).length,
    href: option.value === "all" ? "/studio/orders" : `/studio/orders?status=${option.value}`
  }));
}

function filterOwnerOrders(orders: OwnerOrderListItem[], status: OwnerOrderFilterValue | undefined): OwnerOrderListItem[] {
  const normalized = normalizeOwnerOrderFilter(status);
  if (normalized === "all") return orders;
  return orders.filter((order) => order.ownerStatus === normalized);
}

function mapWorkerRow(row: OwnerWorkerRow, orders: OwnerOrderListItem[]): OwnerWorkerListItem {
  const digitalWorkerId = String(row.digitalWorkerId);
  const capacity = row.capacity as { maxConcurrentTasks?: number; dailyTaskLimit?: number } | undefined;
  const workingHours = row.workingHours as {
    timezone?: string;
    weeklyWindows?: Array<{ weekday: number; startTime: string; endTime: string }>;
    label?: string;
  } | undefined;
  const adapterConfig = asRecord(row.adapterConfig);
  const workerOrders = orders.filter((order) => order.digitalWorkerId === digitalWorkerId);
  const activeOrderCount = workerOrders.filter((order) =>
    ["assigned", "in_progress", "delivered_to_platform", "quality_checking"].includes(order.orderStatus)
  ).length;
  const completedOrderCount = workerOrders.filter((order) => ["completed", "closed"].includes(order.orderStatus)).length;
  const isAcceptable = String(row.listingStatus) === "listed" && String(row.verificationStatus) === "passed";
  return {
    digitalWorkerId,
    name: String(row.name),
    serviceCategory: String(row.serviceCategory),
    integrationMode: maybeString(adapterConfig.integrationMode),
    bridgePlatform: maybeString(adapterConfig.bridgePlatform),
    adapterType: maybeString(adapterConfig.provider ?? adapterConfig.adapterType),
    testStatus: maybeString(adapterConfig.testStatus),
    lastTestAt: maybeString(adapterConfig.lastTestAt),
    lastTestError: maybeString(adapterConfig.lastTestError),
    lastTestSummary: maybeString(adapterConfig.lastTestSummary),
    testRunId: maybeString(adapterConfig.testRunId),
    lastTestExternalRunId: maybeString(adapterConfig.lastTestExternalRunId),
    listingStatus: String(row.listingStatus),
    listingStatusLabel: formatListingStatus(String(row.listingStatus)),
    verificationStatus: String(row.verificationStatus),
    verificationStatusLabel: formatVerificationStatus(String(row.verificationStatus)),
    workingHoursLabel: formatWorkingHours(workingHours),
    capacityLabel: `并发 ${capacity?.maxConcurrentTasks ?? 0} / 日限 ${capacity?.dailyTaskLimit ?? 0}`,
    maxConcurrentTasks: capacity?.maxConcurrentTasks ?? 0,
    dailyTaskLimit: capacity?.dailyTaskLimit ?? 0,
    availableTodayLabel: isAcceptable ? `${Math.max(0, (capacity?.dailyTaskLimit ?? 0) - activeOrderCount)} 单` : "审核后可用",
    activeOrderCount,
    completedOrderCount,
    successRateLabel: workerOrders.length > 0 ? `${Math.round((completedOrderCount / workerOrders.length) * 100)}%` : "暂无",
    taskScopes: getWorkerTaskScopes(String(row.serviceCategory), adapterConfig)
  };
}

function mapOwnerOrderRow(
  row: Record<string, unknown>,
  settlements: Array<Record<string, unknown>>
): OwnerOrderListItem {
  const snapshot = row.snapshot as OrderLifecycleSnapshot | undefined;
  const settlement = settlements.find((item) => String(item.orderId) === String(row.orderId));
  const ownerIncomeCents = Number(settlement?.ownerIncomeCents ?? calculateOwnerIncome(Number(row.amountInCents)));
  const orderStatus = String(row.orderStatus);
  const workOrderStatus = String(row.workOrderStatus);
  const qualityCheckStatus = String(row.qualityCheckStatus);
  const refundStatus = String(row.refundStatus);
  const settlementStatus = String(row.settlementStatus);
  const ownerStatus = getOwnerOrderStatus({ orderStatus, workOrderStatus, qualityCheckStatus, refundStatus, settlementStatus });
  return {
    orderId: String(row.orderId),
    orderNo: String(row.orderNo),
    taskTitle: maybeString(row.taskTitle) ?? String(row.taskProductId),
    employerName: maybeString(row.employerName) ?? String(row.employerId),
    digitalWorkerId: maybeString(row.digitalWorkerId),
    workerName: maybeString(row.workerName),
    amountInCents: Number(row.amountInCents),
    ownerIncomeCents,
    orderStatus,
    orderStatusLabel: formatOrderStatus(orderStatus),
    workOrderStatus,
    qualityCheckStatus,
    refundStatus,
    settlementStatus,
    priorityLabel: getOwnerPriorityLabel({ orderStatus, workOrderStatus, qualityCheckStatus, refundStatus, settlementStatus }),
    nextAction: getOwnerNextAction({ orderStatus, workOrderStatus, qualityCheckStatus, refundStatus, settlementStatus }),
    ownerStatus,
    ownerStatusLabel: getOwnerOrderStatusLabel(ownerStatus),
    deadlineLabel: getDeadlineLabel(snapshot),
    updatedAt: toIso(row.updatedAt)
  };
}

function mapOwnerOrderDetail(
  orderRow: Record<string, unknown>,
  dispatchRow: Record<string, unknown> | undefined,
  callbackRows: Array<Record<string, unknown>>,
  settlementRow: Record<string, unknown> | undefined
): OwnerOrderDetailView {
  const snapshot = orderRow.snapshot as OrderLifecycleSnapshot | undefined;
  const base = mapOwnerOrderRow(orderRow, settlementRow ? [{ ...settlementRow, orderId: orderRow.orderId }] : []);
  return {
    ...base,
    requirementFields: mapRequirementFields(snapshot),
    requirementAttachments: mapAttachments(snapshot?.requirement?.attachments),
    dispatch: dispatchRow ? mapDispatch(dispatchRow) : undefined,
    deliveries: (snapshot?.deliveries ?? []).map((delivery) => ({
      id: delivery.id,
      submittedAt: delivery.submittedAt,
      summary: delivery.summary,
      attachments: mapAttachments(delivery.attachments),
      isRevisionDelivery: Boolean(delivery.isRevisionDelivery)
    })),
    callbacks: callbackRows.map(mapCallback),
    materialRequests: (snapshot?.materialRequests ?? []).map((request) => ({
      id: request.id,
      requestedAt: request.requestedAt,
      message: request.message,
      status: request.status,
      answer: request.answer,
      answeredAt: request.answeredAt
    })),
    revisionRequests: (snapshot?.revisionRequests ?? []).map((request) => ({
      id: request.id,
      requestedAt: request.requestedAt,
      reason: request.reason,
      status: request.status
    })),
    refundCases: (snapshot?.refundCases ?? []).map((refund) => ({
      id: refund.id,
      requestedAt: refund.requestedAt,
      reason: refund.reason,
      requestedAmountInCents: refund.requestedAmountInCents,
      approvedAmountInCents: refund.approvedAmountInCents,
      status: refund.status,
      evidence: mapAttachments(refund.evidence)
    })),
    settlement: settlementRow ? mapSettlement(settlementRow) : undefined,
    timeline: buildOwnerTimeline(base, dispatchRow, callbackRows)
  };
}

function mapRequirementFields(snapshot: OrderLifecycleSnapshot | undefined): Array<{ label: string; value: string }> {
  return Object.entries(snapshot?.requirement?.fields ?? {}).map(([label, value]) => ({
    label,
    value: String(value)
  }));
}

function mapDispatch(row: Record<string, unknown>): OwnerDispatchView {
  return {
    workOrderId: String(row.workOrderId),
    deadlineAt: toIso(row.deadlineAt),
    acceptedAt: toIso(row.acceptedAt),
    dispatchStatus: String(row.dispatchStatus ?? "pending")
  };
}

function mapCallback(row: Record<string, unknown>): OwnerCallbackView {
  const payload = row.payload as AgentCallbackPayload | undefined;
  return {
    callbackId: String(row.callbackId),
    status: payload?.status ?? String(row.status),
    receivedAt: toIso(row.receivedAt),
    appliedAt: maybeIso(row.appliedAt),
    failureReason: maybeString(row.failureReason) ?? payload?.failureReason ?? payload?.needsMoreMaterialMessage,
    deliverySummary: payload?.delivery?.summary,
    logSummary: payload?.logSummary
  };
}

function mapSettlement(row: Record<string, unknown>): OwnerSettlementView {
  return {
    grossAmountCents: Number(row.grossAmountCents),
    refundAmountCents: Number(row.refundAmountCents),
    ownerIncomeCents: Number(row.ownerIncomeCents),
    status: String(row.status),
    blockedReason: maybeString(row.blockedReason)
  };
}

function buildOwnerTimeline(
  order: OwnerOrderListItem,
  dispatchRow: Record<string, unknown> | undefined,
  callbackRows: Array<Record<string, unknown>>
): Array<{ label: string; detail: string; done: boolean }> {
  return [
    { label: "平台派单", detail: dispatchRow ? "已派给数字员工" : "等待平台派单", done: Boolean(dispatchRow) },
    { label: "数字员工接单", detail: dispatchRow ? formatDateTime(dispatchRow.acceptedAt) : "待接单", done: Boolean(dispatchRow) },
    { label: "结果交付", detail: callbackRows[0] ? formatDateTime(callbackRows[0].receivedAt) : "等待交付", done: callbackRows.length > 0 },
    { label: "平台质检", detail: formatStatus(order.qualityCheckStatus), done: ["passed", "failed"].includes(order.qualityCheckStatus) },
    { label: "结算处理", detail: formatStatus(order.settlementStatus), done: order.settlementStatus === "settled" }
  ];
}

function mapAttachments(value: unknown): OwnerAttachmentView[] {
  const attachments = Array.isArray(value) ? value as AttachmentRef[] : [];
  return attachments.map((attachment) => ({
    id: attachment.id,
    name: attachment.name,
    sizeLabel: typeof attachment.sizeInBytes === "number" ? formatBytes(attachment.sizeInBytes) : undefined
  }));
}

function getOwnerPriorityLabel(statuses: Pick<OwnerOrderListItem,
  "orderStatus" | "workOrderStatus" | "qualityCheckStatus" | "refundStatus" | "settlementStatus"
>): string {
  if (statuses.refundStatus !== "none") return "退款处理中";
  if (statuses.settlementStatus === "blocked") return "结算冻结";
  if (statuses.qualityCheckStatus === "pending") return "等待平台质检";
  if (statuses.workOrderStatus === "in_progress") return "正在执行";
  return "正常";
}

function getOwnerNextAction(statuses: Pick<OwnerOrderListItem,
  "orderStatus" | "workOrderStatus" | "qualityCheckStatus" | "refundStatus" | "settlementStatus"
>): string {
  if (statuses.refundStatus !== "none") return "查看退款影响";
  if (statuses.orderStatus === "revision_requested") return "按修改意见重新交付";
  if (statuses.qualityCheckStatus === "pending") return "等待质检";
  if (statuses.workOrderStatus === "in_progress") return "关注交付时限";
  if (statuses.settlementStatus === "settleable") return "等待结算";
  return "查看详情";
}

function getOwnerOrderStatus(statuses: Pick<OwnerOrderListItem,
  "orderStatus" | "workOrderStatus" | "qualityCheckStatus" | "refundStatus" | "settlementStatus"
>): OwnerOrderFilterValue {
  if (statuses.refundStatus !== "none" || statuses.orderStatus === "refund_requested" || statuses.orderStatus === "arbitration") return "refund";
  if (statuses.orderStatus === "revision_requested" || statuses.workOrderStatus === "revision_in_progress") return "revision";
  if (statuses.orderStatus === "awaiting_acceptance" || statuses.qualityCheckStatus === "passed") return "awaiting_acceptance";
  if (statuses.orderStatus === "assigned" || statuses.workOrderStatus === "assigned" || statuses.workOrderStatus === "accepted") return "assigned";
  if (["in_progress", "delivered_to_platform", "quality_checking"].includes(statuses.orderStatus) ||
    ["in_progress", "delivered"].includes(statuses.workOrderStatus) ||
    statuses.qualityCheckStatus === "pending") return "in_progress";
  if (statuses.orderStatus === "completed" || statuses.orderStatus === "closed" || statuses.settlementStatus === "settled") return "completed";
  return "in_progress";
}

function getOwnerOrderStatusLabel(status: OwnerOrderFilterValue): string {
  return ownerOrderFilterOptions.find((item) => item.value === status)?.label ?? "进行中";
}

function getDeadlineLabel(snapshot: OrderLifecycleSnapshot | undefined): string {
  const submittedAt = snapshot?.requirement?.submittedAt;
  if (!submittedAt) return "待确认";
  return formatDateTime(submittedAt);
}

function formatWorkingHours(value: {
  timezone?: string;
  weeklyWindows?: Array<{ weekday: number; startTime: string; endTime: string }>;
  label?: string;
} | undefined): string {
  if (value?.label) return value.label;
  const first = value?.weeklyWindows?.[0];
  if (!first) return "未设置";
  const allDay = value.weeklyWindows?.length === 7 && value.weeklyWindows.every((item) => item.startTime === "00:00" && item.endTime === "23:59");
  if (allDay) return "全天候";
  return `周${first.weekday} ${first.startTime}-${first.endTime}`;
}

function getWorkerTaskScopes(serviceCategory: string, adapterConfig: { taskScopes?: unknown } | undefined): string[] {
  const taskScopes = adapterConfig?.taskScopes;
  if (Array.isArray(taskScopes)) {
    const normalized = taskScopes
      .map((item) => maybeString(item))
      .filter((item): item is string => Boolean(item));
    if (normalized.length > 0) return normalized;
  }
  return getTaskScopes(serviceCategory);
}

function getTaskScopes(serviceCategory: string): string[] {
  const scopes: Record<string, string[]> = {
    customer_service: ["私域咨询", "售后跟进", "标签整理"],
    ecommerce_copywriting: ["商品标题", "主图卖点", "详情页文案"],
    sales_script: ["销售跟进", "异议处理", "成交话术"],
    business_proposal: ["需求分析", "报价方案", "客户确认文档"],
    social_seed_content: ["小红书标题", "正文初稿", "话题标签"],
    sales_ops: ["线索分层", "跟进建议", "CRM 备注"],
    data_ops: ["表格清洗", "标签归类", "异常标记"],
    custom_workflow: ["任务处理", "结果说明"]
  };
  return scopes[serviceCategory] ?? ["任务处理", "结果说明"];
}

function formatListingStatus(status: string): string {
  if (status === "listed") return "可接单";
  if (status === "paused") return "暂停接单";
  return "未上架";
}

function formatVerificationStatus(status: string): string {
  if (status === "passed") return "已审核";
  if (status === "pending") return "待审核";
  return "需补充";
}

function formatOrderStatus(status: string): string {
  const labels: Record<string, string> = {
    assigned: "已派单",
    in_progress: "执行中",
    delivered_to_platform: "待平台质检",
    quality_checking: "平台质检中",
    awaiting_acceptance: "待雇主验收",
    completed: "已完成",
    revision_requested: "雇主要求修改",
    refund_requested: "退款处理中",
    arbitration: "平台介入",
    closed: "已关闭"
  };
  return labels[status] ?? status;
}

function formatStatus(status: string): string {
  const labels: Record<string, string> = {
    applied: "已记录",
    blocked: "已冻结",
    delivered: "已交付",
    failed: "异常",
    in_progress: "执行中",
    not_required: "无需质检",
    not_settleable: "暂不可结算",
    passed: "已通过",
    pending: "待处理",
    requested: "已申请",
    settleable: "可结算"
  };
  return labels[status] ?? status;
}

function calculateOwnerIncome(amountInCents: number): number {
  return Math.round(amountInCents * 0.9);
}

function formatCny(amountInCents: number): string {
  if (amountInCents % 100 === 0) {
    return `¥${(amountInCents / 100).toLocaleString("zh-CN")}`;
  }

  return `¥${(amountInCents / 100).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function formatDateTime(value: unknown): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(String(value)));
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function maybeString(value: unknown): string | undefined {
  return value === null || value === undefined ? undefined : String(value);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function maybeIso(value: unknown): string | undefined {
  return value === null || value === undefined ? undefined : toIso(value);
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}
