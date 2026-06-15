import { strict as assert } from "node:assert";
import { resetBetaApplicationStore } from "../../../services/beta-applications/beta-application-service";
import { POST } from "./route";

async function main(): Promise<void> {
  await resetBetaApplicationStore();

  const invalid = await POST(jsonRequest("http://localhost/api/beta-applications", {
    name: "",
    contact: "",
    role: "employer",
    scenario: ""
  }));
  assert.equal(invalid.status, 400);

  const ok = await POST(jsonRequest("http://localhost/api/beta-applications", {
    name: "星野个护旗舰店",
    contact: "ops@example.com",
    role: "employer",
    scenario: "希望用数字员工整理商品详情页素材",
    password: "Secure@2026",
    confirmPassword: "Secure@2026"
  }));
  assert.equal(ok.status, 200);
  const payload = await ok.json() as any;
  assert.equal(payload.ok, true);
  assert.equal(payload.application.status, "approved");
  assert.equal(payload.application.name, "星野个护旗舰店");
  assert.match(payload.application.accountUserId, /^user-employer-/);

  const ownerMissingInvite = await POST(jsonRequest("http://localhost/api/beta-applications", {
    name: "邀约服务商",
    contact: "owner@example.com",
    role: "owner",
    scenario: "已有可交付的数字员工服务",
    password: "Secure@2026",
    confirmPassword: "Secure@2026"
  }));
  assert.equal(ownerMissingInvite.status, 400);

  const ownerOk = await POST(jsonRequest("http://localhost/api/beta-applications", {
    name: "邀约服务商",
    contact: "owner@example.com",
    role: "owner",
    scenario: "已有可交付的数字员工服务",
    password: "Secure@2026",
    confirmPassword: "Secure@2026",
    inviteCode: "OWNER-DEMO-001"
  }));
  assert.equal(ownerOk.status, 200);
  const ownerPayload = await ownerOk.json() as any;
  assert.equal(ownerPayload.application.role, "owner");
  assert.match(ownerPayload.application.ownerId, /^owner-/);
}

function jsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

void main();
