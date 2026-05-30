import { and, desc, eq, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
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

export interface OwnerWorkbenchSummary {
  ownerId: string;
  stats: OwnerWorkbenchStat[];
  workers: OwnerWorkerListItem[];
  orders: OwnerOrderListItem[];
  settlement: OwnerSettlementSummary;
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
  deadlineLabel: string;
  updatedAt: string;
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

const OWNER_CHILD_LIMIT = 20;
let ownerWorkbenchDb: OwnerWorkbenchDb | undefined;

export async function getOwnerWorkbenchSummary(
  ownerId: string,
  db?: OwnerWorkbenchDb
): Promise<OwnerWorkbenchSummary> {
  const [workers, orders, settlement] = await Promise.all([
    listOwnerWorkers(ownerId, db),
    listOwnerOrders(ownerId, { pageSize: 6 }, db),
    getOwnerSettlementSummary(ownerId, db)
  ]);

  return {
    ownerId,
    stats: buildOwnerStats(workers, orders, settlement),
    workers: workers.slice(0, 4),
    orders,
    settlement
  };
}

export async function listOwnerWorkers(
  ownerId: string,
  db?: OwnerWorkbenchDb
): Promise<OwnerWorkerListItem[]> {
  if (!db && !process.env.DATABASE_URL) {
    return listSeedOwnerWorkers(ownerId);
  }

  const queryDb = db ?? getOwnerWorkbenchDb();
  const rows = await queryDb.select({
    digitalWorkerId: digitalWorkers.digitalWorkerId,
    name: digitalWorkers.name,
    serviceCategory: digitalWorkers.serviceCategory,
    listingStatus: digitalWorkers.listingStatus,
    verificationStatus: digitalWorkers.verificationStatus,
    workingHours: digitalWorkers.workingHours,
    capacity: digitalWorkers.capacity
  })
    .from(digitalWorkers)
    .where(eq(digitalWorkers.ownerId, ownerId))
    .orderBy(desc(digitalWorkers.createdAt), desc(digitalWorkers.digitalWorkerId));

  const orders = await listOwnerOrders(ownerId, { pageSize: 100 }, db);
  return rows.map((row: Record<string, unknown>) => mapWorkerRow(row, orders));
}

export async function listOwnerOrders(
  ownerId: string,
  options: { pageSize?: number } = {},
  db?: OwnerWorkbenchDb
): Promise<OwnerOrderListItem[]> {
  if (!db && !process.env.DATABASE_URL) {
    return listSeedOwnerOrders(ownerId, options);
  }

  const queryDb = db ?? getOwnerWorkbenchDb();
  const limit = Math.min(Math.max(options.pageSize ?? 20, 1), 100);
  const rows = await queryDb.select({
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
    .limit(limit);

  const settlements = await listOwnerSettlementRows(ownerId, db);
  return rows.map((row: Record<string, unknown>) => mapOwnerOrderRow(row, settlements));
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
  const orderRows = await queryDb.select({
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
    .limit(1);

  const orderRow = orderRows[0] as Record<string, unknown> | undefined;
  if (!orderRow) return null;

  const orderId = String(orderRow.orderId);
  const [dispatchRows, callbackRows, settlementRows] = await Promise.all([
    queryDb.select({
      workOrderId: dispatchExecutions.workOrderId,
      deadlineAt: dispatchExecutions.deadlineAt,
      acceptedAt: dispatchExecutions.acceptedAt,
      dispatchStatus: dispatchExecutions.dispatchStatus
    }).from(dispatchExecutions)
      .where(and(eq(dispatchExecutions.ownerId, ownerId), eq(dispatchExecutions.orderId, orderId)))
      .limit(1),
    queryDb.select({
      callbackId: callbackReceipts.callbackId,
      payload: callbackReceipts.payload,
      receivedAt: callbackReceipts.receivedAt,
      status: callbackReceipts.status,
      failureReason: callbackReceipts.failureReason,
      appliedAt: callbackReceipts.appliedAt
    }).from(callbackReceipts)
      .where(eq(callbackReceipts.orderId, orderId))
      .orderBy(desc(callbackReceipts.receivedAt), desc(callbackReceipts.callbackId))
      .limit(OWNER_CHILD_LIMIT),
    queryDb.select({
      grossAmountCents: settlementRecords.grossAmountCents,
      refundAmountCents: settlementRecords.refundAmountCents,
      ownerIncomeCents: settlementRecords.ownerIncomeCents,
      status: settlementRecords.status,
      blockedReason: settlementRecords.blockedReason
    }).from(settlementRecords)
      .where(and(eq(settlementRecords.ownerId, ownerId), eq(settlementRecords.orderId, orderId)))
      .limit(1)
  ]);

  return mapOwnerOrderDetail(orderRow, dispatchRows[0], callbackRows, settlementRows[0]);
}

export async function getOwnerSettlementSummary(
  ownerId: string,
  db?: OwnerWorkbenchDb
): Promise<OwnerSettlementSummary> {
  const rows = await listOwnerSettlementRows(ownerId, db);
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

function listSeedOwnerWorkers(ownerId: string): OwnerWorkerListItem[] {
  const orders = listSeedOwnerOrders(ownerId, { pageSize: 100 });
  return seedDigitalWorkers
    .filter((worker) => worker.ownerId === ownerId)
    .map((worker) => mapWorkerRow(worker, orders));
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
  return queryDb.select({
    orderId: settlementRecords.orderId,
    grossAmountCents: settlementRecords.grossAmountCents,
    refundAmountCents: settlementRecords.refundAmountCents,
    ownerIncomeCents: settlementRecords.ownerIncomeCents,
    status: settlementRecords.status,
    blockedReason: settlementRecords.blockedReason
  })
    .from(settlementRecords)
    .where(eq(settlementRecords.ownerId, ownerId));
}

function getOwnerWorkbenchDb(): OwnerWorkbenchDb {
  if (!ownerWorkbenchDb) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to read owner workbench.");
    }
    const pool = mysql.createPool(databaseUrl);
    ownerWorkbenchDb = drizzle(pool, { mode: "default" }) as unknown as OwnerWorkbenchDb;
  }

  return ownerWorkbenchDb;
}

function buildOwnerStats(
  workers: OwnerWorkerListItem[],
  orders: OwnerOrderListItem[],
  settlement: OwnerSettlementSummary
): OwnerWorkbenchStat[] {
  const listed = workers.filter((worker) => worker.listingStatus === "listed").length;
  const available = workers.filter((worker) => worker.listingStatus === "listed" && worker.verificationStatus === "passed").length;
  const running = orders.filter((order) => ["assigned", "in_progress", "delivered_to_platform", "quality_checking"].includes(order.orderStatus)).length;
  const totalCapacity = workers.reduce((sum, worker) => sum + worker.dailyTaskLimit, 0);
  const usedCapacity = workers.reduce((sum, worker) => sum + worker.activeOrderCount, 0);
  return [
    { label: "在售数字员工", value: String(listed), hint: `${available} 个可接单` },
    { label: "运行中工单", value: String(running), hint: running > 0 ? "按交付时限优先处理" : "暂无进行中的派单" },
    { label: "今日可接容量", value: `${Math.max(0, totalCapacity - usedCapacity)} 单`, hint: `总容量 ${totalCapacity} 单` },
    { label: "待结算金额", value: settlement.pendingLabel, hint: settlement.blockedAmountInCents > 0 ? `冻结 ${settlement.blockedLabel}` : "验收后进入结算" }
  ];
}

function mapWorkerRow(row: Record<string, unknown>, orders: OwnerOrderListItem[]): OwnerWorkerListItem {
  const digitalWorkerId = String(row.digitalWorkerId);
  const capacity = row.capacity as { maxConcurrentTasks?: number; dailyTaskLimit?: number } | undefined;
  const workingHours = row.workingHours as { timezone?: string; weeklyWindows?: Array<{ weekday: number; startTime: string; endTime: string }> } | undefined;
  const workerOrders = orders.filter((order) => order.digitalWorkerId === digitalWorkerId);
  const activeOrderCount = workerOrders.filter((order) =>
    ["assigned", "in_progress", "delivered_to_platform", "quality_checking"].includes(order.orderStatus)
  ).length;
  const completedOrderCount = workerOrders.filter((order) => ["completed", "closed"].includes(order.orderStatus)).length;
  return {
    digitalWorkerId,
    name: String(row.name),
    serviceCategory: String(row.serviceCategory),
    listingStatus: String(row.listingStatus),
    listingStatusLabel: formatListingStatus(String(row.listingStatus)),
    verificationStatus: String(row.verificationStatus),
    verificationStatusLabel: formatVerificationStatus(String(row.verificationStatus)),
    workingHoursLabel: formatWorkingHours(workingHours),
    capacityLabel: `并发 ${capacity?.maxConcurrentTasks ?? 0} / 日限 ${capacity?.dailyTaskLimit ?? 0}`,
    maxConcurrentTasks: capacity?.maxConcurrentTasks ?? 0,
    dailyTaskLimit: capacity?.dailyTaskLimit ?? 0,
    availableTodayLabel: `${Math.max(0, (capacity?.dailyTaskLimit ?? 0) - activeOrderCount)} 单`,
    activeOrderCount,
    completedOrderCount,
    successRateLabel: workerOrders.length > 0 ? `${Math.round((completedOrderCount / workerOrders.length) * 100)}%` : "暂无",
    taskScopes: getTaskScopes(String(row.serviceCategory))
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
    status: String(row.status),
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
  if (statuses.qualityCheckStatus === "pending") return "等待质检";
  if (statuses.workOrderStatus === "in_progress") return "关注交付时限";
  if (statuses.settlementStatus === "settleable") return "等待结算";
  return "查看详情";
}

function getDeadlineLabel(snapshot: OrderLifecycleSnapshot | undefined): string {
  const submittedAt = snapshot?.requirement?.submittedAt;
  if (!submittedAt) return "待确认";
  return formatDateTime(submittedAt);
}

function formatWorkingHours(value: { timezone?: string; weeklyWindows?: Array<{ weekday: number; startTime: string; endTime: string }> } | undefined): string {
  const first = value?.weeklyWindows?.[0];
  if (!first) return "未设置";
  const allDay = value.weeklyWindows?.length === 7 && value.weeklyWindows.every((item) => item.startTime === "00:00" && item.endTime === "23:59");
  if (allDay) return "全天候";
  return `周${first.weekday} ${first.startTime}-${first.endTime}`;
}

function getTaskScopes(serviceCategory: string): string[] {
  const scopes: Record<string, string[]> = {
    ecommerce_copywriting: ["商品标题", "主图卖点", "详情页文案"],
    sales_script: ["销售跟进", "异议处理", "成交话术"],
    business_proposal: ["需求分析", "报价方案", "客户确认文档"],
    social_seed_content: ["小红书标题", "正文初稿", "话题标签"]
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

function maybeIso(value: unknown): string | undefined {
  return value === null || value === undefined ? undefined : toIso(value);
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}
