import assert from "node:assert/strict";
import {
  createApiErrorResponse,
  getRequestId,
  normalizeApiError,
  withApiErrorBoundary
} from "./api-error";

assert.match(getRequestId(new Request("http://localhost/api")), /^req_/);
assert.equal(getRequestId(new Request("http://localhost/api", {
  headers: { "x-request-id": "req-client-001" }
})), "req-client-001");

const normalized = normalizeApiError(Object.assign(new Error("database failed"), { code: "ECONNRESET" }));
assert.equal(normalized.code, "SERVICE_UNAVAILABLE");
assert.equal(normalized.status, 503);
assert.equal(normalizeApiError(Object.assign(new Error("read timed out"), { code: "MYSQL_READ_TIMEOUT" })).status, 503);
assert.equal(normalizeApiError(Object.assign(new Error("auth directory down"), { code: "AUTH_DIRECTORY_UNAVAILABLE" })).status, 503);

async function main() {
  const response = createApiErrorResponse(new Error("secret database url mysql://user:pass@host/db"), {
    requestId: "req-test-001"
  });
  assert.equal(response.status, 500);
  const body = await response.json() as any;
  assert.equal(body.ok, false);
  assert.equal(body.error.requestId, "req-test-001");
  assert.equal(JSON.stringify(body).includes("mysql://"), false);

  const failedQueryResponse = createApiErrorResponse(new Error(
    "Failed query: select * from users where password = 'p@ssw0rd'"
  ), {
    requestId: "req-test-002"
  });
  const failedQueryBody = await failedQueryResponse.json() as any;
  const failedQueryJson = JSON.stringify(failedQueryBody);
  assert.equal(failedQueryJson.includes("Failed query"), false);
  assert.equal(failedQueryJson.includes("select * from users"), false);
  assert.equal(failedQueryJson.includes("p@ssw0rd"), false);

  assert.equal(normalizeApiError(Object.assign(new Error("bad input"), { status: 400 })).code, "BAD_REQUEST");
  assert.equal(normalizeApiError(Object.assign(new Error("login required"), { status: 401 })).code, "UNAUTHORIZED");
  assert.equal(normalizeApiError(Object.assign(new Error("forbidden"), { status: 403 })).code, "FORBIDDEN");
  assert.equal(normalizeApiError(Object.assign(new Error("missing"), { status: 404 })).code, "NOT_FOUND");
  assert.equal(normalizeApiError(new Error("unexpected")).code, "INTERNAL_ERROR");
  assert.equal(normalizeApiError(Object.assign(new Error("pool closed"), { errno: 1040 })).status, 503);

  const boundaryResponse = await withApiErrorBoundary(async () => {
    throw Object.assign(new Error("connect ETIMEDOUT mysql://root:secret@db/prod"), { code: "ETIMEDOUT" });
  })(new Request("http://localhost/api", {
    headers: { "x-request-id": "req-boundary-001" }
  }));
  assert.equal(boundaryResponse.status, 503);
  const boundaryBody = await boundaryResponse.json() as any;
  assert.equal(boundaryBody.error.code, "SERVICE_UNAVAILABLE");
  assert.equal(boundaryBody.error.requestId, "req-boundary-001");
  assert.equal(JSON.stringify(boundaryBody).includes("mysql://"), false);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
