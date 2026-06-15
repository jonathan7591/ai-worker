import { and, desc, eq, lt, or } from "drizzle-orm";
import {
  digitalWorkers,
  fulfillmentOrders,
  platformUsers,
  taskProducts
} from "../../db/schema";
import {
  seedDigitalWorkers,
  seedOrderSnapshots,
  seedPlatformUsers,
  seedTaskProducts
} from "../../db/seed-data";
import {
  createCursorPage,
  decodeCursor,
  getCursorPageLimit,
  type CursorPageResult
} from "./cursor-pagination";
import { getSharedDrizzleDb } from "../../db/mysql";

export interface AdminOrderListFilters {
  orderStatus?: string;
  orderStatuses?: string[];
  paymentStatus?: string;
  workOrderStatus?: string;
  ownerId?: string;
  employerId?: string;
  cursor?: string;
  pageSize?: number;
}

export interface AdminOrderListItem {
  orderId: string;
  orderNo: string;
  taskProductId: string;
  taskTitle?: string;
  taskType?: string;
  employerId: string;
  employerName?: string;
  ownerId?: string;
  digitalWorkerId?: string;
  workerName?: string;
  amountInCents: number;
  orderStatus: string;
  paymentStatus: string;
  workOrderStatus: string;
  qualityCheckStatus: string;
  refundStatus: string;
  aftersalesStatus: string;
  settlementStatus: string;
  createdAt: string;
  updatedAt: string;
  riskLevel: "normal" | "warning" | "critical";
  priorityReason: string;
  nextAction: string;
  waitTimeLabel: string;
  queueBucket: "quality" | "refund" | "exception" | "settlement" | "fulfillment" | "normal";
}

export interface AdminOrderReadDb {
  select(selection: Record<string, unknown>): {
    from(table: unknown): {
      leftJoin(table: unknown, condition: unknown): {
        leftJoin(table: unknown, condition: unknown): {
          leftJoin(table: unknown, condition: unknown): {
            where(condition: unknown): {
              orderBy(...columns: unknown[]): {
                limit(limit: number): Promise<Array<Record<string, unknown>>>;
              };
            };
          };
        };
      };
    };
  };
}

let adminOrderReadDb: AdminOrderReadDb | undefined;

export const adminRefundQueueOrderStatuses = ["refund_requested", "arbitration"];

export async function listAdminOrders(
  filters: AdminOrderListFilters,
  db?: AdminOrderReadDb
): Promise<CursorPageResult<AdminOrderListItem>> {
  if (!db && !process.env.DATABASE_URL) {
    return listSeedAdminOrders(filters);
  }

  const queryDb = db ?? getAdminOrderReadDb();
  const limit = getCursorPageLimit(filters.pageSize);
  const rows = await queryDb.select({
    orderId: fulfillmentOrders.orderId,
    orderNo: fulfillmentOrders.orderNo,
    taskProductId: fulfillmentOrders.taskProductId,
    taskTitle: taskProducts.title,
    taskType: taskProducts.taskType,
    employerId: fulfillmentOrders.employerId,
    employerName: platformUsers.displayName,
    ownerId: fulfillmentOrders.ownerId,
    digitalWorkerId: fulfillmentOrders.digitalWorkerId,
    workerName: digitalWorkers.name,
    amountInCents: fulfillmentOrders.amountInCents,
    orderStatus: fulfillmentOrders.orderStatus,
    paymentStatus: fulfillmentOrders.paymentStatus,
    workOrderStatus: fulfillmentOrders.workOrderStatus,
    qualityCheckStatus: fulfillmentOrders.qualityCheckStatus,
    refundStatus: fulfillmentOrders.refundStatus,
    aftersalesStatus: fulfillmentOrders.aftersalesStatus,
    settlementStatus: fulfillmentOrders.settlementStatus,
    createdAt: fulfillmentOrders.createdAt,
    updatedAt: fulfillmentOrders.updatedAt
  })
    .from(fulfillmentOrders)
    .leftJoin(taskProducts, eq(fulfillmentOrders.taskProductId, taskProducts.taskProductId))
    .leftJoin(platformUsers, eq(fulfillmentOrders.employerId, platformUsers.userId))
    .leftJoin(digitalWorkers, eq(fulfillmentOrders.digitalWorkerId, digitalWorkers.digitalWorkerId))
    .where(buildAdminOrderWhere(filters))
    .orderBy(desc(fulfillmentOrders.createdAt), desc(fulfillmentOrders.orderId))
    .limit(limit + 1);

  return createCursorPage(rows.map(mapAdminOrderRow).sort(compareAdminOrderPriority), { pageSize: limit }, (item) => ({
    sortAt: item.createdAt,
    id: item.orderId
  }));
}

