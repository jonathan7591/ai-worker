import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authCookieName, createSessionToken } from "../../../../../../services/auth/session-service";
import { submitOwnerWorkerListing } from "../../../../../../services/fulfillment/owner-worker-listing-service";
import { POST } from "./route";

async function main(): Promise<void> {
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousStorePath = process.env.OWNER_WORKER_STORE_PATH;
  const dataDir = await mkdtemp(join(tmpdir(), "admin-agents-api-"));
  delete process.env.DATABASE_URL;
  process.env.OWNER_WORKER_STORE_PATH = join(dataDir, "workers.json");

  try {
    const submitted = await submitOwnerWorkerListing({
      ownerId: "invited-owner-001",
      actorUserId: "user-owner-invited-001",
      payload: validListingPayload()
    });
    assert.equal(submitted.ok, true);
    if (!submitted.ok) throw new Error("expected submitted worker");

    const unauthorized = await POST(jsonRequest(submitted.digitalWorker.digitalWorkerId, undefined, { action: "approve_listing" }), context(submitted.digitalWorker.digitalWorkerId));
    assert.equal(unauthorized.status, 401);

    const forbidden = await POST(jsonRequest(submitted.digitalWorker.digitalWorkerId, "user-employer-001", { action: "approve_listing" }), context(submitted.digitalWorker.digitalWorkerId));
    assert.equal(forbidden.status, 403);

    const ownerForbidden = await POST(jsonRequest(submitted.digitalWorker.digitalWorkerId, "user-owner-invited-001", { action: "approve_listing" }), context(submitted.digitalWorker.digitalWorkerId));
    assert.equal(ownerForbidden.status, 403);

    const approveBeforeTest = await POST(jsonRequest(submitted.digitalWorker.digitalWorkerId, "user-admin-001", { action: "approve_listing", reason: "资料完整" }), context(submitted.digitalWorker.digitalWorkerId));
    assert.equal(approveBeforeTest.status, 409);
    const approveBeforeTestPayload = await approveBeforeTest.json() as any;
    assert.equal(approveBeforeTestPayload.reason, "测试派单未通过，不能上线。");

    const automaticTestDispatch = await POST(jsonRequest(submitted.digitalWorker.digitalWorkerId, "user-admin-001", {
      action: "run_test_dispatch"
    }), context(submitted.digitalWorker.digitalWorkerId));
    assert.equal(automaticTestDispatch.status, 200);
    const automaticTestDispatchPayload = await automaticTestDispatch.json() as any;
    assert.equal(automaticTestDispatchPayload.ok, true);
    assert.equal(automaticTestDispatchPayload.digitalWorker.adapterConfig, undefined);
    assert.equal(automaticTestDispatchPayload.digitalWorker.adapterStatus, "failed");
    assert.equal(automaticTestDispatchPayload.message, "测试派单未通过，请检查接入配置后重试。");

    const testDispatch = await POST(jsonRequest(submitted.digitalWorker.digitalWorkerId, "user-admin-001", {
      action: "run_test_dispatch",
      reason: "人工验证测试派单已返回标准结果",
      manualPass: true
    }), context(submitted.digitalWorker.digitalWorkerId));
    assert.equal(testDispatch.status, 200);
    const testDispatchPayload = await testDispatch.json() as any;
    assert.equal(testDispatchPayload.ok, true);
    assert.equal(testDispatchPayload.digitalWorker.adapterConfig, undefined);
    assert.equal(testDispatchPayload.digitalWorker.adapterStatus, "passed");

    const approve = await POST(jsonRequest(submitted.digitalWorker.digitalWorkerId, "user-admin-001", { action: "approve_listing", reason: "资料完整" }), context(submitted.digitalWorker.digitalWorkerId));
    assert.equal(approve.status, 200);
    const approvePayload = await approve.json() as any;
    assert.equal(approvePayload.ok, true);
    assert.equal(approvePayload.digitalWorker.listingStatus, "listed");
    assert.equal(approvePayload.digitalWorker.verificationStatus, "passed");
    assert.equal(approvePayload.digitalWorker.adapterConfig, undefined);
    assert.equal(JSON.stringify(approvePayload).includes("dispatchUrl"), false);
    assert.equal(approvePayload.taskProduct.taskProductId, `product-${submitted.digitalWorker.digitalWorkerId}`);

    const duplicate = await POST(jsonRequest(submitted.digitalWorker.digitalWorkerId, "user-admin-001", { action: "approve_listing" }), context(submitted.digitalWorker.digitalWorkerId));
    assert.equal(duplicate.status, 409);

    const secondSubmitted = await submitOwnerWorkerListing({
      ownerId: "invited-owner-001",
      actorUserId: "user-owner-invited-001",
      payload: validListingPayload({ name: "需要修改数字员工" })
    });
    assert.equal(secondSubmitted.ok, true);
    if (!secondSubmitted.ok) throw new Error("expected second submitted worker");

    const reject = await POST(jsonRequest(secondSubmitted.digitalWorker.digitalWorkerId, "user-admin-001", { action: "reject", reason: "缺少验收说明" }), context(secondSubmitted.digitalWorker.digitalWorkerId));
    assert.equal(reject.status, 200);
    const rejectPayload = await reject.json() as any;
    assert.equal(rejectPayload.ok, true);
    assert.equal(rejectPayload.digitalWorker.listingStatus, "unlisted");
    assert.equal(rejectPayload.digitalWorker.verificationStatus, "rejected");
    assert.equal(rejectPayload.taskProduct, undefined);
  } finally {
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousStorePath === undefined) delete process.env.OWNER_WORKER_STORE_PATH;
    else process.env.OWNER_WORKER_STORE_PATH = previousStorePath;
    await rm(dataDir, { recursive: true, force: true });
  }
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
  return new Request(`http://localhost/api/admin/agents/${digitalWorkerId}/actions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

function validListingPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: "后台审核 API 数字员工",
    serviceCategory: "customer_service",
    taskScopes: ["私域咨询"],
    deliveryFormat: "structured_text",
    sampleDescription: "输出回复建议、风险提示和后续跟进标签。",
    workingDays: [1, 2, 3, 4, 5],
    startTime: "10:00",
    endTime: "18:00",
    capacityTier: "standard",
    adapterType: "platform_http",
    dispatchUrl: "https://agent.example/dispatch",
    ...overrides
  };
}

void main();
