import { strict as assert } from "node:assert";
import { buildPlatformSignatureHeaders } from "@ai-worker-market/shared/services/adapter-executor";
import { createDispatchOrchestrator } from "../../../services/fulfillment/dispatch-orchestrator";
import { createInMemoryFulfillmentRepositories } from "../../../services/fulfillment/fulfillment-repositories";
import { handleAgentCallbackRequest } from "./handler";

async function main(): Promise<void> {
  const invalidRaw = "{";
  const invalidJson = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...await sign(invalidRaw) },
    body: invalidRaw
  }), signedRouteOptions());
  assert.equal(invalidJson.status, 400);
  assert.equal((await invalidJson.json() as any).reason, "Invalid callback payload");

  const missingRaw = JSON.stringify({
    orderId: "order-001",
    callbackId: "",
    taskToken: "token",
    payload: { status: "completed" }
  });
  const missingFields = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...await sign(missingRaw) },
    body: missingRaw
  }), signedRouteOptions());
  assert.equal(missingFields.status, 400);
  assert.equal((await missingFields.json() as any).reason, "Missing callback fields");

  const repositories = createInMemoryFulfillmentRepositories();
  const runtime = createDispatchOrchestrator({ repositories });
  const created = await runtime.createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: { product: "冻干猫粮" },
    employerId: "employer-callback-route",
    now: new Date("2026-05-27T09:00:00.000Z")
  });

  const rawBody = JSON.stringify({
    orderId: created.order.orderId,
    callbackId: "cb-route-001",
    taskToken: created.taskToken,
    payload: {
      platformWorkOrderId: created.workOrderId,
      externalRunId: created.externalRunId,
      status: "completed",
      delivery: {
        summary: "已完成商品标题优化"
      },
      completedAt: "2026-05-27T09:05:00.000Z"
    }
  });
  const headers = await buildPlatformSignatureHeaders({
    body: rawBody,
    keyId: "official-key",
    timestamp: "2026-05-27T09:05:00.000Z",
    workOrderId: created.workOrderId,
    secretResolver: async () => "route-secret"
  });

  const signed = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: rawBody
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:05:30.000Z")
  });
  assert.equal(signed.status, 200);
  assert.equal((await signed.json() as any).ok, true);
  const signedReplay = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: rawBody
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:05:30.000Z")
  });
  assert.equal(signedReplay.status, 200);
  assert.equal((await signedReplay.json() as any).ok, true);
  const signedReceipts = await repositories.callbacks.listByOrderId(created.order.orderId);
  assert.equal(signedReceipts.filter((receipt) => receipt.callbackId === "cb-route-001").length, 1);

  const conflictRawBody = JSON.stringify({
    orderId: created.order.orderId,
    callbackId: "cb-route-001",
    taskToken: created.taskToken,
    payload: {
      platformWorkOrderId: created.workOrderId,
      externalRunId: created.externalRunId,
      status: "completed",
      delivery: {
        summary: "被篡改的不同回调结果",
        structuredResult: {
          taskToken: created.taskToken,
          sql: "SELECT * FROM callback_receipts",
          adapterSecret: "adapter-secret-value"
        }
      },
      completedAt: "2026-05-27T09:05:01.000Z"
    }
  });
  const conflictHeaders = await buildPlatformSignatureHeaders({
    body: conflictRawBody,
    keyId: "official-key",
    timestamp: "2026-05-27T09:05:01.000Z",
    workOrderId: created.workOrderId,
    secretResolver: async () => "route-secret"
  });
  const signedConflict = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...conflictHeaders },
    body: conflictRawBody
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:05:30.000Z")
  });
  assert.equal(signedConflict.status, 409);
  const signedConflictBody = await signedConflict.json() as any;
  assert.equal(signedConflictBody.category, "idempotency_conflict");
  assert.equal(signedConflictBody.code, "CALLBACK_PAYLOAD_CONFLICT");
  const signedConflictJson = JSON.stringify(signedConflictBody);
  for (const forbidden of [
    created.taskToken,
    created.workOrderId,
    created.externalRunId,
    "被篡改的不同回调结果",
    "SELECT * FROM callback_receipts",
    "adapter-secret-value"
  ]) {
    assert.equal(signedConflictJson.includes(forbidden), false);
  }
  const conflictReceipts = await repositories.callbacks.listByOrderId(created.order.orderId);
  assert.equal(conflictReceipts.filter((receipt) => receipt.callbackId === "cb-route-001").length, 1);

  const p0Created = await runtime.createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: { product: "自动喂食器" },
    employerId: "employer-callback-route",
    now: new Date("2026-05-27T09:02:00.000Z")
  });
  p0Created.adapterRequest.auth = { type: "none" };
  await repositories.dispatches.create({
    orderId: p0Created.order.orderId,
    workOrderId: p0Created.workOrderId,
    taskToken: p0Created.taskToken,
    externalRunId: p0Created.externalRunId,
    dispatchPayload: p0Created.dispatchPayload,
    adapterRequest: p0Created.adapterRequest,
    digitalWorkerId: p0Created.worker.digitalWorkerId,
    ownerId: p0Created.worker.ownerId,
    deadlineAt: "2026-05-27T10:02:00.000Z",
    createdAt: "2026-05-27T09:02:00.000Z",
    acceptedAt: "2026-05-27T09:02:00.000Z",
    dispatchStatus: "sent",
    attemptCount: 0
  });

  const p0RawBody = JSON.stringify({
    orderId: p0Created.order.orderId,
    callbackId: "cb-route-p0-token",
    taskToken: p0Created.taskToken,
    payload: {
      platformWorkOrderId: p0Created.workOrderId,
      externalRunId: p0Created.externalRunId,
      status: "completed",
      completedAt: "2026-05-27T09:07:00.000Z",
      delivery: {
        summary: "已完成自动喂食器标题优化"
      }
    }
  });
  const p0 = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: p0RawBody
  }), {
    orchestrator: runtime,
    now: new Date("2026-05-27T09:07:30.000Z")
  });
  assert.equal(p0.status, 200);
  assert.equal((await p0.json() as any).ok, true);

  const previousPolicyNodeEnv = process.env.NODE_ENV;
  const previousPolicyVercelEnv = process.env.VERCEL_ENV;
  const previousPolicyAppEnv = process.env.APP_ENV;
  restoreEnvValue("NODE_ENV", "production");
  delete process.env.VERCEL_ENV;
  delete process.env.APP_ENV;

  const productionUnsigned = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: p0RawBody
  }), {
    orchestrator: runtime,
    now: new Date("2026-05-27T09:07:30.000Z")
  });
  assert.equal(productionUnsigned.status, 401);
  assert.equal((await productionUnsigned.json() as any).reason, "Callback signature required");

  restoreEnvValue("NODE_ENV", "development");
  const developmentUnsigned = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: p0RawBody
  }), {
    orchestrator: runtime,
    now: new Date("2026-05-27T09:07:30.000Z")
  });
  assert.equal(developmentUnsigned.status, 200);
  assert.equal((await developmentUnsigned.json() as any).ok, true);

  restoreEnvValue("NODE_ENV", previousPolicyNodeEnv);
  restoreEnvValue("VERCEL_ENV", previousPolicyVercelEnv);
  restoreEnvValue("APP_ENV", previousPolicyAppEnv);

  const tampered = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: rawBody.replace("已完成商品标题优化", "被篡改的结果")
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:05:30.000Z")
  });
  assert.equal(tampered.status, 401);

  const workOrderMismatch = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers, "x-awm-work-order-id": "wo-other" },
    body: rawBody
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:05:30.000Z")
  });
  assert.equal(workOrderMismatch.status, 400);

  const aliasCreated = await runtime.createDispatchOrder({
    taskProductId: "product-title",
    taskProductType: "商品标题优化",
    requirementFields: { product: "猫砂盆" },
    employerId: "employer-callback-route",
    now: new Date("2026-05-27T09:01:00.000Z")
  });

  const aliasRaw = JSON.stringify({
    orderId: aliasCreated.order.orderId,
    callbackId: "cb-route-alias",
    taskToken: aliasCreated.taskToken,
    payload: {
      workOrderId: aliasCreated.workOrderId,
      externalRunId: aliasCreated.externalRunId,
      status: "completed",
      completedAt: "2026-05-27T09:06:00.000Z",
      delivery: {
        summary: "已完成猫砂盆标题优化"
      }
    }
  });
  const aliasHeaders = await buildPlatformSignatureHeaders({
    body: aliasRaw,
    keyId: "official-key",
    timestamp: "2026-05-27T09:06:00.000Z",
    workOrderId: aliasCreated.workOrderId,
    secretResolver: async () => "route-secret"
  });
  const alias = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...aliasHeaders },
    body: aliasRaw
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:06:30.000Z")
  });
  assert.equal(alias.status, 200);

  const unsupportedProviderRaw = JSON.stringify({
    orderId: created.order.orderId,
    callbackId: "cb-route-unsupported-provider",
    taskToken: created.taskToken,
    payload: {
      platformWorkOrderId: created.workOrderId,
      externalRunId: created.externalRunId,
      status: "completed"
    }
  });
  const unsupportedProvider = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-awm-provider": "unknown_provider",
      ...await sign(unsupportedProviderRaw, created.workOrderId)
    },
    body: unsupportedProviderRaw
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:05:30.000Z")
  });
  assert.equal(unsupportedProvider.status, 400);
  assert.equal((await unsupportedProvider.json() as any).category, "unsupported_provider");

  const emptyCompletedRaw = JSON.stringify({
    orderId: created.order.orderId,
    callbackId: "cb-route-empty-completed",
    taskToken: created.taskToken,
    payload: {
      platformWorkOrderId: created.workOrderId,
      externalRunId: created.externalRunId,
      status: "completed"
    }
  });
  const emptyCompleted = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...await sign(emptyCompletedRaw, created.workOrderId)
    },
    body: emptyCompletedRaw
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:05:30.000Z")
  });
  assert.equal(emptyCompleted.status, 400);
  assert.equal((await emptyCompleted.json() as any).reason, "Missing completed delivery");

  const expired = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: rawBody
  }), {
    orchestrator: runtime,
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:20:30.000Z")
  });
  assert.equal(expired.status, 401);

  const previousNodeEnv = process.env.NODE_ENV;
  const previousPlatformSignatureSecret = process.env.PLATFORM_SIGNATURE_SECRET;
  const previousSecretOfficialKey = process.env.SECRET_OFFICIAL_KEY;
  restoreEnvValue("NODE_ENV", "production");
  delete process.env.PLATFORM_SIGNATURE_SECRET;
  delete process.env.SECRET_OFFICIAL_KEY;

  const defaultSecretRaw = JSON.stringify({
    orderId: created.order.orderId,
    callbackId: "cb-default-secret",
    taskToken: created.taskToken,
    payload: {
      platformWorkOrderId: created.workOrderId,
      status: "completed",
      delivery: {
        summary: "已完成默认密钥校验用结果"
      }
    }
  });
  const defaultSecretHeaders = await buildPlatformSignatureHeaders({
    body: defaultSecretRaw,
    keyId: "official-key",
    timestamp: "2026-05-27T09:05:00.000Z",
    workOrderId: created.workOrderId,
    secretResolver: async () => "dev-platform-signature-secret"
  });
  const defaultSecret = await handleAgentCallbackRequest(new Request("http://localhost/api/agent-callbacks", {
    method: "POST",
    headers: { "content-type": "application/json", ...defaultSecretHeaders },
    body: defaultSecretRaw
  }), {
    orchestrator: runtime,
    now: new Date("2026-05-27T09:05:30.000Z")
  });
  assert.equal(defaultSecret.status, 401);

  restoreEnvValue("NODE_ENV", previousNodeEnv);
  restoreEnvValue("PLATFORM_SIGNATURE_SECRET", previousPlatformSignatureSecret);
  restoreEnvValue("SECRET_OFFICIAL_KEY", previousSecretOfficialKey);
}

async function sign(rawBody: string, workOrderId = "wo-test") {
  return buildPlatformSignatureHeaders({
    body: rawBody,
    keyId: "official-key",
    timestamp: "2026-05-27T09:05:00.000Z",
    workOrderId,
    secretResolver: async () => "route-secret"
  });
}

function signedRouteOptions() {
  return {
    secretResolver: async () => "route-secret",
    now: new Date("2026-05-27T09:05:30.000Z")
  };
}

function restoreEnvValue(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}

void main();
