import type {
  AuditStatus,
  OrderStatus,
  PaymentStatus,
  RefundStatus,
  SettlementStatus
} from "./status";

export type StatusTone = "neutral" | "processing" | "success" | "warning" | "danger";

export const orderStatusMeta: Record<OrderStatus, { label: string; tone: StatusTone }> = {
  pending_payment: { label: "待支付", tone: "warning" },
  paid: { label: "待提交需求", tone: "processing" },
  requirement_submitted: { label: "已提交需求，待派发", tone: "processing" },
  in_progress: { label: "数字员工执行中", tone: "processing" },
  delivered: { label: "结果已生成，待确认", tone: "success" },
  revision_requested: { label: "修改中", tone: "warning" },
  completed: { label: "已完成", tone: "success" },
  refund_requested: { label: "退款处理中", tone: "warning" },
  refunded: { label: "已退款", tone: "neutral" },
  closed: { label: "已关闭", tone: "neutral" }
};

export const paymentStatusMeta: Record<PaymentStatus, { label: string; tone: StatusTone }> = {
  unpaid: { label: "未支付", tone: "warning" },
  paying: { label: "支付中", tone: "processing" },
  paid: { label: "支付成功", tone: "success" },
  failed: { label: "支付失败", tone: "danger" },
  closed: { label: "支付关闭", tone: "neutral" },
  refunded: { label: "已退款", tone: "neutral" },
  partial_refunded: { label: "部分退款", tone: "warning" }
};

export const refundStatusMeta: Record<RefundStatus, { label: string; tone: StatusTone }> = {
  none: { label: "无退款", tone: "neutral" },
  requested: { label: "已申请退款", tone: "warning" },
  under_review: { label: "退款审核中", tone: "processing" },
  approved: { label: "退款通过", tone: "success" },
  rejected: { label: "退款驳回", tone: "danger" },
  refunded: { label: "已退款", tone: "neutral" },
  closed: { label: "退款关闭", tone: "neutral" },
  owner_responding: { label: "等待数字员工侧异常说明", tone: "warning" },
  platform_arbitrating: { label: "平台仲裁中", tone: "processing" },
  partial_refunded: { label: "已部分退款", tone: "warning" }
};

export const auditStatusMeta: Record<AuditStatus, { label: string; tone: StatusTone }> = {
  draft: { label: "草稿", tone: "neutral" },
  submitted: { label: "已提交", tone: "processing" },
  under_review: { label: "审核中", tone: "processing" },
  approved: { label: "审核通过", tone: "success" },
  rejected: { label: "审核驳回", tone: "danger" },
  suspended: { label: "已下架", tone: "warning" }
};

export const settlementStatusMeta: Record<SettlementStatus, { label: string; tone: StatusTone }> = {
  pending: { label: "待结算", tone: "neutral" },
  settleable: { label: "可结算", tone: "success" },
  settled: { label: "已结算", tone: "success" },
  blocked: { label: "结算阻断", tone: "danger" },
  cancelled: { label: "结算取消", tone: "neutral" },
  not_settleable: { label: "不可结算", tone: "neutral" },
  after_sale: { label: "售后期中", tone: "warning" }
};

export const userOrderStatusHints: Record<OrderStatus, string> = {
  pending_payment: "请在订单关闭前完成支付。",
  paid: "支付成功后，请补充任务需求和参考资料。",
  requirement_submitted: "需求已提交，平台派发后开始执行。",
  in_progress: "数字员工正在执行，请留意结果通知。",
  delivered: "请检查任务结果，可确认完成或申请修改。",
  revision_requested: "修改要求已提交，等待数字员工重新生成结果。",
  completed: "订单已完成，可进行评价。",
  refund_requested: "退款申请处理中，平台会介入核查。",
  refunded: "订单已退款。",
  closed: "订单已关闭。"
};
