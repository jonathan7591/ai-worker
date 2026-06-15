import { and, desc, eq, or } from "drizzle-orm";
import type {
  AgentCallbackPayload,
  AttachmentRef,
  DeliveryRecord,
  OrderLifecycleSnapshot,
  RefundCaseRecord,
  RequirementSubmission,
  RevisionRequestRecord
} from "@ai-worker-market/shared";
import {
  getAdminOrderActionOptions,
  type AdminOrderActionOption
} from "./admin-order-action-service";
import {
  auditLogEntries,
  callbackReceipts,
  digitalWorkerOwners,
  digitalWorkers,
  dispatchExecutions,
  fulfillmentOrders,
  paymentRecords,
  platformUsers,
  refundCases,
  settlementRecords,
  taskProducts
} from "../../db/schema";
import {
  seedAuditLogEntries,
  seedCallbackReceipts,
  seedDigitalWorkerOwners,
  seedDigitalWorkers,
  seedDispatchExecutions,
  seedOrderSnapshots,
  seedPaymentRecords,
  seedPlatformUsers,
  seedRefundCases,
  seedSettlementRecords,
  seedTaskProducts
} from "../../db/seed-data";
import { getSharedDrizzleDb } from "../../db/mysql";
import type { AdminOrderListItem } from "./admin-order-read-model";

export interface AdminOrderDetailView extends AdminOrderListItem {
  ownerName?: string;
  actionOptions: AdminOrderActionOption[];
  requirementFields: Array<{ label: string; value: string }>;
  requirementAttachments: AdminAttachmentView[];
  deliveries: AdminDeliveryView[];
  revisionRequests: AdminRevisionView[];
  dispatch?: AdminDispatchView;
  callbacks: AdminCallbackView[];
  payments: AdminPaymentView[];
  refunds: AdminRefundView[];
  settlement?: AdminSettlementView;
  auditLogs: AdminAuditLogView[];
}

export interface AdminAttachmentView {
  id: string;
  name: string;
  sizeLabel?: string;
  mimeType?: string;
}

export interface AdminDeliveryView {
  id: string;
  submittedAt: string;
  summary: string;
  attachments: AdminAttachmentView[];
  isRevisionDelivery: boolean;
}

export interface AdminRevisionView {
  id: string;
  requestedAt: string;
  reason: string;
  status: string;
}

export interface AdminDispatchView {
  workOrderId: string;
  externalRunLabel: string;
  digitalWorkerId: string;
  ownerId: string;
  deadlineAt: string;
  createdAt: string;
  acceptedAt: string;
  requirementFields: Array<{ label: string; value: string }>;
  deliveryInstructions?: string;
}

export interface AdminCallbackView {
  callbackId: string;
  status: string;
  receivedAt: string;
  appliedAt?: string;
  failureReason?: string;
  deliverySummary?: string;
  logSummary?: string;
}

export interface AdminPaymentView {
  paymentId: string;
  provider: string;
  providerTradeNo?: string;
  amountInCents: number;
  status: string;
  paidAt?: string;
}

