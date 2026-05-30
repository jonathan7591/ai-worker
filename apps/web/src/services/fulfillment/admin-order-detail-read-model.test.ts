import { getSeedAdminOrderDetail } from "./admin-order-detail-read-model";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

const delivered = getSeedAdminOrderDetail("ORD-260526-1019");
equal(delivered?.orderId, "order-seed-002");
equal(delivered?.taskTitle, "小红书种草文");
equal(delivered?.callbacks.length, 1);
equal(delivered?.callbacks[0]?.deliverySummary?.includes("种草正文"), true);
equal(delivered?.payments[0]?.providerTradeNo, "****-002");
equal(delivered?.settlement?.status, "not_settleable");
equal(JSON.stringify(delivered).includes("task-token"), false);
equal(JSON.stringify(delivered).includes("secretRef"), false);
equal(JSON.stringify(delivered).includes("signature"), false);
equal(JSON.stringify(delivered).includes("adapterRequest"), false);

const refunded = getSeedAdminOrderDetail("order-seed-003");
equal(refunded?.riskLevel, "critical");
equal(refunded?.refunds[0]?.requestedAmountCents, 19900);
equal(refunded?.settlement?.status, "blocked");
equal(refunded?.auditLogs[0]?.action, "refund_requested");

const missing = getSeedAdminOrderDetail("ORD-NOT-FOUND");
equal(missing, null);
