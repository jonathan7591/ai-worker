import assert from "node:assert/strict";
import {
  createMysqlPoolOptions,
  getSharedMysqlPool,
  isReadOnlySql,
  isRetryableMysqlError,
  retryMysqlReadOperation
} from "./mysql";

const options = createMysqlPoolOptions("mysql://user:pass@example.com:3306/app", {
  MYSQL_CONNECTION_LIMIT: "3",
  MYSQL_CONNECT_TIMEOUT_MS: "2500"
});

assert.equal(options.uri, "mysql://user:pass@example.com:3306/app");
assert.equal(options.waitForConnections, true);
assert.equal(options.connectionLimit, 3);
assert.equal(options.maxIdle, 3);
assert.equal(options.enableKeepAlive, true);
assert.equal(options.connectTimeout, 2500);

assert.equal(isReadOnlySql("select `user_id` from `platform_users` limit ?"), true);
assert.equal(isReadOnlySql("  SHOW STATUS where Variable_name = ?"), true);
assert.equal(isReadOnlySql("insert into fulfillment_orders values (?)"), false);

assert.equal(isRetryableMysqlError({ code: "ECONNRESET" }), true);
assert.equal(isRetryableMysqlError({ cause: { code: "PROTOCOL_CONNECTION_LOST" } }), true);
assert.equal(isRetryableMysqlError({ code: "ER_PARSE_ERROR" }), false);

async function main() {
  let attempts = 0;
  const retryResult = await retryMysqlReadOperation(
    "select 1",
    async () => {
      attempts += 1;
      if (attempts === 1) {
        const error = new Error("socket closed") as Error & { code: string };
        error.code = "ECONNRESET";
        throw error;
      }
      return "ok";
    },
    { retries: 1, delayMs: 1 }
  );
  assert.equal(retryResult, "ok");
  assert.equal(attempts, 2);

  attempts = 0;
  await assert.rejects(
    retryMysqlReadOperation(
      "select 1",
      async () => {
        attempts += 1;
        return new Promise(() => undefined);
      },
      { retries: 1, delayMs: 1, operationTimeoutMs: 250 }
    ),
    (error: unknown) => (error as { code?: string }).code === "MYSQL_READ_TIMEOUT"
  );
  assert.equal(attempts, 1);

  attempts = 0;
  await assert.rejects(
    retryMysqlReadOperation(
      "update platform_users set status = ?",
      async () => {
        attempts += 1;
        const error = new Error("socket closed") as Error & { code: string };
        error.code = "ECONNRESET";
        throw error;
      },
      { retries: 1, delayMs: 1 }
    ),
    /socket closed/
  );
  assert.equal(attempts, 1);

  const sharedPool = getSharedMysqlPool("mysql://user:pass@example.com:3306/app");
  assert.equal(getSharedMysqlPool("mysql://user:pass@example.com:3306/app"), sharedPool);
  await sharedPool.end();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
