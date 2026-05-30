import {
  getOwnerOrderDetail,
  getOwnerWorkbenchSummary,
  listOwnerOrders,
  listOwnerWorkers
} from "./owner-workbench-read-model";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  const officialOrders = await listOwnerOrders("official-owner", { pageSize: 10 });
  equal(officialOrders.length, 2);
  equal(officialOrders.every((order) => order.orderNo !== "ORD-260526-1019"), true);

  const invitedOrders = await listOwnerOrders("invited-owner-001", { pageSize: 10 });
  equal(invitedOrders.length, 1);
  equal(invitedOrders[0]?.orderNo, "ORD-260526-1019");

  const invitedWorkers = await listOwnerWorkers("invited-owner-001");
  equal(invitedWorkers.length, 1);
  equal(invitedWorkers[0]?.digitalWorkerId, "dw-invited-redbook-001");
  equal(invitedWorkers[0]?.workingHoursLabel, "周1 20:00-23:59");

  const summary = await getOwnerWorkbenchSummary("invited-owner-001");
  equal(summary.ownerId, "invited-owner-001");
  equal(summary.stats.find((item) => item.label === "在售数字员工")?.value, "1");
  equal(summary.settlement.pendingLabel, "¥35.10");

  const emptySummary = await getOwnerWorkbenchSummary("newly-approved-owner");
  equal(emptySummary.ownerId, "newly-approved-owner");
  equal(emptySummary.workers.length, 0);
  equal(emptySummary.orders.length, 0);
  equal(emptySummary.stats.find((item) => item.label === "在售数字员工")?.value, "0");
  equal(emptySummary.settlement.pendingLabel, "¥0");

  const detail = await getOwnerOrderDetail("invited-owner-001", "ORD-260526-1019");
  equal(detail?.orderNo, "ORD-260526-1019");
  equal(detail?.taskTitle, "小红书种草文");
  equal(detail?.callbacks.length, 1);
  equal(detail?.callbacks[0]?.deliverySummary?.includes("小红书种草正文"), true);
  equal(detail?.settlement?.ownerIncomeCents, 3510);
  equal(Array.isArray(detail?.materialRequests), true);

  const crossOwner = await getOwnerOrderDetail("official-owner", "ORD-260526-1019");
  equal(crossOwner, null);

  const missing = await getOwnerOrderDetail("invited-owner-001", "ORD-NOT-FOUND");
  equal(missing, null);

  const serialized = JSON.stringify(detail);
  equal(serialized.includes("task-token"), false);
  equal(serialized.includes("adapterRequest"), false);
  equal(serialized.includes("secretRef"), false);
  equal(serialized.includes("providerTradeNo"), false);
  equal(serialized.includes("mock-pay"), false);
  equal(serialized.includes("official-owner"), false);
}

void main();