export interface AdminRefundView {
  refundCaseId: string;
  requestedByUserId: string;
  requestedAmountCents: number;
  approvedAmountCents?: number;
  status: string;
  reason: string;
  evidence: AdminAttachmentView[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminSettlementView {
  settlementId: string;
  grossAmountCents: number;
  refundAmountCents: number;
  platformFeeCents: number;
  ownerIncomeCents: number;
  status: string;
  blockedReason?: string;
  settledAt?: string;
}

export interface AdminAuditLogView {
  auditLogId: string;
  actorRole: string;
  actorUserId?: string;
  action: string;
  reason?: string;
  createdAt: string;
  statusSummary?: string;
}

export interface AdminOrderDetailDb {
  select(selection: Record<string, unknown>): {
    from(table: unknown): {
      leftJoin(table: unknown, condition: unknown): any;
      where(condition: unknown): any;
    };
  };
}

const DETAIL_CHILD_LIMIT = 20;
let adminOrderDetailDb: AdminOrderDetailDb | undefined;

export async function getAdminOrderDetail(
  orderKey: string,
  db?: AdminOrderDetailDb
): Promise<AdminOrderDetailView | null> {
  if (!db && !process.env.DATABASE_URL) {
    return getSeedAdminOrderDetail(orderKey);
  }

  const queryDb = db ?? getAdminOrderDetailDb();
  const orderRows = await queryDb.select({
    orderId: fulfillmentOrders.orderId,
    orderNo: fulfillmentOrders.orderNo,
    taskProductId: fulfillmentOrders.taskProductId,
    taskTitle: taskProducts.title,
    taskType: taskProducts.taskType,
    employerId: fulfillmentOrders.employerId,
    employerName: platformUsers.displayName,
    ownerId: fulfillmentOrders.ownerId,
    ownerName: digitalWorkerOwners.displayName,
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
    externalRunId: fulfillmentOrders.externalRunId,
    snapshot: fulfillmentOrders.snapshot,
    createdAt: fulfillmentOrders.createdAt,
    updatedAt: fulfillmentOrders.updatedAt
  })
    .from(fulfillmentOrders)
    .leftJoin(taskProducts, eq(fulfillmentOrders.taskProductId, taskProducts.taskProductId))
    .leftJoin(platformUsers, eq(fulfillmentOrders.employerId, platformUsers.userId))
    .leftJoin(digitalWorkers, eq(fulfillmentOrders.digitalWorkerId, digitalWorkers.digitalWorkerId))
    .leftJoin(digitalWorkerOwners, eq(fulfillmentOrders.ownerId, digitalWorkerOwners.ownerId))
    .where(or(eq(fulfillmentOrders.orderId, orderKey), eq(fulfillmentOrders.orderNo, orderKey)))
    .limit(1);

  const orderRow = orderRows[0];
  if (!orderRow) return null;

  const orderId = String(orderRow.orderId);
  const [dispatchRows, callbackRows, paymentRows, refundRows, settlementRows, auditRows] = await Promise.all([
    queryDb.select({
      workOrderId: dispatchExecutions.workOrderId,
      externalRunId: dispatchExecutions.externalRunId,
      digitalWorkerId: dispatchExecutions.digitalWorkerId,
      ownerId: dispatchExecutions.ownerId,
      deadlineAt: dispatchExecutions.deadlineAt,
      createdAt: dispatchExecutions.createdAt,
      acceptedAt: dispatchExecutions.acceptedAt,
      dispatchPayload: dispatchExecutions.dispatchPayload
    }).from(dispatchExecutions)
      .where(eq(dispatchExecutions.orderId, orderId))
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
      .limit(DETAIL_CHILD_LIMIT),
    queryDb.select({
      paymentId: paymentRecords.paymentId,
      provider: paymentRecords.provider,
      providerTradeNo: paymentRecords.providerTradeNo,
      amountInCents: paymentRecords.amountInCents,
      status: paymentRecords.status,
      paidAt: paymentRecords.paidAt
    }).from(paymentRecords)
      .where(eq(paymentRecords.orderId, orderId))
      .orderBy(desc(paymentRecords.createdAt), desc(paymentRecords.paymentId))
      .limit(DETAIL_CHILD_LIMIT),
    queryDb.select({
      refundCaseId: refundCases.refundCaseId,
      requestedByUserId: refundCases.requestedByUserId,
      requestedAmountCents: refundCases.requestedAmountCents,
      approvedAmountCents: refundCases.approvedAmountCents,
      status: refundCases.status,
      reason: refundCases.reason,
      evidence: refundCases.evidence,
      createdAt: refundCases.createdAt,
      updatedAt: refundCases.updatedAt
    }).from(refundCases)
      .where(eq(refundCases.orderId, orderId))
      .orderBy(desc(refundCases.createdAt), desc(refundCases.refundCaseId))
      .limit(DETAIL_CHILD_LIMIT),
    queryDb.select({
      settlementId: settlementRecords.settlementId,
      grossAmountCents: settlementRecords.grossAmountCents,
      refundAmountCents: settlementRecords.refundAmountCents,
      platformFeeCents: settlementRecords.platformFeeCents,
      ownerIncomeCents: settlementRecords.ownerIncomeCents,
      status: settlementRecords.status,
      blockedReason: settlementRecords.blockedReason,
      settledAt: settlementRecords.settledAt
    }).from(settlementRecords)
      .where(eq(settlementRecords.orderId, orderId))
      .limit(1),
    queryDb.select({
      auditLogId: auditLogEntries.auditLogId,
      actorUserId: auditLogEntries.actorUserId,
      actorRole: auditLogEntries.actorRole,
      action: auditLogEntries.action,
      beforeState: auditLogEntries.beforeState,
      afterState: auditLogEntries.afterState,
      reason: auditLogEntries.reason,
      createdAt: auditLogEntries.createdAt
    }).from(auditLogEntries)
      .where(eq(auditLogEntries.orderId, orderId))
      .orderBy(desc(auditLogEntries.createdAt), desc(auditLogEntries.auditLogId))
      .limit(DETAIL_CHILD_LIMIT)
  ]);

  return mapDetailView(
    orderRow,
    dispatchRows[0],
    callbackRows,
    paymentRows,
    refundRows,
    settlementRows[0],
    auditRows
  );
}

export function getSeedAdminOrderDetail(orderKey: string): AdminOrderDetailView | null {
  const order = seedOrderSnapshots.find((item) => item.orderId === orderKey || item.orderNo === orderKey);
  if (!order) return null;

  const product = seedTaskProducts.find((item) => item.taskProductId === order.taskProductId);
  const employer = seedPlatformUsers.find((item) => item.userId === order.employerId);
  const worker = seedDigitalWorkers.find((item) => item.digitalWorkerId === order.digitalWorkerId);
  const owner = seedDigitalWorkerOwners.find((item) => item.ownerId === order.ownerId);
  const dispatch = seedDispatchExecutions.find((item) => item.orderId === order.orderId);
  const callbacks = seedCallbackReceipts.filter((item) => item.orderId === order.orderId);
  const payments = seedPaymentRecords.filter((item) => item.orderId === order.orderId);
  const refunds = seedRefundCases.filter((item) => item.orderId === order.orderId);
  const settlement = seedSettlementRecords.find((item) => item.orderId === order.orderId);
  const audits = seedAuditLogEntries.filter((item) => item.orderId === order.orderId);

  return mapDetailView({
    ...order,
    taskTitle: product?.title,
    taskType: product?.taskType,
    employerName: employer?.displayName,
    ownerName: owner?.displayName,
    workerName: worker?.name,
    snapshot: order,
    createdAt: order.requirement?.submittedAt ?? "2026-05-26T08:00:00.000Z",
    updatedAt: order.requirement?.submittedAt ?? "2026-05-26T08:00:00.000Z"
  }, dispatch, callbacks, payments, refunds, settlement, audits);
}

function getAdminOrderDetailDb(): AdminOrderDetailDb {
  if (!adminOrderDetailDb) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to read admin order detail.");
    }
    adminOrderDetailDb = getSharedDrizzleDb<AdminOrderDetailDb>(databaseUrl);
  }

