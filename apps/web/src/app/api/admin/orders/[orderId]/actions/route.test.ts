import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../../../services/auth/session-service";
import { POST } from "./route";

async function main(): Promise<void> {
  const unauthorized = await POST(jsonRequest("http://localhost/api/admin/orders/ORD-260526-1019/actions", undefined, {
    action: "quality_passed"
  }), context("ORD-260526-1019"));
  assert.equal(unauthorized.status, 401);

  const forbidden = await POST(jsonRequest("http://localhost/api/admin/orders/ORD-260526-1019/actions", "user-employer-001", {
    action: "quality_passed"
  }), context("ORD-260526-1019"));
  assert.equal(forbidden.status, 403);

  const invalidJson = await POST(new Request("http://localhost/api/admin/orders/ORD-260526-1019/actions", {
    method: "POST",
    headers: { cookie: `${authCookieName}=${createSessionToken("user-admin-001", 1779840000000)}` },
    body: "{bad-json"
  }), context("ORD-260526-1019"));
  assert.equal(invalidJson.status, 400);
  assert.equal((await invalidJson.json() as any).reason, "Invalid JSON body");

  const unsupported = await POST(jsonRequest("http://localhost/api/admin/orders/ORD-260526-1019/actions", "user-admin-001", {
    action: "unknown_action"
  }), context("ORD-260526-1019"));
  assert.equal(unsupported.status, 400);
  assert.equal((await unsupported.json() as any).reason, "Unsupported action");

  const operatorCannotSettle = await POST(jsonRequest("http://localhost/api/admin/orders/ORD-260526-1019/actions", "user-admin-001", {
    action: "mark_settled",
    reason: "测试结算"
  }), context("ORD-260526-1019"));
  assert.equal(operatorCannotSettle.status, 403);
  assert.equal((await operatorCannotSettle.json() as any).reason, "当前身份不能执行该操作");

  const missingReason = await POST(jsonRequest("http://localhost/api/admin/orders/ORD-260526-0995/actions", "user-admin-001", {
    action: "start_arbitration",
    reason: "   "
  }), context("ORD-260526-0995"));
  assert.equal(missingReason.status, 409);
  assert.equal((await missingReason.json() as any).reason, "请填写处理原因后再提交。");

  const notFound = await POST(jsonRequest("http://localhost/api/admin/orders/ORD-NOT-FOUND/actions", "user-admin-001", {
    action: "quality_passed"
  }), context("ORD-NOT-FOUND"));
  assert.equal(notFound.status, 404);

  const success = await POST(jsonRequest("http://localhost/api/admin/orders/ORD-260526-1019/actions", "user-admin-001", {
    action: "quality_passed"
  }), context("ORD-260526-1019"));
  assert.equal(success.status, 200);
  const successPayload = await success.json() as any;
  assert.equal(successPayload.ok, true);
  assert.equal(successPayload.action, "quality_passed");
  assert.equal(successPayload.statuses.orderStatus, "awaiting_acceptance");
  assert.equal(successPayload.statuses.qualityCheckStatus, "passed");

  const dispatch = await POST(jsonRequest("http://localhost/api/admin/orders/ORD-260526-1024/actions", "user-admin-001", {
    action: "dispatch"
  }), context("ORD-260526-1024"));
  assert.equal(dispatch.status, 200);
  const dispatchPayload = await dispatch.json() as any;
  assert.equal(dispatchPayload.ok, true);
  assert.equal(dispatchPayload.action, "dispatch");
  assert.equal(dispatchPayload.statuses.orderStatus, "assigned");
  assert.equal(dispatchPayload.statuses.workOrderStatus, "assigned");
  assert.equal(JSON.stringify(dispatchPayload).includes("task-token"), false);

  const serialized = JSON.stringify(successPayload);
  assert.equal(serialized.includes("snapshot"), false);
  assert.equal(serialized.includes("dispatchPayload"), false);
  assert.equal(serialized.includes("adapterRequest"), false);
  assert.equal(serialized.includes("task-token"), false);
}

function context(orderId: string) {
  return {
    params: Promise.resolve({ orderId })
  };
}

function jsonRequest(url: string, userId: string | undefined, body: unknown): Request {
  const headers = new Headers({ "content-type": "application/json" });
  if (userId) {
    headers.set("cookie", `${authCookieName}=${createSessionToken(userId, 1779840000000)}`);
  }
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

void main();