export function listSeedAdminOrders(filters: AdminOrderListFilters): CursorPageResult<AdminOrderListItem> {
  const cursor = decodeCursor(filters.cursor);
  const filtered = seedOrderSnapshots
    .filter((order) => !filters.orderStatus || order.orderStatus === filters.orderStatus)
    .filter((order) => !filters.orderStatuses?.length || filters.orderStatuses.includes(order.orderStatus))
    .filter((order) => !filters.paymentStatus || order.paymentStatus === filters.paymentStatus)
    .filter((order) => !filters.workOrderStatus || order.workOrderStatus === filters.workOrderStatus)
    .filter((order) => !filters.ownerId || order.ownerId === filters.ownerId)
    .filter((order) => !filters.employerId || order.employerId === filters.employerId)
    .map((order) => mapSeedOrder(order))
    .sort(compareAdminOrderPriority)
    .filter((item) => !cursor || isAfterCursor(item, cursor))
    .slice(0, getCursorPageLimit(filters.pageSize) + 1);

  return createCursorPage(filtered, filters, (item) => ({
    sortAt: item.createdAt,
    id: item.orderId
  }));
}

function getAdminOrderReadDb(): AdminOrderReadDb {
  if (!adminOrderReadDb) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to read admin order list.");
    }
    adminOrderReadDb = getSharedDrizzleDb<AdminOrderReadDb>(databaseUrl);
  }

  return adminOrderReadDb;
}

function buildAdminOrderWhere(filters: AdminOrderListFilters): unknown {
  const cursor = decodeCursor(filters.cursor);
  const conditions = [
    filters.orderStatus ? eq(fulfillmentOrders.orderStatus, filters.orderStatus) : undefined,
    filters.orderStatuses?.length ? or(...filters.orderStatuses.map((status) => eq(fulfillmentOrders.orderStatus, status))) : undefined,
    filters.paymentStatus ? eq(fulfillmentOrders.paymentStatus, filters.paymentStatus) : undefined,
    filters.workOrderStatus ? eq(fulfillmentOrders.workOrderStatus, filters.workOrderStatus) : undefined,
    filters.ownerId ? eq(fulfillmentOrders.ownerId, filters.ownerId) : undefined,
    filters.employerId ? eq(fulfillmentOrders.employerId, filters.employerId) : undefined,
    cursor ? or(
      lt(fulfillmentOrders.createdAt, new Date(cursor.sortAt)),
      and(
        eq(fulfillmentOrders.createdAt, new Date(cursor.sortAt)),
        lt(fulfillmentOrders.orderId, cursor.id)
      )
    ) : undefined
  ].filter(Boolean);

  return conditions.length > 0 ? and(...conditions) : undefined;
}

function mapAdminOrderRow(row: Record<string, unknown>): AdminOrderListItem {
  const item: AdminOrderListItem = {
    orderId: String(row.orderId),
    orderNo: String(row.orderNo),
    taskProductId: String(row.taskProductId),
    taskTitle: maybeString(row.taskTitle),
    taskType: maybeString(row.taskType),
    employerId: String(row.employerId),
    employerName: maybeString(row.employerName),
    ownerId: maybeString(row.ownerId),
    digitalWorkerId: maybeString(row.digitalWorkerId),
    workerName: maybeString(row.workerName),
    amountInCents: Number(row.amountInCents),
    orderStatus: String(row.orderStatus),
    paymentStatus: String(row.paymentStatus),
    workOrderStatus: String(row.workOrderStatus),
    qualityCheckStatus: String(row.qualityCheckStatus),
    refundStatus: String(row.refundStatus),
    aftersalesStatus: String(row.aftersalesStatus),
    settlementStatus: String(row.settlementStatus),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
    riskLevel: "normal",
    priorityReason: "正常履约",
    nextAction: "查看订单",
    waitTimeLabel: getWaitTimeLabel(toIso(row.createdAt)),
    queueBucket: "normal"
  };

  return {
    ...item,
    ...deriveAdminOrderSignals(item)
  };
}

