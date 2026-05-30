import type { OrderStatus, PaymentStatus, RefundStatus, SettlementStatus } from "../status";

export type OrderAction =
  | "pay"
  | "submit_requirement"
  | "deliver"
  | "request_revision"
  | "confirm_complete"
  | "request_refund"
  | "review_refund"
  | "mark_settled";

export type UserOrderAction =
  | "pay"
  | "submit_requirement"
  | "request_revision"
  | "confirm_complete"
  | "request_refund";

export type ProviderOrderAction = "deliver";

export type AdminOrderAction = "review_refund" | "mark_settled";

export interface OrderSummary {
  id: string;
  orderNo: string;
  taskName: string;
  providerName: string;
  amountInCents: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  refundStatus: RefundStatus;
  settlementStatus: SettlementStatus;
}

export const orderAllowedActions: Record<OrderStatus, OrderAction[]> = {
  pending_payment: ["pay"],
  paid: ["submit_requirement", "request_refund"],
  requirement_submitted: ["deliver", "request_refund"],
  in_progress: ["deliver", "request_refund"],
  delivered: ["request_revision", "confirm_complete", "request_refund"],
  revision_requested: ["deliver", "request_refund"],
  completed: ["mark_settled"],
  refund_requested: ["review_refund"],
  refunded: [],
  closed: []
};

export const userOrderPrimaryActionMap: Partial<Record<OrderStatus, UserOrderAction>> = {
  pending_payment: "pay",
  paid: "submit_requirement",
  delivered: "confirm_complete"
};

export const userOrderSecondaryActions: Partial<Record<OrderStatus, UserOrderAction[]>> = {
  paid: ["request_refund"],
  requirement_submitted: ["request_refund"],
  in_progress: ["request_refund"],
  delivered: ["request_revision", "request_refund"],
  revision_requested: ["request_refund"]
};

export const providerAllowedActions: Partial<Record<OrderStatus, ProviderOrderAction[]>> = {
  requirement_submitted: ["deliver"],
  in_progress: ["deliver"],
  revision_requested: ["deliver"]
};

export const adminAllowedActions: Partial<Record<OrderStatus, AdminOrderAction[]>> = {
  refund_requested: ["review_refund"],
  completed: ["mark_settled"]
};