  return adminOrderDetailDb;
}

function mapDetailView(
  orderRow: Record<string, unknown>,
  dispatchRow: Record<string, unknown> | undefined,
  callbackRows: Array<Record<string, unknown>>,
  paymentRows: Array<Record<string, unknown>>,
  refundRows: Array<Record<string, unknown>>,
  settlementRow: Record<string, unknown> | undefined,
  auditRows: Array<Record<string, unknown>>
): AdminOrderDetailView {
  const snapshot = orderRow.snapshot as OrderLifecycleSnapshot | undefined;
  const base: AdminOrderListItem = {
    orderId: String(orderRow.orderId),
    orderNo: String(orderRow.orderNo),
    taskProductId: String(orderRow.taskProductId),
    taskTitle: maybeString(orderRow.taskTitle),
    taskType: maybeString(orderRow.taskType),
    employerId: String(orderRow.employerId),
    employerName: maybeString(orderRow.employerName),
    ownerId: maybeString(orderRow.ownerId),
    digitalWorkerId: maybeString(orderRow.digitalWorkerId),
    workerName: maybeString(orderRow.workerName),
    amountInCents: Number(orderRow.amountInCents),
    orderStatus: String(orderRow.orderStatus),
    paymentStatus: String(orderRow.paymentStatus),
    workOrderStatus: String(orderRow.workOrderStatus),
    qualityCheckStatus: String(orderRow.qualityCheckStatus),
    refundStatus: String(orderRow.refundStatus),
    aftersalesStatus: String(orderRow.aftersalesStatus),
    settlementStatus: String(orderRow.settlementStatus),
    createdAt: toIso(orderRow.createdAt),
    updatedAt: toIso(orderRow.updatedAt),
    riskLevel: "normal",
    priorityReason: "正常履约",
    nextAction: "查看订单",
    waitTimeLabel: getWaitTimeLabel(toIso(orderRow.createdAt)),
    queueBucket: "normal"
  };

  return {
    ...base,
    ...deriveSignals(base),
    ownerName: maybeString(orderRow.ownerName),
    actionOptions: snapshot ? getAdminOrderActionOptions(snapshot) : [],
    requirementFields: mapFields(snapshot?.requirement, dispatchRow?.dispatchPayload),
    requirementAttachments: mapAttachments(snapshot?.requirement?.attachments),
    deliveries: mapDeliveries(snapshot?.deliveries),
    revisionRequests: mapRevisions(snapshot?.revisionRequests),
    dispatch: dispatchRow ? mapDispatch(dispatchRow) : undefined,
    callbacks: callbackRows.map(mapCallback),
    payments: paymentRows.map(mapPayment),
    refunds: refundRows.length > 0 ? refundRows.map(mapRefund) : mapSnapshotRefunds(snapshot?.refundCases),
    settlement: settlementRow ? mapSettlement(settlementRow) : mapSnapshotSettlement(snapshot?.settlement),
    auditLogs: auditRows.length > 0 ? auditRows.map(mapAuditLog) : mapSnapshotAudits(snapshot?.auditLogs)
  };
}