function mapSeedOrder(order: typeof seedOrderSnapshots[number]): AdminOrderListItem {
  const product = seedTaskProducts.find((item) => item.taskProductId === order.taskProductId);
  const employer = seedPlatformUsers.find((item) => item.userId === order.employerId);
  const worker = seedDigitalWorkers.find((item) => item.digitalWorkerId === order.digitalWorkerId);
  const item: AdminOrderListItem = {
    orderId: order.orderId,
    orderNo: order.orderNo,
    taskProductId: order.taskProductId,
    taskTitle: product?.title,
    taskType: product?.taskType,
    employerId: order.employerId,
    employerName: employer?.displayName,
    ownerId: order.ownerId,
    digitalWorkerId: order.digitalWorkerId,
    workerName: worker?.name,
    amountInCents: order.amountInCents,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    workOrderStatus: order.workOrderStatus,
    qualityCheckStatus: order.qualityCheckStatus,
    refundStatus: order.refundStatus,
    aftersalesStatus: order.aftersalesStatus,
    settlementStatus: order.settlementStatus,
    createdAt: order.requirement?.submittedAt ?? "2026-05-26T08:00:00.000Z",
    updatedAt: order.requirement?.submittedAt ?? "2026-05-26T08:00:00.000Z",
    riskLevel: "normal",
    priorityReason: "正常履约",
    nextAction: "查看订单",
    waitTimeLabel: getWaitTimeLabel(order.requirement?.submittedAt ?? "2026-05-26T08:00:00.000Z"),
    queueBucket: "normal"
  };

  return {
    ...item,
    ...deriveAdminOrderSignals(item)
  };
}

function compareAdminOrderCursorDesc(left: AdminOrderListItem, right: AdminOrderListItem): number {
  if (left.createdAt !== right.createdAt) {
    return right.createdAt.localeCompare(left.createdAt);
  }
  return right.orderId.localeCompare(left.orderId);
}

function isAfterCursor(item: AdminOrderListItem, cursor: { sortAt: string; id: string }): boolean {
  return item.createdAt < cursor.sortAt || (item.createdAt === cursor.sortAt && item.orderId < cursor.id);
}

function deriveAdminOrderSignals(item: Pick<AdminOrderListItem,
  "orderStatus" | "refundStatus" | "qualityCheckStatus" | "workOrderStatus" | "settlementStatus"
>): Pick<AdminOrderListItem, "riskLevel" | "priorityReason" | "nextAction" | "queueBucket"> {
  if (item.refundStatus !== "none") {
    return {
      riskLevel: "critical",
      priorityReason: "退款处理中",
      nextAction: "处理退款",
      queueBucket: "refund"
    };
  }

  if (item.settlementStatus === "blocked") {
    return {
      riskLevel: "critical",
      priorityReason: "结算阻断",
      nextAction: "核对结算",
      queueBucket: "settlement"
    };
  }

  if (item.workOrderStatus === "reassignment_pending" || item.orderStatus === "awaiting_dispatch") {
    return {
      riskLevel: "warning",
      priorityReason: "等待改派",
      nextAction: "处理改派",
      queueBucket: "exception"
    };
  }

  if (item.qualityCheckStatus === "pending") {
    return {
      riskLevel: "warning",
      priorityReason: "等待平台质检",
      nextAction: "质检复核",
      queueBucket: "quality"
    };
  }

  if (item.workOrderStatus === "in_progress") {
    return {
      riskLevel: "normal",
      priorityReason: "数字员工处理中",
      nextAction: "跟进履约",
      queueBucket: "fulfillment"
    };
  }

  return {
    riskLevel: "normal",
    priorityReason: "正常履约",
    nextAction: "查看订单",
    queueBucket: "normal"
  };
}

function compareAdminOrderPriority(left: AdminOrderListItem, right: AdminOrderListItem): number {
  const riskDelta = getRiskWeight(right.riskLevel) - getRiskWeight(left.riskLevel);
  if (riskDelta !== 0) return riskDelta;
  const bucketDelta = getBucketWeight(right.queueBucket) - getBucketWeight(left.queueBucket);
  if (bucketDelta !== 0) return bucketDelta;
  return compareAdminOrderCursorDesc(left, right);
}

function getRiskWeight(risk: AdminOrderListItem["riskLevel"]): number {
  if (risk === "critical") return 3;
  if (risk === "warning") return 2;
  return 1;
}

function getBucketWeight(bucket: AdminOrderListItem["queueBucket"]): number {
  const weights: Record<AdminOrderListItem["queueBucket"], number> = {
    refund: 6,
    settlement: 5,
    exception: 4,
    quality: 3,
    fulfillment: 2,
    normal: 1
  };
  return weights[bucket];
}

function getWaitTimeLabel(createdAt: string): string {
  const elapsed = Date.now() - new Date(createdAt).getTime();
  if (!Number.isFinite(elapsed) || elapsed <= 0) return "刚刚进入队列";
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 60) return `等待 ${Math.max(1, minutes)} 分钟`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `等待 ${hours} 小时`;
  return `等待 ${Math.floor(hours / 24)} 天`;
}

function maybeString(value: unknown): string | undefined {
  return value === null || value === undefined ? undefined : String(value);
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}
