"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.listAdminOrders = listAdminOrders;
exports.listSeedAdminOrders = listSeedAdminOrders;
const drizzle_orm_1 = require("drizzle-orm");
const mysql2_1 = require("drizzle-orm/mysql2");
const promise_1 = __importDefault(require("mysql2/promise"));
const schema_1 = require("../../db/schema");
const seed_data_1 = require("../../db/seed-data");
const cursor_pagination_1 = require("./cursor-pagination");
let adminOrderReadDb;
async function listAdminOrders(filters, db) {
    if (!db && !process.env.DATABASE_URL) {
        return listSeedAdminOrders(filters);
    }
    const queryDb = db ?? getAdminOrderReadDb();
    const limit = (0, cursor_pagination_1.getCursorPageLimit)(filters.pageSize);
    const rows = await queryDb.select({
        orderId: schema_1.fulfillmentOrders.orderId,
        orderNo: schema_1.fulfillmentOrders.orderNo,
        taskProductId: schema_1.fulfillmentOrders.taskProductId,
        taskTitle: schema_1.taskProducts.title,
        taskType: schema_1.taskProducts.taskType,
        employerId: schema_1.fulfillmentOrders.employerId,
        employerName: schema_1.platformUsers.displayName,
        ownerId: schema_1.fulfillmentOrders.ownerId,
        digitalWorkerId: schema_1.fulfillmentOrders.digitalWorkerId,
        workerName: schema_1.digitalWorkers.name,
        amountInCents: schema_1.fulfillmentOrders.amountInCents,
        orderStatus: schema_1.fulfillmentOrders.orderStatus,
        paymentStatus: schema_1.fulfillmentOrders.paymentStatus,
        workOrderStatus: schema_1.fulfillmentOrders.workOrderStatus,
        qualityCheckStatus: schema_1.fulfillmentOrders.qualityCheckStatus,
        refundStatus: schema_1.fulfillmentOrders.refundStatus,
        aftersalesStatus: schema_1.fulfillmentOrders.aftersalesStatus,
        settlementStatus: schema_1.fulfillmentOrders.settlementStatus,
        createdAt: schema_1.fulfillmentOrders.createdAt,
        updatedAt: schema_1.fulfillmentOrders.updatedAt
    })
        .from(schema_1.fulfillmentOrders)
        .leftJoin(schema_1.taskProducts, (0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.taskProductId, schema_1.taskProducts.taskProductId))
        .leftJoin(schema_1.platformUsers, (0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.employerId, schema_1.platformUsers.userId))
        .leftJoin(schema_1.digitalWorkers, (0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.digitalWorkerId, schema_1.digitalWorkers.digitalWorkerId))
        .where(buildAdminOrderWhere(filters))
        .orderBy((0, drizzle_orm_1.desc)(schema_1.fulfillmentOrders.createdAt), (0, drizzle_orm_1.desc)(schema_1.fulfillmentOrders.orderId))
        .limit(limit + 1);
    return (0, cursor_pagination_1.createCursorPage)(rows.map(mapAdminOrderRow), { pageSize: limit }, (item) => ({
        sortAt: item.createdAt,
        id: item.orderId
    }));
}
function listSeedAdminOrders(filters) {
    const cursor = (0, cursor_pagination_1.decodeCursor)(filters.cursor);
    const filtered = seed_data_1.seedOrderSnapshots
        .filter((order) => !filters.orderStatus || order.orderStatus === filters.orderStatus)
        .filter((order) => !filters.paymentStatus || order.paymentStatus === filters.paymentStatus)
        .filter((order) => !filters.workOrderStatus || order.workOrderStatus === filters.workOrderStatus)
        .filter((order) => !filters.ownerId || order.ownerId === filters.ownerId)
        .filter((order) => !filters.employerId || order.employerId === filters.employerId)
        .map((order) => mapSeedOrder(order))
        .sort((left, right) => compareAdminOrderCursorDesc(left, right))
        .filter((item) => !cursor || isAfterCursor(item, cursor))
        .slice(0, (0, cursor_pagination_1.getCursorPageLimit)(filters.pageSize) + 1);
    return (0, cursor_pagination_1.createCursorPage)(filtered, filters, (item) => ({
        sortAt: item.createdAt,
        id: item.orderId
    }));
}
function getAdminOrderReadDb() {
    if (!adminOrderReadDb) {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) {
            throw new Error("DATABASE_URL is required to read admin order list.");
        }
        const pool = promise_1.default.createPool(databaseUrl);
        adminOrderReadDb = (0, mysql2_1.drizzle)(pool, { mode: "default" });
    }
    return adminOrderReadDb;
}
function buildAdminOrderWhere(filters) {
    const cursor = (0, cursor_pagination_1.decodeCursor)(filters.cursor);
    const conditions = [
        filters.orderStatus ? (0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.orderStatus, filters.orderStatus) : undefined,
        filters.paymentStatus ? (0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.paymentStatus, filters.paymentStatus) : undefined,
        filters.workOrderStatus ? (0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.workOrderStatus, filters.workOrderStatus) : undefined,
        filters.ownerId ? (0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.ownerId, filters.ownerId) : undefined,
        filters.employerId ? (0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.employerId, filters.employerId) : undefined,
        cursor ? (0, drizzle_orm_1.or)((0, drizzle_orm_1.lt)(schema_1.fulfillmentOrders.createdAt, new Date(cursor.sortAt)), (0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.fulfillmentOrders.createdAt, new Date(cursor.sortAt)), (0, drizzle_orm_1.lt)(schema_1.fulfillmentOrders.orderId, cursor.id))) : undefined
    ].filter(Boolean);
    return conditions.length > 0 ? (0, drizzle_orm_1.and)(...conditions) : undefined;
}
function mapAdminOrderRow(row) {
    const item = {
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
        nextAction: "查看订单"
    };
    return {
        ...item,
        ...deriveAdminOrderSignals(item)
    };
}
function mapSeedOrder(order) {
    const product = seed_data_1.seedTaskProducts.find((item) => item.taskProductId === order.taskProductId);
    const employer = seed_data_1.seedPlatformUsers.find((item) => item.userId === order.employerId);
    const worker = seed_data_1.seedDigitalWorkers.find((item) => item.digitalWorkerId === order.digitalWorkerId);
    const item = {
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
        nextAction: "查看订单"
    };
    return {
        ...item,
        ...deriveAdminOrderSignals(item)
    };
}
function compareAdminOrderCursorDesc(left, right) {
    if (left.createdAt !== right.createdAt) {
        return right.createdAt.localeCompare(left.createdAt);
    }
    return right.orderId.localeCompare(left.orderId);
}
function isAfterCursor(item, cursor) {
    return item.createdAt < cursor.sortAt || (item.createdAt === cursor.sortAt && item.orderId < cursor.id);
}
function deriveAdminOrderSignals(item) {
    if (item.refundStatus !== "none") {
        return {
            riskLevel: "critical",
            priorityReason: "退款处理中",
            nextAction: "处理退款"
        };
    }
    if (item.qualityCheckStatus === "pending") {
        return {
            riskLevel: "warning",
            priorityReason: "等待平台质检",
            nextAction: "质检复核"
        };
    }
    if (item.workOrderStatus === "in_progress") {
        return {
            riskLevel: "normal",
            priorityReason: "数字员工处理中",
            nextAction: "跟进履约"
        };
    }
    return {
        riskLevel: "normal",
        priorityReason: "正常履约",
        nextAction: "查看订单"
    };
}
function maybeString(value) {
    return value === null || value === undefined ? undefined : String(value);
}
function toIso(value) {
    if (value instanceof Date)
        return value.toISOString();
    return new Date(String(value)).toISOString();
}
