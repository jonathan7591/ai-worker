import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../../services/auth/session-service";
import {
  handleAgentCallback,
  createDispatchOrder,
  resetDispatchStore
} from "../../../../../services/fulfillment/dispatch-orchestrator";
import { POST } from "./route";

async function main(): Promise<void> {
  await resetDispatchStore();

  const unauthorized = await POST(jsonRequest("order-missing", undefined, {
    action: "confirm_complete"
  }), context("order-missing"));
  assert.equal(unauthorized.status, 401);

  const unsupported = await POST(jsonRequest("order-missing", "user-employer-001", {
    action: "bad_action"
  }), context("order-missing"));
  assert.equal(unsupported.status, 400);

  const created = await createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: { product: "冻干猫粮" },
    employerId: "user-employer-001",
    now: new Date("2026-05-27T09:00:00.000Z")
  });

  await handleAgentCallback({
    orderId: created.order.orderId,
    callbackId: "cb-actions-route-001",
    taskToken: created.taskToken,
    payload: {
      platformWorkOrderId: created.workOrderId,
      externalRunId: created.externalRunId,
      status: "completed",
      delivery: { summary: "已生成 3 组商品标题" },
      completedAt: "2026-05-27T09:30:00.000Z"
    }
  });

  const qualityPassed = await POST(adminRequest(created.order.orderId, {
    action: "quality_passed"
  }), {
    params: Promise.resolve({ orderId: created.order.orderId })
  });
  assert.equal(qualityPassed.status, 200);

  const forbidden = await POST(jsonRequest(created.order.orderId, "user-owner-official", {
    action: "confirm_complete"
  }), context(created.order.orderId));
  assert.equal(forbidden.status, 403);

  const completed = await POST(jsonRequest(created.order.orderNo, "user-employer-001", {
    action: "confirm_complete"
  }), context(created.order.orderNo));
  assert.equal(completed.status, 200);
  const completedPayload = await completed.json() as any;
  assert.equal(completedPayload.ok, true);
  assert.equal(completedPayload.action, "confirm_complete");
  assert.equal(completedPayload.statuses.orderStatus, "completed");
  assert.equal(JSON.stringify(completedPayload).includes("taskToken"), false);

  const revisionOrder = await createAcceptedOrder("cb-actions-route-002");
  const revision = await POST(jsonRequest(revisionOrder.orderNo, "user-employer-001", {
    action: "request_revision",
    reason: "标题语气需要更稳重"
  }), context(revisionOrder.orderNo));
  assert.equal(revision.status, 200);
  const revisionPayload = await revision.json() as any;
  assert.equal(revisionPayload.action, "request_revision");
  assert.equal(revisionPayload.statuses.orderStatus, "revision_requested");
  assert.equal(revisionPayload.counts.revisionRequestCount, 1);

  const refundOrder = await createAcceptedOrder("cb-actions-route-003");
  const refund = await POST(jsonRequest(refundOrder.orderId, "user-employer-001", {
    action: "request_refund",
    reason: "结果与需求不一致",
    requestedAmountInCents: 1900
  }), context(refundOrder.orderId));
  assert.equal(refund.status, 200);
  const refundPayload = await refund.json() as any;
  assert.equal(refundPayload.action, "request_refund");
  assert.equal(refundPayload.statuses.orderStatus, "refund_requested");
  assert.equal(refundPayload.statuses.refundStatus, "requested");
  assert.equal(refundPayload.counts.refundCaseCount, 1);

  await resetDispatchStore();
}

async function createAcceptedOrder(callbackId: string) {
  const created = await createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: { product: `冻干猫粮-${callbackId}` },
    employerId: "user-employer-001",
    now: new Date("2026-05-27T10:00:00.000Z")
  });

  await handleAgentCallback({
    orderId: created.order.orderId,
    callbackId,
    taskToken: created.taskToken,
    payload: {
      platformWorkOrderId: created.workOrderId,
      externalRunId: created.externalRunId,
      status: "completed",
      delivery: { summary: "已生成任务结果" },
      completedAt: "2026-05-27T10:30:00.000Z"
    }
  });

  await POST(adminRequest(created.order.orderId, {
    action: "quality_passed"
  }), {
    params: Promise.resolve({ orderId: created.order.orderId })
  });

  return created.order;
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
  return new Request(`http://localhost/api/orders/${orderId}/actions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

function adminRequest(orderId: string, body: unknown): Request {
  const headers = new Headers({ "content-type": "application/json" });
  headers.set("cookie", `${authCookieName}=${createSessionToken("user-admin-001", 1779840000000)}`);
  return new Request(`http://localhost/api/admin/orders/${orderId}/actions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

void main();