function mapFields(requirement: RequirementSubmission | undefined, dispatchPayload: unknown): Array<{ label: string; value: string }> {
  const fields = requirement?.fields ?? getRecordValue(dispatchPayload, "requirementFields");
  return Object.entries(fields ?? {}).map(([label, value]) => ({
    label,
    value: String(value)
  }));
}

function mapDispatch(row: Record<string, unknown>): AdminDispatchView {
  const payload = row.dispatchPayload as { deliverySchema?: { instructions?: string } } | undefined;
  return {
    workOrderId: String(row.workOrderId),
    externalRunLabel: maskIdentifier(maybeString(row.externalRunId)),
    digitalWorkerId: String(row.digitalWorkerId),
    ownerId: String(row.ownerId),
    deadlineAt: toIso(row.deadlineAt),
    createdAt: toIso(row.createdAt),
    acceptedAt: toIso(row.acceptedAt),
    requirementFields: mapFields(undefined, row.dispatchPayload),
    deliveryInstructions: payload?.deliverySchema?.instructions
  };
}

function mapCallback(row: Record<string, unknown>): AdminCallbackView {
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

function mapPayment(row: Record<string, unknown>): AdminPaymentView {
  return {
    paymentId: String(row.paymentId),
    provider: String(row.provider),
    providerTradeNo: maskTradeNo(maybeString(row.providerTradeNo)),
    amountInCents: Number(row.amountInCents),
    status: String(row.status),
    paidAt: maybeIso(row.paidAt)
  };
}

function mapRefund(row: Record<string, unknown>): AdminRefundView {
  return {
    refundCaseId: String(row.refundCaseId),
    requestedByUserId: String(row.requestedByUserId),
    requestedAmountCents: Number(row.requestedAmountCents),
    approvedAmountCents: maybeNumber(row.approvedAmountCents),
    status: String(row.status),
    reason: String(row.reason),
    evidence: mapAttachments(row.evidence),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt)
  };
}

function mapSnapshotRefunds(refunds: RefundCaseRecord[] | undefined): AdminRefundView[] {
  return (refunds ?? []).map((refund) => ({
    refundCaseId: refund.id,
    requestedByUserId: "雇主",
    requestedAmountCents: refund.requestedAmountInCents,
    approvedAmountCents: refund.approvedAmountInCents,
    status: refund.status,
    reason: refund.reason,
    evidence: mapAttachments(refund.evidence),
    createdAt: refund.requestedAt,
    updatedAt: refund.requestedAt
  }));
}

function mapSettlement(row: Record<string, unknown>): AdminSettlementView {
  return {
    settlementId: String(row.settlementId),
    grossAmountCents: Number(row.grossAmountCents),
    refundAmountCents: Number(row.refundAmountCents),
    platformFeeCents: Number(row.platformFeeCents),
    ownerIncomeCents: Number(row.ownerIncomeCents),
    status: String(row.status),
    blockedReason: maybeString(row.blockedReason),
    settledAt: maybeIso(row.settledAt)
  };
}

function mapSnapshotSettlement(settlement: OrderLifecycleSnapshot["settlement"]): AdminSettlementView | undefined {
  if (!settlement) return undefined;
  return {
    settlementId: settlement.id,
    grossAmountCents: settlement.grossAmountInCents,
    refundAmountCents: settlement.refundAmountInCents,
    platformFeeCents: settlement.platformFeeInCents,
    ownerIncomeCents: settlement.ownerAmountInCents,
    status: settlement.status
  };
}

