import { strict as assert } from "node:assert";
import {
  createBetaApplication,
  getRegisteredOwnerByUserId,
  getRegisteredPlatformUserById,
  listBetaApplications,
  reloadBetaApplicationStoreForTest,
  resetBetaApplicationStore,
  updateBetaApplicationStatus,
  validateOwnerInviteCode
} from "./beta-application-service";

async function main(): Promise<void> {
  await resetBetaApplicationStore();

  assert.equal(validateOwnerInviteCode("OWNER-DEMO-001"), true);
  assert.equal(validateOwnerInviteCode("BAD-CODE"), false);

  const created = await createBetaApplication({
    name: "星野个护旗舰店",
    contact: "ops@example.com",
    role: "employer",
    scenario: "希望用数字员工整理商品详情页素材",
    password: "Secure@2026",
    confirmPassword: "Secure@2026"
  });

  assert.match(created.applicationId, /^BETA-/);
  assert.equal(created.status, "approved");
  assert.match(created.accountUserId ?? "", /^user-employer-/);
  assert.equal(created.auditTrail.length, 2);
  assert.equal(created.auditTrail[0].action, "submitted");
  assert.equal(created.auditTrail[1].action, "account_created");

  const list = await listBetaApplications();
  assert.equal(list.stats.total, 1);
  assert.equal(list.stats.pendingReview, 0);
  assert.equal(list.stats.approved, 1);
  assert.equal(list.items[0].name, "星野个护旗舰店");
  assert.equal(list.items[0].roleLabel, "雇主");

  const employerUser = await getRegisteredPlatformUserById(created.accountUserId ?? "");
  assert.equal(employerUser?.role, "employer");
  assert.equal(employerUser?.status, "active");
  assert.equal(employerUser?.email, "ops@example.com");
  assert.ok(employerUser?.passwordHash?.startsWith("scrypt$"));

  await assert.rejects(
    () => createBetaApplication({
      name: "邀约服务商",
      contact: "owner@example.com",
      role: "owner",
      scenario: "已有可交付的数字员工服务",
      password: "Secure@2026",
      confirmPassword: "Secure@2026"
    }),
    /邀请码/
  );

  const owner = await createBetaApplication({
    name: "邀约服务商",
    contact: "owner@example.com",
    role: "owner",
    scenario: "已有可交付的数字员工服务",
    inviteCode: "OWNER-DEMO-001",
    password: "Secure@2026",
    confirmPassword: "Secure@2026"
  });
  assert.equal(owner.status, "approved");
  assert.match(owner.accountUserId ?? "", /^user-owner-/);
  assert.match(owner.ownerId ?? "", /^owner-/);
  const ownerUser = await getRegisteredPlatformUserById(owner.accountUserId ?? "");
  const ownerRecord = await getRegisteredOwnerByUserId(owner.accountUserId ?? "");
  assert.equal(ownerUser?.role, "owner");
  assert.equal(ownerRecord?.approvalStatus, "approved");

  await reloadBetaApplicationStoreForTest();
  const reloadedOwnerUser = await getRegisteredPlatformUserById(owner.accountUserId ?? "");
  const reloadedOwnerRecord = await getRegisteredOwnerByUserId(owner.accountUserId ?? "");
  assert.equal(reloadedOwnerUser?.email, "owner@example.com");
  assert.equal(reloadedOwnerRecord?.ownerId, owner.ownerId);

  const approved = await updateBetaApplicationStatus(created.applicationId, {
    action: "approve",
    operatorId: "user-admin-001",
    note: "已完成内测名单核验"
  });

  assert.equal(approved.status, "approved");
  assert.equal(approved.auditTrail.at(-1)?.action, "approve");
  assert.equal(approved.auditTrail.at(-1)?.operatorId, "user-admin-001");

  const afterApproval = await listBetaApplications();
  assert.equal(afterApproval.stats.pendingReview, 0);
  assert.equal(afterApproval.stats.approved, 2);

  await assert.rejects(
    () => createBetaApplication({
      name: "",
      contact: "  ",
      role: "employer",
      scenario: "短",
      password: "Secure@2026",
      confirmPassword: "Secure@2026"
    }),
    /请补充完整申请信息/
  );

  await assert.rejects(
    () => createBetaApplication({
      name: "密码不一致",
      contact: "mismatch@example.com",
      role: "employer",
      scenario: "希望开通雇主账号",
      password: "Secure@2026",
      confirmPassword: "Other@2026"
    }),
    /两次输入的密码不一致/
  );

  await assert.rejects(
    () => createBetaApplication({
      name: "运营同学",
      contact: "operator@example.com",
      role: "operator",
      scenario: "希望参与平台审核",
      password: "Secure@2026",
      confirmPassword: "Secure@2026"
    }),
    /平台运营账号由内部创建/
  );
}

void main();
