import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../../../services/auth/session-service";
import { POST } from "./route";

async function main(): Promise<void> {
  const unauthorized = await POST(jsonRequest("dw-invited-redbook-001", undefined, { action: "pause_accepting" }), context("dw-invited-redbook-001"));
  assert.equal(unauthorized.status, 401);

  const forbidden = await POST(jsonRequest("dw-invited-redbook-001", "user-employer-001", { action: "pause_accepting" }), context("dw-invited-redbook-001"));
  assert.equal(forbidden.status, 403);

  const invalidJson = await POST(new Request("http://localhost/api/studio/agents/dw-invited-redbook-001/actions", {
    method: "POST",
    headers: { cookie: `${authCookieName}=${createSessionToken("user-owner-invited-001", 1779840000000)}` },
    body: "{bad-json"
  }), context("dw-invited-redbook-001"));
  assert.equal(invalidJson.status, 400);

  const unsupported = await POST(jsonRequest("dw-invited-redbook-001", "user-owner-invited-001", { action: "bad_action" }), context("dw-invited-redbook-001"));
  assert.equal(unsupported.status, 400);

  const crossOwner = await POST(jsonRequest("dw-official-copy-001", "user-owner-invited-001", { action: "pause_accepting" }), context("dw-official-copy-001"));
  assert.equal(crossOwner.status, 404);

  const invalidCapacity = await POST(jsonRequest("dw-invited-redbook-001", "user-owner-invited-001", {
    action: "update_capacity",
    capacity: { tier: "unlimited" }
  }), context("dw-invited-redbook-001"));
  assert.equal(invalidCapacity.status, 409);

  const numericCapacity = await POST(jsonRequest("dw-invited-redbook-001", "user-owner-invited-001", {
    action: "update_capacity",
    capacity: { maxConcurrentTasks: 2, dailyTaskLimit: 18 }
  }), context("dw-invited-redbook-001"));
  assert.equal(numericCapacity.status, 409);

  const pause = await POST(jsonRequest("dw-invited-redbook-001", "user-owner-invited-001", {
    action: "pause_accepting",
    reason: "夜间维护"
  }), context("dw-invited-redbook-001"));
  assert.equal(pause.status, 200);
  const pausePayload = await pause.json() as any;
  assert.equal(pausePayload.ok, true);
  assert.equal(Boolean(pausePayload.worker.pauseUntil), true);

  const capacity = await POST(jsonRequest("dw-invited-redbook-001", "user-owner-invited-001", {
    action: "update_capacity",
    capacity: { tier: "high" }
  }), context("dw-invited-redbook-001"));
  assert.equal(capacity.status, 200);
  const capacityPayload = await capacity.json() as any;
  assert.equal(capacityPayload.worker.capacity.tier, "high");
  assert.equal(capacityPayload.worker.capacity.maxConcurrentTasks, 5);
  assert.equal(capacityPayload.worker.capacity.dailyTaskLimit, 30);

  const serialized = JSON.stringify(capacityPayload);
  assert.equal(serialized.includes("adapterConfig"), false);
  assert.equal(serialized.includes("secretRef"), false);
  assert.equal(serialized.includes("dispatchUrl"), false);
}

function context(digitalWorkerId: string) {
  return {
    params: Promise.resolve({ digitalWorkerId })
  };
}

function jsonRequest(digitalWorkerId: string, userId: string | undefined, body: unknown): Request {
  const headers = new Headers({ "content-type": "application/json" });
  if (userId) {
    headers.set("cookie", `${authCookieName}=${createSessionToken(userId, 1779840000000)}`);
  }
  return new Request(`http://localhost/api/studio/agents/${digitalWorkerId}/actions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

void main();
