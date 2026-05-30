import type {
  AftersalesStatus,
  CanonicalOrderStatus,
  PaymentStatus,
  QualityCheckStatus,
  RefundStatus,
  RevisionStatus,
  SettlementStatus,
  WorkOrderStatus
} from "../status";

export type MarketplaceActorRole = "employer" | "owner" | "operator" | "admin" | "system";

export type OrderLifecycleEvent =
  | "pay_succeeded"
  | "pay_failed"
  | "submit_requirement"
  | "dispatch"
  | "dispatch_rejected"
  | "accept_work"
  | "start_work"
  | "callback_needs_more_material"
  | "request_more_material"
  | "submit_supplement_material"
  | "callback_failed"
  | "submit_delivery"
  | "start_quality_check"
  | "quality_passed"
  | "quality_failed"
  | "request_revision"
  | "redeliver"
  | "request_refund"
  | "start_arbitration"
  | "approve_full_refund"
  | "approve_partial_refund"
  | "reject_refund"
  | "confirm_complete"
  | "submit_review"
  | "aftersale_expired"
  | "mark_settled"
  | "cancel_order"
  | "close_order";

export interface AttachmentRef {
  id: string;
  name: string;
  url?: string;
  mimeType?: string;
  sizeInBytes?: number;
}

export interface RequirementSubmission {
  id: string;
  submittedAt: string;
  fields: Record<string, string>;
  attachments?: AttachmentRef[];
}

export interface DeliveryRecord {
  id: string;
  submittedAt: string;
  summary: string;
  text?: string;
  structuredResult?: Record<string, unknown>;
  attachments?: AttachmentRef[];
  links?: string[];
  isRevisionDelivery?: boolean;
}

export interface DeliveryReviewRecord {
  id: string;
  submittedAt: string;
  actorId: string;
  rating: number;
  comment?: string;
}

export interface RevisionRequestRecord {
  id: string;
  requestedAt: string;
  reason: string;
  status: RevisionStatus;
}

export interface RefundCaseRecord {
  id: string;
  requestedAt: string;
  reason: string;
  requestedAmountInCents: number;
  approvedAmountInCents?: number;
  status: RefundStatus;
  evidence?: AttachmentRef[];
}

export interface MaterialRequestRecord {
  id: string;
  requestedAt: string;
  requestedByOwnerId: string;
  message: string;
  status: "requested" | "answered" | "closed";
  answeredAt?: string;
  answeredByUserId?: string;
  answer?: string;
}

export interface SettlementRecord {
  id: string;
  grossAmountInCents: number;
  refundAmountInCents: number;
  platformFeeInCents: number;
  ownerAmountInCents: number;
  status: SettlementStatus;
}

export interface AuditLogEntry {
  id: string;
  actorRole: MarketplaceActorRole;
  actorId: string;
  action: OrderLifecycleEvent;
  fromStatus?: CanonicalOrderStatus;
  toStatus?: CanonicalOrderStatus;
  reason?: string;
  createdAt: string;
}

export interface OrderLifecycleSnapshot {
  orderId: string;
  orderNo: string;
  employerId: string;
  ownerId?: string;
  digitalWorkerId?: string;
  externalRunId?: string;
  taskProductId: string;
  amountInCents: number;
  orderStatus: CanonicalOrderStatus;
  paymentStatus: PaymentStatus;
  workOrderStatus: WorkOrderStatus;
  qualityCheckStatus: QualityCheckStatus;
  refundStatus: RefundStatus;
  aftersalesStatus: AftersalesStatus;
  settlementStatus: SettlementStatus;
  requirement?: RequirementSubmission;
  deliveries: DeliveryRecord[];
  deliveryReviews?: DeliveryReviewRecord[];
  revisionRequests: RevisionRequestRecord[];
  refundCases: RefundCaseRecord[];
  materialRequests?: MaterialRequestRecord[];
  settlement?: SettlementRecord;
  auditLogs: AuditLogEntry[];
}

export interface OrderTransitionResult {
  ok: true;
  snapshot: OrderLifecycleSnapshot;
}

export interface OrderTransitionFailure {
  ok: false;
  reason: string;
}

export type OrderTransitionOutcome = OrderTransitionResult | OrderTransitionFailure;

export interface SettlementCalculationInput {
  grossAmountInCents: number;
  refundAmountInCents?: number;
  platformCommissionRate?: number;
}

export interface SettlementCalculation {
  grossAmountInCents: number;
  refundAmountInCents: number;
  netAmountInCents: number;
  platformFeeInCents: number;
  ownerAmountInCents: number;
}
