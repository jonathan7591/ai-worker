import assert from "node:assert/strict";
import { createDatabaseHealthResponse } from "../../../../services/readiness/database-health-response";

async function main() {
  const healthy = await createDatabaseHealthResponse(async () => ({
    status: "ok",
    latencyMs: 35,
    checkedAt: "2026-06-01T00:00:00.000Z"
  }));
  assert.equal(healthy.status, 200);
  const healthyBody = await healthy.json() as any;
  assert.equal(healthyBody.ok, true);
  assert.equal(healthyBody.database.status, "ok");
  assert.equal(typeof healthyBody.database.latencyMs, "number");
  assert.equal(typeof healthyBody.database.checkedAt, "string");

  const down = await createDatabaseHealthResponse(async () => ({
    status: "down",
    latencyMs: 3,
    checkedAt: "2026-06-01T00:00:00.000Z",
    errorCode: "ECONNRESET",
    message: "Database health check failed."
  }));
  assert.equal(down.status, 503);
  const downBody = await down.json() as any;
  assert.equal(downBody.ok, false);
  assert.equal(downBody.database.status, "down");
  assert.equal(JSON.stringify(downBody).includes("DATABASE_URL"), false);
  assert.equal(JSON.stringify(downBody).includes("mysql://"), false);
  assert.equal(JSON.stringify(downBody).includes("user:pass"), false);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
