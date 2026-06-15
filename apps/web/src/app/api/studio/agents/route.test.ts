import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authCookieName, createSessionToken } from "../../../../services/auth/session-service";
import { listOwnerWorkers } from "../../../../services/fulfillment/owner-workbench-read-model";
import { POST } from "./route";

async function main(): Promise<void> {
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousStorePath = process.env.OWNER_WORKER_STORE_PATH;
  const dataDir = await mkdtemp(join(tmpdir(), "studio-agents-api-"));
  delete process.env.DATABASE_URL;
  process.env.OWNER_WORKER_STORE_PATH = join(dataDir, "workers.json");

  try {
    const unauthorized = await POST(jsonRequest(undefined, validBody()));
    assert.equal(unauthorized.status, 401);

    const forbidden = await POST(jsonRequest("user-employer-001", validBody()));
    assert.equal(forbidden.status, 403);

    const validation = await POST(jsonRequest("user-owner-invited-001", {
      ...validBody(),
      name: "",
      dailyTaskLimit: 1
    }));
    assert.equal(validation.status, 400);
    const validationPayload = await validation.json() as any;
    assert.equal(validationPayload.ok, false);
    assert.equal(typeof validationPayload.reason, "string");
    assert.equal(validationPayload.reason.includes("名称"), true);

    const capacity = await POST(jsonRequest("user-owner-invited-001", {
      ...validBody(),
      capacityTier: "unlimited"
    }));
    assert.equal(capacity.status, 400);
    const capacityPayload = await capacity.json() as any;
    assert.equal(capacityPayload.reason, "请选择平台支持的容量档位。");

    const success = await POST(jsonRequest("user-owner-invited-001", validBody()));
    assert.equal(success.status, 201);
    const payload = await success.json() as any;
    assert.equal(payload.ok, true);
    assert.equal(payload.simulated, true);
    assert.equal(payload.digitalWorker.name, "私域客服数字员工");
    assert.equal(payload.digitalWorker.listingStatus, "unlisted");
    assert.equal(payload.digitalWorker.verificationStatus, "pending");
    assert.equal(typeof payload.message, "string");
    assert.equal(JSON.stringify(payload).includes("dispatchUrl"), false);

    const workers = await listOwnerWorkers("invited-owner-001");
    assert.equal(workers.some((worker) => worker.digitalWorkerId === payload.digitalWorker.digitalWorkerId), true);
  } finally {
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousStorePath === undefined) delete process.env.OWNER_WORKER_STORE_PATH;
    else process.env.OWNER_WORKER_STORE_PATH = previousStorePath;
    await rm(dataDir, { recursive: true, force: true });
  }
}

function jsonRequest(userId: string | undefined, body: unknown): Request {
  const headers = new Headers({ "content-type": "application/json" });
  if (userId) {
    headers.set("cookie", `${authCookieName}=${createSessionToken(userId, 1779840000000)}`);
  }
  return new Request("http://localhost/api/studio/agents", {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

function validBody() {
  return {
    name: "私域客服数字员工",
    serviceCategory: "customer_service",
    taskScopes: ["私域咨询", "售后跟进"],
    deliveryFormat: "structured_text",
    sampleDescription: "根据用户问题输出回复建议和跟进标签。",
    workingDays: [1, 2, 3, 4, 5],
    startTime: "10:00",
    endTime: "18:00",
    capacityTier: "standard",
    adapterType: "platform_http",
    dispatchUrl: "https://example.com/dispatch"
  };
}

void main();
