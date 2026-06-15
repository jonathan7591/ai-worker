import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../../../services/auth/session-service";
import {
  createBetaApplication,
  resetBetaApplicationStore
} from "../../../../../../services/beta-applications/beta-application-service";
import { POST } from "./route";

async function main(): Promise<void> {
  await resetBetaApplicationStore();
  const application = await createBetaApplication({
    name: "星野个护旗舰店",
    contact: "ops@example.com",
    role: "employer",
    scenario: "希望用数字员工整理商品详情页素材",
    password: "Secure@2026",
    confirmPassword: "Secure@2026"
  });

  const unauthorized = await POST(jsonRequest("http://localhost/api/admin/beta-applications/x/actions", undefined, {
    action: "approve",
    note: "通过"
  }), context(application.applicationId));
  assert.equal(unauthorized.status, 401);

  const forbidden = await POST(jsonRequest("http://localhost/api/admin/beta-applications/x/actions", "user-employer-001", {
    action: "approve",
    note: "通过"
  }), context(application.applicationId));
  assert.equal(forbidden.status, 403);

  const unsupported = await POST(jsonRequest("http://localhost/api/admin/beta-applications/x/actions", "user-admin-001", {
    action: "archive",
    note: "不支持"
  }), context(application.applicationId));
  assert.equal(unsupported.status, 400);

  const approved = await POST(jsonRequest("http://localhost/api/admin/beta-applications/x/actions", "user-admin-001", {
    action: "approve",
    note: "已完成内测名单核验"
  }), context(application.applicationId));
  assert.equal(approved.status, 200);
  const payload = await approved.json() as any;
  assert.equal(payload.ok, true);
  assert.equal(payload.application.status, "approved");
  assert.equal(payload.application.auditTrail.at(-1).operatorId, "user-admin-001");
}

function context(applicationId: string) {
  return {
    params: Promise.resolve({ applicationId })
  };
}

function jsonRequest(url: string, userId: string | undefined, body: unknown): Request {
  const headers = new Headers({ "content-type": "application/json" });
  if (userId) {
    headers.set("cookie", `${authCookieName}=${createSessionToken(userId, 1779840000000)}`);
  }
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

void main();
