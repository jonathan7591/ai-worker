import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../services/auth/session-service";
import { getDispatchOrder, resetDispatchStore } from "../../../../services/fulfillment/dispatch-orchestrator";
import { POST } from "./route";

async function main(): Promise<void> {
  await resetDispatchStore();
  const idempotencyKey = `dispatch-key-${Date.now()}`;

  const missingProductResponse = await POST(jsonRequest({
    requirementFields: {
      taskGoal: "生成详情页文案"
    }
  }));
  assert.equal(missingProductResponse.status, 400);
  const missingProduct = await missingProductResponse.json() as any;
  assert.equal(missingProduct.ok, false);
  assert.equal(missingProduct.reason, "请选择已上架的数字员工服务");

  const unavailableResponse = await POST(jsonRequest({
    taskProductId: "product-dw-unapproved-001",
    requirementFields: {
      taskGoal: "生成详情页文案"
    }
  }));
  assert.equal(unavailableResponse.status, 409);
  const unavailable = await unavailableResponse.json() as any;
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.reason, "该数字员工服务暂未上架，不能下单。");

  const successResponse = await POST(jsonRequest({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: {
      taskGoal: "生成详情页标题",
      resultRequirement: "输出 5 个标题"
    }
  }));
  assert.equal(successResponse.status, 200);
  const success = await successResponse.json() as any;
  assert.equal(success.ok, true);
  assert.equal(success.dispatch.status, "in_progress");

  const idempotentResponse = await POST(jsonRequest({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: {
      taskGoal: "生成详情页标题",
      resultRequirement: "输出 5 个标题"
    }
  }, idempotencyKey));
  assert.equal(idempotentResponse.status, 200);
  const idempotent = await idempotentResponse.json() as any;

  const replayResponse = await POST(jsonRequest({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: {
      taskGoal: "生成详情页标题",
      resultRequirement: "输出 5 个标题"
    }
  }, idempotencyKey));
  assert.equal(replayResponse.status, 200);
  const replay = await replayResponse.json() as any;
  assert.equal(replay.dispatch.orderId, idempotent.dispatch.orderId);
  assert.equal(replay.dispatch.workOrderId, idempotent.dispatch.workOrderId);

  const conflictResponse = await POST(jsonRequest({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: {
      taskGoal: "生成详情页标题",
      resultRequirement: "输出 10 个标题"
    }
  }, idempotencyKey));
  assert.equal(conflictResponse.status, 409);
  assert.equal((await conflictResponse.json() as any).error.code, "IDEMPOTENCY_CONFLICT");

  const order = await getDispatchOrder(success.dispatch.orderId);
  assert.equal(order?.taskProductId, "product-title");
  assert.equal(order?.employerId, "user-employer-001");
}

function jsonRequest(body: unknown, idempotencyKey?: string): Request {
  return new Request("http://localhost/api/tasks/dispatch", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
      cookie: `${authCookieName}=${createSessionToken("user-employer-001")}`
    },
    body: JSON.stringify(body)
  });
}

void main();
