import { strict as assert } from "node:assert";
import { createSessionToken, authCookieName } from "../../../../services/auth/session-service";
import {
  createDispatchOrder,
  resetDispatchStore
} from "../../../../services/fulfillment/dispatch-orchestrator";
import { GET, POST } from "./route";

async function main(): Promise<void> {
  await resetDispatchStore();

  const unauthorized = await GET(new Request("http://localhost/api/orders/ORD-260526-1024"), {
    params: Promise.resolve({ orderId: "ORD-260526-1024" })
  });
  assert.equal(unauthorized.status, 401);

  const seedGet = await GET(authRequest("http://localhost/api/orders/ORD-260526-1019"), {
    params: Promise.resolve({ orderId: "ORD-260526-1019" })
  });
  assert.equal(seedGet.status, 200);
  const seedPayload = await seedGet.json() as any;
  assert.equal(seedPayload.order.statusLabel, "平台质检中");
  assert.equal(seedPayload.order.canInspectDeliveries, false);

  const seedPost = await POST(authRequest("http://localhost/api/orders/ORD-260526-1024", {
    method: "POST",
    body: JSON.stringify({ action: "confirm_complete" })
  }), {
    params: Promise.resolve({ orderId: "ORD-260526-1024" })
  });
  assert.equal(seedPost.status, 409);
  assert.equal((await seedPost.json() as any).reason, "预览订单暂不能操作，请先发布一个任务。");

  const invalidAction = await POST(authRequest("http://localhost/api/orders/ORD-260526-1024", {
    method: "POST",
    body: JSON.stringify({ action: "bad_action" })
  }), {
    params: Promise.resolve({ orderId: "ORD-260526-1024" })
  });
  assert.equal(invalidAction.status, 400);

  const created = await createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: { product: "冻干猫粮" },
    employerId: "user-employer-001",
    now: new Date("2026-05-27T09:00:00.000Z")
  });

  const qualityBlocked = await POST(authRequest(`http://localhost/api/orders/${created.order.orderNo}`, {
    method: "POST",
    body: JSON.stringify({ action: "confirm_complete" })
  }), {
    params: Promise.resolve({ orderId: created.order.orderNo })
  });
  assert.equal(qualityBlocked.status, 409);
  assert.equal((await qualityBlocked.json() as any).reason, "等待任务结果生成。");

  await resetDispatchStore();
}

function authRequest(url: string, init: RequestInit = {}): Request {
  const token = createSessionToken("user-employer-001", 1779840000000);
  const headers = new Headers(init.headers);
  headers.set("cookie", `${authCookieName}=${token}`);
  headers.set("content-type", "application/json");
  return new Request(url, { ...init, headers });
}

void main();
