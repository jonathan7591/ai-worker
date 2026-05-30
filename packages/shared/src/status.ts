export const orderStatuses = [
  "pending_payment",
  "paid",
  "requirement_submitted",
  "in_progress",
  "delivered",
  "revision_requested",
  "completed",
  "refund_requested",
  "refunded",
  "closed"
] as const;

export type OrderStatus = (typeof orderStatuses)[number];

export const canonicalOrderStatuses = [
  "pending_payment",
  "awaiting_requirement",
  "awaiting_dispatch",
  "assigned",
  "in_progress",
  "delivered_to_platform",
  "quality_checking",
  "awaiting_acceptance",
  "revision_requested",
  "refund_requested",
  "arbitration",
  "completed",
  "closed",
  "cancelled"
] as const;

export type CanonicalOrderStatus = (typeof canonicalOrderStatuses)[number];

export const paymentStatuses = [
  "unpaid",
  "paying",
  "paid",
  "failed",
  "closed",
  "refunded",
  "partial_refunded"
] as const;

export type PaymentStatus = (typeof paymentStatuses)[number];

export const refundStatuses = [
  "none",
  "requested",
  "under_review",
  "approved",
  "rejected",
  "refunded",
  "closed",
  "owner_responding",
  "platform_arbitrating",
  "partial_refunded"
] as const;

export type RefundStatus = (typeof refundStatuses)[number];

export const auditStatuses = [
  "draft",
  "submitted",
  "under_review",
  "approved",
  "rejected",
  "suspended"
] as const;

export type AuditStatus = (typeof auditStatuses)[number];

export const settlementStatuses = [
  "pending",
  "settleable",
  "settled",
  "blocked",
  "cancelled",
  "not_settleable",
  "after_sale"
] as const;

export type SettlementStatus = (typeof settlementStatuses)[number];

export const workOrderStatuses = [
  "not_created",
  "awaiting_dispatch",
  "assigned",
  "accepted",
  "in_progress",
  "delivered",
  "revision_in_progress",
  "reassignment_pending",
  "cancelled",
  "closed"
] as const;

export type WorkOrderStatus = (typeof workOrderStatuses)[number];

export const qualityCheckStatuses = [
  "not_required",
  "pending",
  "passed",
  "failed",
  "manual_review"
] as const;

export type QualityCheckStatus = (typeof qualityCheckStatuses)[number];

export const aftersalesStatuses = [
  "not_started",
  "active",
  "expired",
  "blocked"
] as const;

export type AftersalesStatus = (typeof aftersalesStatuses)[number];

export const revisionStatuses = [
  "none",
  "pending",
  "in_progress",
  "redelivered",
  "closed"
] as const;

export type RevisionStatus = (typeof revisionStatuses)[number];
