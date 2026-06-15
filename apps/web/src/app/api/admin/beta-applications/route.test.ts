import { strict as assert } from "node:assert";
import { authCookieName, createSessionToken } from "../../../../services/auth/session-service";
import {
  createBetaApplication,
  resetBetaApplicationStore
} from "../../../../services/beta-applications/beta-application-service";
import { GET } from "./route";

async function main(): Promise<void> {
  await resetBetaApplicationStore();
  await createBetaApplication({
    name: "星野个护旗舰店",
    contact: "ops@example.com",
    role: "employer",
    scenario: "希望用数字员工整理商品详情页素材",
    password: "Secure@2026",
    confirmPassword: "Secure@2026"
  });

  const unauthorized = await GET(new Request("http://localhost/api/admin/beta-applications"));
  assert.equal(unauthorized.status, 401);

  const forbidden = await GET(authRequest("http://localhost/api/admin/beta-applications", "user-employer-001"));
  assert.equal(forbidden.status, 403);

  const ok = await GET(authRequest("http://localhost/api/admin/beta-applications", "user-admin-001"));
  assert.equal(ok.status, 200);
  const payload = await ok.json() as any;
  assert.equal(payload.ok, true);
  assert.equal(payload.items.length, 1);
  assert.equal(payload.stats.pendingReview, 0);
  assert.equal(payload.stats.approved, 1);
}

function authRequest(url: string, userId: string): Request {
  return new Request(url, {
    headers: { cookie: `${authCookieName}=${createSessionToken(userId, 1779840000000)}` }
  });
}

void main();
