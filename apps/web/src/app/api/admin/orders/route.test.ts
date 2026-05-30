import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../services/auth/session-service";
import { GET } from "./route";

async function main(): Promise<void> {
  const unauthorized = await GET(new Request("http://localhost/api/admin/orders"));
  assert.equal(unauthorized.status, 401);

  const forbidden = await GET(authRequest("http://localhost/api/admin/orders", "user-employer-001"));
  assert.equal(forbidden.status, 403);

  const invalidPageSize = await GET(authRequest("http://localhost/api/admin/orders?pageSize=0"));
  assert.equal(invalidPageSize.status, 400);
  assert.equal((await invalidPageSize.json() as any).reason, "Invalid pageSize");

  const invalidCursor = await GET(authRequest("http://localhost/api/admin/orders?cursor=not-a-cursor"));
  assert.equal(invalidCursor.status, 400);
  assert.equal((await invalidCursor.json() as any).reason, "Invalid cursor");

  const ok = await GET(authRequest("http://localhost/api/admin/orders?pageSize=2&orderStatus=refund_requested"));
  assert.equal(ok.status, 200);
  const payload = await ok.json() as any;
  assert.equal(payload.ok, true);
  assert.equal(payload.items.length, 1);
  assert.equal(payload.items[0].orderNo, "ORD-260526-0995");
  assert.equal(payload.items[0].queueBucket, "refund");
  assert.equal(typeof payload.items[0].waitTimeLabel, "string");

  const serialized = JSON.stringify(payload);
  assert.equal(serialized.includes("snapshot"), false);
  assert.equal(serialized.includes("dispatchPayload"), false);
  assert.equal(serialized.includes("adapterRequest"), false);
  assert.equal(serialized.includes("task-token"), false);
}

function authRequest(url: string, userId = "user-admin-001", init: RequestInit = {}): Request {
  const token = createSessionToken(userId, 1779840000000);
  const headers = new Headers(init.headers);
  headers.set("cookie", `${authCookieName}=${token}`);
  return new Request(url, { ...init, headers });
}

void main();
