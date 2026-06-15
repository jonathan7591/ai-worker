import {
  adminRefundQueueOrderStatuses,
  listAdminOrders,
  listSeedAdminOrders,
  type AdminOrderReadDb
} from "./admin-order-read-model";
import { decodeCursor } from "./cursor-pagination";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  const selectedKeys: string[][] = [];
  const db: AdminOrderReadDb = {
    select(selection) {
      selectedKeys.push(Object.keys(selection));
      return {
        from() {
          return {
            leftJoin() {
              return {
                leftJoin() {
                  return {
                    leftJoin() {
                      return {
                        where() {
                          return {
                            orderBy() {
                              return {
                                async limit(limit) {
                                  equal(limit, 3);
                                  return [
                                    createRow("order-003", "refund_requested", "requested", "failed", "delivered", "2026-05-26T08:03:00.000Z"),
                                    createRow("order-002", "delivered_to_platform", "none", "pending", "delivered", "2026-05-26T08:02:00.000Z"),
                                    createRow("order-001", "in_progress", "none", "not_required", "in_progress", "2026-05-26T08:01:00.000Z")
                                  ];
                                }
                              };
                            }
                          };
                        }
                      };
                    }
                  };
                }
              };
            }
          };
        }
      };
    }
  };

  const page = await listAdminOrders({ pageSize: 2 }, db);
  equal(page.items.length, 2);
  equal(page.hasNextPage, true);
  equal(decodeCursor(page.nextCursor)?.id, "order-002");
  equal(page.items[0]?.riskLevel, "critical");
  equal(page.items[0]?.nextAction, "处理退款");
  equal(page.items[1]?.riskLevel, "warning");
  equal(page.items[1]?.nextAction, "质检复核");

  const selected = selectedKeys[0] ?? [];
  equal(selected.includes("orderId"), true);
  equal(selected.includes("snapshot"), false);
  equal(selected.includes("dispatchPayload"), false);
  equal(selected.includes("payload"), false);
  equal(selected.includes("adapterRequest"), false);

  const seedPage = listSeedAdminOrders({ pageSize: 2 });
  equal(seedPage.items.length, 2);
  equal(seedPage.items[0] && "taskTitle" in seedPage.items[0], true);
  equal(JSON.stringify(seedPage.items).includes("snapshot"), false);
  equal(JSON.stringify(seedPage.items).includes("dispatchPayload"), false);

  const seedRefundQueue = listSeedAdminOrders({ orderStatuses: adminRefundQueueOrderStatuses, pageSize: 10 });
  equal(seedRefundQueue.items.every((item) => item.orderStatus === "refund_requested" || item.orderStatus === "arbitration"), true);
}

function createRow(
  id: string,
  orderStatus: string,
  refundStatus: string,
  qualityCheckStatus: string,
  workOrderStatus: string,
  createdAt: string
): Record<string, unknown> {
  return {
    orderId: id,
    orderNo: id.replace("order", "ORD"),
    taskProductId: "product-title",
    taskTitle: "商品标题优化",
    taskType: "ecommerce_title",
    employerId: "user-employer-001",
    employerName: "星野个护旗舰店",
    ownerId: "official-owner",
    digitalWorkerId: "dw-official-copy-001",
    workerName: "电商运营数字员工",
    amountInCents: 3900,
    orderStatus,
    paymentStatus: "paid",
    workOrderStatus,
    qualityCheckStatus,
    refundStatus,
    aftersalesStatus: refundStatus === "none" ? "not_started" : "in_progress",
    settlementStatus: refundStatus === "none" ? "not_settleable" : "blocked",
    createdAt: new Date(createdAt),
    updatedAt: new Date(createdAt)
  };
}

void main();
