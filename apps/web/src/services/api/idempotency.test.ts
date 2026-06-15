import assert from "node:assert/strict";
import {
  createIdempotencyConflictResponse,
  createInMemoryIdempotencyStore,
  getIdempotencyKey,
  hashRequestBody,
  runIdempotentRequest
} from "./idempotency";

async function jsonBody(response: Response): Promise<any> {
  return await response.json() as any;
}

async function main(): Promise<void> {
  assert.equal(getIdempotencyKey(new Request("http://localhost/api")), undefined);
  assert.equal(getIdempotencyKey(new Request("http://localhost/api", {
    headers: { "idempotency-key": "  order-create-001  " }
  })), "order-create-001");
  assert.equal(getIdempotencyKey(new Request("http://localhost/api", {
    headers: { "Idempotency-Key": "x".repeat(256) }
  })), undefined);

  assert.equal(
    hashRequestBody({ orderId: "order-001", requirements: { b: 2, a: 1 } }),
    hashRequestBody({ requirements: { a: 1, b: 2 }, orderId: "order-001" })
  );
  assert.notEqual(
    hashRequestBody({ orderId: "order-001", requirements: { a: 1 } }),
    hashRequestBody({ orderId: "order-001", requirements: { a: 2 } })
  );

  const conflict = createIdempotencyConflictResponse("req-conflict-001");
  assert.equal(conflict.status, 409);
  const conflictBody = await jsonBody(conflict);
  assert.equal(conflictBody.ok, false);
  assert.equal(conflictBody.error.code, "IDEMPOTENCY_CONFLICT");
  assert.equal(conflictBody.error.requestId, "req-conflict-001");

  const store = createInMemoryIdempotencyStore();
  let calls = 0;
  const first = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: hashRequestBody({ productId: "product-001" }),
    execute: async () => {
      calls += 1;
      return Response.json({ ok: true, orderId: "order-001" }, { status: 201 });
    }
  });
  assert.equal(first.status, 201);
  assert.deepEqual(await jsonBody(first), { ok: true, orderId: "order-001" });

  const replay = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: hashRequestBody({ productId: "product-001" }),
    execute: async () => {
      calls += 1;
      return Response.json({ ok: true, orderId: "order-002" }, { status: 201 });
    }
  });
  assert.equal(calls, 1);
  assert.equal(replay.status, 201);
  assert.deepEqual(await jsonBody(replay), { ok: true, orderId: "order-001" });

  const changedPayload = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: hashRequestBody({ productId: "product-002" }),
    requestId: "req-changed-001",
    execute: async () => {
      calls += 1;
      return Response.json({ ok: true }, { status: 201 });
    }
  });
  assert.equal(changedPayload.status, 409);
  assert.equal(calls, 1);

  const failureStore = createInMemoryIdempotencyStore();
  let failureCalls = 0;
  const failed = await runIdempotentRequest({
    store: failureStore,
    scope: "checkout:create-order",
    idempotencyKey: "key-500",
    requestHash: hashRequestBody({ productId: "product-500" }),
    execute: async () => {
      failureCalls += 1;
      return Response.json({ ok: false }, { status: 503 });
    }
  });
  assert.equal(failed.status, 503);

  const afterFailure = await runIdempotentRequest({
    store: failureStore,
    scope: "checkout:create-order",
    idempotencyKey: "key-500",
    requestHash: hashRequestBody({ productId: "product-500" }),
    execute: async () => {
      failureCalls += 1;
      return Response.json({ ok: true, recovered: true }, { status: 200 });
    }
  });
  assert.equal(failureCalls, 2);
  assert.equal(afterFailure.status, 200);

  const validationStore = createInMemoryIdempotencyStore();
  let validationCalls = 0;
  const invalid = await runIdempotentRequest({
    store: validationStore,
    scope: "checkout:create-order",
    idempotencyKey: "key-400",
    requestHash: hashRequestBody({ productId: "" }),
    execute: async () => {
      validationCalls += 1;
      return Response.json({ ok: false, error: { code: "BAD_REQUEST" } }, { status: 400 });
    }
  });
  assert.equal(invalid.status, 400);

  const replayInvalid = await runIdempotentRequest({
    store: validationStore,
    scope: "checkout:create-order",
    idempotencyKey: "key-400",
    requestHash: hashRequestBody({ productId: "" }),
    execute: async () => {
      validationCalls += 1;
      return Response.json({ ok: true }, { status: 200 });
    }
  });
  assert.equal(validationCalls, 1);
  assert.equal(replayInvalid.status, 400);
  assert.deepEqual(await jsonBody(replayInvalid), { ok: false, error: { code: "BAD_REQUEST" } });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
