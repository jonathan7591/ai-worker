import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../../../services/auth/session-service";
import { POST } from "./route";

async function main(): Promise<void> {
  const unauthorized = await POST(jsonRequest("ORD-260526-1019", undefined, {
    action: "request_more_material",
    message: "请补充商品规格"
  }), context("ORD-260526-1019"));
  assert.equal(unauthorized.status, 401);

  const forbidden = await POST(jsonRequest("ORD-260526-1019", "user-employer-001", {
    action: "request_more_material",
    message: "请补充商品规格"
  }), context("ORD-260526-1019"));
  assert.equal(forbidden.status, 403);

  const unsupported = await POST(jsonRequest("ORD-260526-1019", "user-owner-invited-001", {
    action: "bad_action",
    message: "请补充商品规格"
  }), context("ORD-260526-1019"));
  assert.equal(unsupported.status, 400);

  const crossOwner = await POST(jsonRequest("ORD-260526-1019", "user-owner-official", {
    action: "request_more_material",
    message: "请补充商品规格"
  }), context("ORD-260526-1019"));
  assert.equal(crossOwner.status, 404);

  const empty = await POST(jsonRequest("ORD-260526-1019", "user-owner-invited-001", {
    action: "request_more_material",
    message: " "
  }), context("ORD-260526-1019"));
  assert.equal(empty.status, 409);

  const ok = await POST(jsonRequest("ORD-260526-1019", "user-owner-invited-001", {
    action: "request_more_material",
    message: "请补充商品规格和目标人群"
  }), context("ORD-260526-1019"));
  assert.equal(ok.status, 200);
  const payload = await ok.json() as any;
  assert.equal(payload.ok, true);
  assert.equal(payload.order.materialRequestCount, 1);
  assert.equal(JSON.stringify(payload).includes("taskToken"), false);

  const delivery = await POST(jsonRequest("ORD-260526-1024", "user-owner-official", {
    action: "submit_delivery",
    message: "交付摘要：已完成 3 组商品标题。\n\n完整结果：冻干猫粮高蛋白优选"
  }), context("ORD-260526-1024"));
  assert.equal(delivery.status, 200);
  const deliveryPayload = await delivery.json() as any;
  assert.equal(deliveryPayload.ok, true);
  assert.equal(deliveryPayload.order.orderStatus, "delivered_to_platform");
  assert.equal(deliveryPayload.order.qualityCheckStatus, "pending");
  assert.equal(deliveryPayload.order.deliveryCount, 1);
  assert.equal(JSON.stringify(deliveryPayload).includes("taskToken"), false);
  assert.equal(JSON.stringify(deliveryPayload).includes("externalRunId"), false);

  const refundResponse = await POST(jsonRequest("ORD-260526-0995", "user-owner-official", {
    action: "respond_refund",
    message: "交付范围已有记录，可补充修改版协商处理。"
  }), context("ORD-260526-0995"));
  assert.equal(refundResponse.status, 200);
  const refundPayload = await refundResponse.json() as any;
  assert.equal(refundPayload.ok, true);
  assert.equal(refundPayload.order.refundStatus, "owner_responding");
  assert.equal(refundPayload.order.settlementStatus, "blocked");
  assert.equal(refundPayload.order.refundCaseCount, 1);
  assert.equal(JSON.stringify(refundPayload).includes("taskToken"), false);
}

function context(orderId: string) {
  return {
    params: Promise.resolve({ orderId })
  };
}

function jsonRequest(orderId: string, userId: string | undefined, body: unknown): Request {
  const headers = new Headers({ "content-type": "application/json" });
  if (userId) {
    headers.set("cookie", `${authCookieName}=${createSessionToken(userId, 1779840000000)}`);
  }
  return new Request(`http://localhost/api/studio/orders/${orderId}/actions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

void main();