function mapAuditLog(row: Record<string, unknown>): AdminAuditLogView {
  return {
    auditLogId: String(row.auditLogId),
    actorRole: String(row.actorRole),
    actorUserId: maybeString(row.actorUserId),
    action: String(row.action),
    reason: maybeString(row.reason),
    createdAt: maybeIso(row.createdAt) ?? "2026-05-26T08:00:00.000Z",
    statusSummary: summarizeStateDiff(row.beforeState, row.afterState)
  };
}

function mapSnapshotAudits(audits: OrderLifecycleSnapshot["auditLogs"] | undefined): AdminAuditLogView[] {
  return (audits ?? []).map((audit) => ({
    auditLogId: audit.id,
    actorRole: audit.actorRole,
    actorUserId: audit.actorId,
    action: audit.action,
    reason: audit.reason,
    createdAt: audit.createdAt,
    statusSummary: audit.fromStatus && audit.toStatus ? `${audit.fromStatus} -> ${audit.toStatus}` : undefined
  }));
}

function mapDeliveries(deliveries: DeliveryRecord[] | undefined): AdminDeliveryView[] {
  return (deliveries ?? []).map((delivery) => ({
    id: delivery.id,
    submittedAt: delivery.submittedAt,
    summary: delivery.summary,
    attachments: mapAttachments(delivery.attachments),
    isRevisionDelivery: Boolean(delivery.isRevisionDelivery)
  }));
}

function mapRevisions(revisions: RevisionRequestRecord[] | undefined): AdminRevisionView[] {
  return (revisions ?? []).map((revision) => ({
    id: revision.id,
    requestedAt: revision.requestedAt,
    reason: revision.reason,
    status: revision.status
  }));
}

function mapAttachments(value: unknown): AdminAttachmentView[] {
  const attachments = Array.isArray(value) ? value as AttachmentRef[] : [];
  return attachments.map((attachment) => ({
    id: attachment.id,
    name: attachment.name,
    sizeLabel: typeof attachment.sizeInBytes === "number" ? formatBytes(attachment.sizeInBytes) : undefined,
    mimeType: attachment.mimeType
  }));
}

function getRecordValue(value: unknown, key: string): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const nested = record[key];
  return nested && typeof nested === "object" && !Array.isArray(nested) ? nested as Record<string, unknown> : undefined;
}

function summarizeStateDiff(beforeState: unknown, afterState: unknown): string | undefined {
  const after = afterState && typeof afterState === "object" ? afterState as Record<string, unknown> : undefined;
  if (!after) return undefined;
  const before = beforeState && typeof beforeState === "object" ? beforeState as Record<string, unknown> : {};
  const changed = Object.entries(after).filter(([key, value]) => before[key] !== value);
  if (changed.length === 0) return undefined;
  return changed.map(([key, value]) => `${key}: ${String(value)}`).join(" / ");
}

function deriveSignals(item: Pick<AdminOrderListItem,
  "orderStatus" | "refundStatus" | "qualityCheckStatus" | "workOrderStatus" | "settlementStatus"
>): Pick<AdminOrderListItem, "riskLevel" | "priorityReason" | "nextAction" | "queueBucket"> {
  if (item.refundStatus !== "none") {
    return { riskLevel: "critical", priorityReason: "退款处理中", nextAction: "处理退款", queueBucket: "refund" };
  }
  if (item.settlementStatus === "blocked") {
    return { riskLevel: "critical", priorityReason: "结算阻断", nextAction: "核对结算", queueBucket: "settlement" };
  }
  if (item.workOrderStatus === "reassignment_pending" || item.orderStatus === "awaiting_dispatch") {
    return { riskLevel: "warning", priorityReason: "等待改派", nextAction: "处理改派", queueBucket: "exception" };
  }
  if (item.qualityCheckStatus === "pending") {
    return { riskLevel: "warning", priorityReason: "等待平台质检", nextAction: "质检复核", queueBucket: "quality" };
  }
  if (item.workOrderStatus === "in_progress") {
    return { riskLevel: "normal", priorityReason: "数字员工处理中", nextAction: "跟进履约", queueBucket: "fulfillment" };
  }
  return { riskLevel: "normal", priorityReason: "正常履约", nextAction: "查看订单", queueBucket: "normal" };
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

function maskTradeNo(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value.length <= 4 ? value : `****${value.slice(-4)}`;
}

function maskIdentifier(value: string | undefined): string {
  if (!value) return "未返回";
  return value.length <= 6 ? "已记录" : `****${value.slice(-6)}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function maybeNumber(value: unknown): number | undefined {
  return value === null || value === undefined ? undefined : Number(value);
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
