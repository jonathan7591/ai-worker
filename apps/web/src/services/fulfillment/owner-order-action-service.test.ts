import { strict as assert } from "node:assert";
import { createInMemoryFulfillmentRepositories } from "./fulfillment-repositories";
import { applyOwnerOrderAction } from "./owner-order-action-service";
import type { OrderLifecycleSnapshot } from "@ai-worker-market/shared";

async function main(): Promise<void> {
  const repositories = createInMemoryFulfillmentRepositories();
  const order = makeOrder();
  await repositories.orders.create(order);

  const result = await applyOwnerOrderAction({
    ownerId: "owner-test",
    orderKey: order.orderNo,
    actorUserId: "owner-user-test",
    action: "request_more_material",
    message: "请补充商品规格和目标人群"
  }, repositories);

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.order.materialRequests?.length, 1);
    assert.equal(result.order.materialRequests?.[0]?.message, "请补充商品规格和目标人群");
    assert.equal(result.order.materialRequests?.[0]?.status, "requested");
    assert.equal(result.order.auditLogs.at(-1)?.action, "request_more_material");
  }

  const persisted = await repositories.orders.getById(order.orderId);
  assert.equal(persisted?.materialRequests?.[0]?.status, "requested");

  const duplicate = await applyOwnerOrderAction({
    ownerId: "owner-test",
    orderKey: order.orderId,
    actorUserId: "owner-user-test",
    action: "request_more_material",
    message: "再补充一次"
  }, repositories);
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) {
    assert.equal(duplicate.reason, "已有待补充资料，请等待雇主回复。");
  }

  const crossOwner = await applyOwnerOrderAction({
    ownerId: "other-owner",
    orderKey: order.orderId,
    actorUserId: "other-owner-user",
    action: "request_more_material",
    message: "越权请求"
  }, repositories);
  assert.equal(crossOwner.ok, false);

  const empty = await applyOwnerOrderAction({
    ownerId: "owner-test",
    orderKey: order.orderId,
    actorUserId: "owner-user-test",
    action: "request_more_material",
    message: " "
  }, repositories);
  assert.equal(empty.ok, false);
  if (!empty.ok) {
    assert.equal(empty.reason, "请填写需要补充的资料。");
  }

  const deliveryOrder = makeOrder();
  deliveryOrder.orderId = "order-owner-delivery-001";
  deliveryOrder.orderNo = "ORD-OWNER-DELIVERY-001";
  await repositories.orders.create(deliveryOrder);

  const delivery = await applyOwnerOrderAction({
    ownerId: "owner-test",
    orderKey: deliveryOrder.orderNo,
    actorUserId: "owner-user-test",
    action: "submit_delivery",
    message: "交付摘要：已完成 3 组标题。\n\n完整结果：冻干猫粮高蛋白优选"
  }, repositories);

  assert.equal(delivery.ok, true);
  if (delivery.ok) {
    assert.equal(delivery.order.orderStatus, "delivered_to_platform");
    assert.equal(delivery.order.workOrderStatus, "delivered");
    assert.equal(delivery.order.qualityCheckStatus, "pending");
    assert.equal(delivery.order.deliveries.length, 1);
    assert.equal(delivery.order.deliveries[0]?.summary, "交付摘要：已完成 3 组标题。");
    assert.equal(delivery.order.deliveries[0]?.text, "交付摘要：已完成 3 组标题。\n\n完整结果：冻干猫粮高蛋白优选");
    assert.equal(delivery.order.auditLogs.at(-1)?.action, "submit_delivery");
  }

  const persistedDelivery = await repositories.orders.getById(deliveryOrder.orderId);
  assert.equal(persistedDelivery?.orderStatus, "delivered_to_platform");
  assert.equal(persistedDelivery?.deliveries.length, 1);

  const emptyDelivery = await applyOwnerOrderAction({
    ownerId: "owner-test",
    orderKey: deliveryOrder.orderId,
    actorUserId: "owner-user-test",
    action: "submit_delivery",
    message: " "
  }, repositories);
  assert.equal(emptyDelivery.ok, false);
  if (!emptyDelivery.ok) {
    assert.equal(emptyDelivery.reason, "请填写交付结果。");
  }
}

function makeOrder(): OrderLifecycleSnapshot {
  return {
    orderId: "order-owner-action-001",
    orderNo: "ORD-OWNER-ACTION-001",
    employerId: "employer-test",
    ownerId: "owner-test",
    digitalWorkerId: "worker-test",
    taskProductId: "product-title",
    amountInCents: 3900,
    orderStatus: "in_progress",
    paymentStatus: "paid",
    workOrderStatus: "in_progress",
    qualityCheckStatus: "not_required",
    refundStatus: "none",
    aftersalesStatus: "not_started",
    settlementStatus: "not_settleable",
    requirement: {
      id: "req-001",
      submittedAt: "2026-05-28T09:00:00.000Z",
      fields: { product: "冻干猫粮" }
    },
    deliveries: [],
    revisionRequests: [],
    refundCases: [],
    materialRequests: [],
    auditLogs: []
  };
}

void main();
