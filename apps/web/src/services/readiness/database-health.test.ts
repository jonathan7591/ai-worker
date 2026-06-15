import assert from "node:assert/strict";
import { checkDatabaseHealth, classifyDatabaseHealth } from "./database-health";

assert.equal(classifyDatabaseHealth({ ok: true, latencyMs: 35 }).status, "ok");
assert.equal(classifyDatabaseHealth({ ok: true, latencyMs: 1500 }).status, "degraded");
assert.equal(classifyDatabaseHealth({ ok: false, errorCode: "ECONNRESET" }).status, "down");

async function main() {
  const healthy = await checkDatabaseHealth({
    query: async () => [[{ ok: 1 }], []]
  } as any);
  assert.equal(healthy.status, "ok");
  assert.equal(typeof healthy.latencyMs, "number");
  assert.match(healthy.checkedAt, /^\d{4}-\d{2}-\d{2}T/);

  const degraded = classifyDatabaseHealth({ ok: true, latencyMs: 1000 });
  assert.equal(degraded.status, "degraded");

  const down = await checkDatabaseHealth({
    query: async () => {
      const error = new Error("connection lost mysql://user:pass@host/db") as Error & { code: string };
      error.code = "ECONNRESET";
      throw error;
    }
  } as any);
  assert.equal(down.status, "down");
  assert.equal(down.errorCode, "ECONNRESET");
  assert.equal(JSON.stringify(down).includes("mysql://"), false);
  assert.equal(JSON.stringify(down).includes("user:pass"), false);

  const previousTimeout = process.env.DATABASE_HEALTH_TIMEOUT_MS;
  process.env.DATABASE_HEALTH_TIMEOUT_MS = "250";
  const timedOut = await checkDatabaseHealth({
    query: async () => new Promise(() => undefined)
  } as any);
  assert.equal(timedOut.status, "down");
  assert.equal(timedOut.errorCode, "HEALTH_CHECK_TIMEOUT");
  assert.ok(timedOut.latencyMs < 1_000);
  restoreEnvValue("DATABASE_HEALTH_TIMEOUT_MS", previousTimeout);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

function restoreEnvValue(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}
