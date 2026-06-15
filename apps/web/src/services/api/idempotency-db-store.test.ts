import assert from "node:assert/strict";
import { NextResponse } from "next/server";
import { createDatabaseIdempotencyStore, type IdempotencyDb } from "./idempotency-db-store";
import { runIdempotentRequest, type StoredIdempotencyResult } from "./idempotency";

async function jsonBody(response: Response): Promise<any> {
  return await response.json() as any;
}

async function main(): Promise<void> {
  const fakeDb = createFakeIdempotencyDb();
  const store = createDatabaseIdempotencyStore(fakeDb);

  let calls = 0;
  const first = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: "hash-a",
    execute: async () => {
      calls += 1;
      return NextResponse.json({ ok: true, orderId: "order-001" }, { status: 200 });
    }
  });
  assert.equal(first.status, 200);
  assert.deepEqual(await jsonBody(first), { ok: true, orderId: "order-001" });

  const replay = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: "hash-a",
    execute: async () => {
      calls += 1;
      return NextResponse.json({ ok: true, orderId: "order-002" }, { status: 200 });
    }
  });
  assert.equal(calls, 1);
  assert.equal(replay.status, 200);
  assert.deepEqual(await jsonBody(replay), { ok: true, orderId: "order-001" });

  const conflict = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: "hash-b",
    execute: async () => {
      calls += 1;
      return NextResponse.json({ ok: true, orderId: "order-003" }, { status: 200 });
    }
  });
  assert.equal(conflict.status, 409);
  assert.equal(calls, 1);
  assert.equal((await jsonBody(conflict)).error.code, "IDEMPOTENCY_CONFLICT");

  await store.set({
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: "hash-overwrite",
    responseBody: { ok: true, orderId: "order-overwrite" },
    statusCode: 200,
    expiresAt: new Date(Date.now() + 60_000)
  });
  assert.deepEqual(
    await store.get("checkout:create-order", "key-001"),
    {
      scope: "checkout:create-order",
      idempotencyKey: "key-001",
      requestHash: "hash-a",
      responseBody: { ok: true, orderId: "order-001" },
      statusCode: 200,
      expiresAt: (await store.get("checkout:create-order", "key-001"))?.expiresAt
    }
  );

  const expiredStore = createDatabaseIdempotencyStore(createFakeIdempotencyDb([
    {
      scope: "tasks:dispatch",
      idempotencyKey: "key-expired",
      requestHash: "hash-old",
      responseBody: { ok: true, orderId: "order-old" },
      statusCode: 200,
      expiresAt: new Date(Date.now() - 1_000)
    }
  ]));
  let expiredCalls = 0;
  const afterExpired = await runIdempotentRequest({
    store: expiredStore,
    scope: "tasks:dispatch",
    idempotencyKey: "key-expired",
    requestHash: "hash-new",
    execute: async () => {
      expiredCalls += 1;
      return NextResponse.json({ ok: true, orderId: "order-new" }, { status: 201 });
    }
  });
  assert.equal(afterExpired.status, 201);
  assert.equal(expiredCalls, 1);
  assert.deepEqual(await jsonBody(afterExpired), { ok: true, orderId: "order-new" });

  const failureStore = createDatabaseIdempotencyStore(createFakeIdempotencyDb());
  let failureCalls = 0;
  const failed = await runIdempotentRequest({
    store: failureStore,
    scope: "tasks:dispatch",
    idempotencyKey: "key-500",
    requestHash: "hash-500",
    execute: async () => {
      failureCalls += 1;
      return NextResponse.json({ ok: false }, { status: 503 });
    }
  });
  assert.equal(failed.status, 503);

  const recovered = await runIdempotentRequest({
    store: failureStore,
    scope: "tasks:dispatch",
    idempotencyKey: "key-500",
    requestHash: "hash-500",
    execute: async () => {
      failureCalls += 1;
      return NextResponse.json({ ok: true, recovered: true }, { status: 200 });
    }
  });
  assert.equal(failureCalls, 2);
  assert.deepEqual(await jsonBody(recovered), { ok: true, recovered: true });

  const duplicateDb = createFakeIdempotencyDb();
  const duplicateStore = createDatabaseIdempotencyStore(duplicateDb);
  await duplicateStore.set({
    scope: "checkout:create-order",
    idempotencyKey: "key-duplicate",
    requestHash: "hash-original",
    responseBody: { orderId: "order-original" },
    statusCode: 200,
    expiresAt: new Date(Date.now() + 60_000)
  });
  duplicateDb.forceDuplicateOnNextInsert();
  await duplicateStore.set({
    scope: "checkout:create-order",
    idempotencyKey: "key-race",
    requestHash: "hash-race",
    responseBody: { orderId: "order-race" },
    statusCode: 200,
    expiresAt: new Date(Date.now() + 60_000)
  });
  assert.equal(await duplicateStore.get("checkout:create-order", "key-race"), null);

  const concurrentStore = createDatabaseIdempotencyStore(createFakeIdempotencyDb());
  let releaseExecution: (() => void) | undefined;
  const executionGate = new Promise<void>((resolve) => {
    releaseExecution = resolve;
  });
  let concurrentCalls = 0;
  const executeOnce = async () => {
    concurrentCalls += 1;
    await executionGate;
    return NextResponse.json({ ok: true, orderId: "order-concurrent" }, { status: 200 });
  };
  const firstConcurrent = runIdempotentRequest({
    store: concurrentStore,
    scope: "checkout:create-order",
    idempotencyKey: "key-concurrent",
    requestHash: "hash-concurrent",
    execute: executeOnce
  });
  const secondConcurrent = runIdempotentRequest({
    store: concurrentStore,
    scope: "checkout:create-order",
    idempotencyKey: "key-concurrent",
    requestHash: "hash-concurrent",
    execute: executeOnce
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  releaseExecution?.();
  const [firstConcurrentResponse, secondConcurrentResponse] = await Promise.all([firstConcurrent, secondConcurrent]);
  assert.equal(concurrentCalls, 1);
  assert.deepEqual(await jsonBody(firstConcurrentResponse), { ok: true, orderId: "order-concurrent" });
  assert.deepEqual(await jsonBody(secondConcurrentResponse), { ok: true, orderId: "order-concurrent" });

  const conflictingConcurrentStore = createDatabaseIdempotencyStore(createFakeIdempotencyDb());
  let releaseConflictingExecution: (() => void) | undefined;
  const conflictingExecutionGate = new Promise<void>((resolve) => {
    releaseConflictingExecution = resolve;
  });
  let conflictingCalls = 0;
  const firstConflicting = runIdempotentRequest({
    store: conflictingConcurrentStore,
    scope: "checkout:create-order",
    idempotencyKey: "key-concurrent-conflict",
    requestHash: "hash-concurrent-a",
    execute: async () => {
      conflictingCalls += 1;
      await conflictingExecutionGate;
      return NextResponse.json({ ok: true, orderId: "order-concurrent-conflict" }, { status: 200 });
    }
  });
  const secondConflicting = runIdempotentRequest({
    store: conflictingConcurrentStore,
    scope: "checkout:create-order",
    idempotencyKey: "key-concurrent-conflict",
    requestHash: "hash-concurrent-b",
    requestId: "req-concurrent-conflict",
    execute: async () => {
      conflictingCalls += 1;
      return NextResponse.json({ ok: true, orderId: "order-should-not-run" }, { status: 200 });
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  releaseConflictingExecution?.();
  const [firstConflictingResponse, secondConflictingResponse] = await Promise.all([firstConflicting, secondConflicting]);
  assert.equal(conflictingCalls, 1);
  assert.equal(firstConflictingResponse.status, 200);
  assert.equal(secondConflictingResponse.status, 409);
  assert.equal((await jsonBody(secondConflictingResponse)).error.requestId, "req-concurrent-conflict");
}

function createFakeIdempotencyDb(initialRecords: StoredIdempotencyResult[] = []): IdempotencyDb & {
  forceDuplicateOnNextInsert(): void;
} {
  const records = new Map<string, StoredIdempotencyResult>();
  let shouldDuplicateNextInsert = false;
  for (const record of initialRecords) {
    records.set(getStoreKey(record.scope, record.idempotencyKey), cloneRecord(record));
  }

  return {
    forceDuplicateOnNextInsert() {
      shouldDuplicateNextInsert = true;
    },
    select() {
      return {
        from() {
          return {
            where() {
              return {
                async limit() {
                  return Array.from(records.values()).map(cloneRecord);
                }
              };
            }
          };
        }
      };
    },
    insert() {
      return {
        async values(values: Record<string, unknown>) {
          if (shouldDuplicateNextInsert) {
            shouldDuplicateNextInsert = false;
            throw Object.assign(new Error("Duplicate entry"), { code: "ER_DUP_ENTRY", errno: 1062 });
          }
          const record = mapInsertValues(values);
          const key = getStoreKey(record.scope, record.idempotencyKey);
          if (records.has(key)) {
            throw Object.assign(new Error("Duplicate entry"), { code: "ER_DUP_ENTRY", errno: 1062 });
          }
          records.set(key, cloneRecord(record));
        }
      };
    }
  };
}

function mapInsertValues(values: Record<string, unknown>): StoredIdempotencyResult {
  return {
    scope: String(values.scope),
    idempotencyKey: String(values.idempotencyKey),
    requestHash: String(values.requestHash),
    responseBody: values.responseBody,
    statusCode: Number(values.statusCode),
    expiresAt: values.expiresAt instanceof Date ? values.expiresAt : new Date(String(values.expiresAt))
  };
}

function getStoreKey(scope: string, idempotencyKey: string): string {
  return `${scope}:${idempotencyKey}`;
}

function cloneRecord(record: StoredIdempotencyResult): StoredIdempotencyResult {
  return {
    ...record,
    responseBody: JSON.parse(JSON.stringify(record.responseBody)) as unknown,
    expiresAt: new Date(record.expiresAt)
  };
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
