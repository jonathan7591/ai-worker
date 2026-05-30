import { strict as assert } from "node:assert";
import type { AdapterRequest } from "./adapter-service";
import {
  buildPlatformSignatureHeaders,
  executeAdapterRequest,
  normalizeDispatchResponse,
  verifyPlatformSignature
} from "./adapter-executor";

async function main(): Promise<void> {
  const adapterRequest: AdapterRequest = {
    provider: "platform_http",
    url: "https://worker.example/dispatch",
    method: "POST",
    auth: { type: "platform_signature", keyId: "official-key" },
    body: {
      platformWorkOrderId: "wo-001",
      taskToken: "task-token",
      requirementFields: { product: "冻干猫粮" }
    }
  };

  const sent: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
  const result = await executeAdapterRequest(adapterRequest, {
    workOrderId: "wo-001",
    timeoutSeconds: 3,
    retryLimit: 0,
    now: () => new Date("2026-05-27T08:00:00.000Z"),
    secretResolver: async (secretRef) => {
      assert.equal(secretRef, "platform-signature:official-key");
      return "secret-value";
    },
    fetch: async (url, init) => {
      sent.push({
        url: String(url),
        headers: Object.fromEntries(new Headers(init?.headers).entries()),
        body: String(init?.body)
      });
      return new Response(JSON.stringify({ status: "accepted", executionId: "run-001" }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.response.status, "accepted");
    assert.equal(result.response.externalRunId, "run-001");
  }
  assert.equal(sent.length, 1);
  assert.equal(sent[0]?.url, "https://worker.example/dispatch");
  assert.equal(sent[0]?.headers["idempotency-key"], "wo-001");
  assert.equal(sent[0]?.headers["x-awm-work-order-id"], "wo-001");
  assert.equal(Boolean(sent[0]?.headers["x-awm-signature"]), true);
  assert.equal(sent[0]?.headers["x-awm-key-id"], "official-key");

  const rawBody = JSON.stringify({ ok: true });
  const headers = await buildPlatformSignatureHeaders({
    body: rawBody,
    keyId: "official-key",
    timestamp: "2026-05-27T08:00:00.000Z",
    workOrderId: "wo-001",
    secretResolver: async () => "secret-value"
  });
  assert.equal(await verifyPlatformSignature({
    body: rawBody,
    headers,
    secretResolver: async () => "secret-value",
    now: new Date("2026-05-27T08:01:00.000Z")
  }), true);
  assert.equal(await verifyPlatformSignature({
    body: rawBody,
    headers: { ...headers, "x-awm-signature": "bad" },
    secretResolver: async () => "secret-value",
    now: new Date("2026-05-27T08:01:00.000Z")
  }), false);

  const retryable = await executeAdapterRequest(adapterRequest, {
    workOrderId: "wo-002",
    timeoutSeconds: 3,
    retryLimit: 1,
    secretResolver: async () => "secret-value",
    fetch: async () => new Response("busy", { status: 503 })
  });
  assert.equal(retryable.ok, false);
  if (!retryable.ok) {
    assert.equal(retryable.error.retryable, true);
    assert.equal(retryable.error.statusCode, 503);
  }

  const invalid = await executeAdapterRequest(adapterRequest, {
    workOrderId: "wo-003",
    timeoutSeconds: 3,
    retryLimit: 1,
    secretResolver: async () => "secret-value",
    fetch: async () => new Response("invalid", { status: 422 })
  });
  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.equal(invalid.error.retryable, false);
    assert.equal(invalid.error.category, "invalid_payload");
  }

  assert.deepEqual(normalizeDispatchResponse({
    workflow_run_id: "wf-run-001",
    status: "accepted"
  }), {
    status: "accepted",
    externalRunId: "wf-run-001"
  });
}

void main();
