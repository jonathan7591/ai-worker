import { strict as assert } from "node:assert";
import {
  authenticateUserByCredential,
  createSeedUserDirectory,
  createSessionToken,
  getCurrentUserById,
  getTokenFromCookieHeader,
  parseSessionToken
} from "./session-service";
import {
  canMutateUserOrder,
  canPerformAdminOrderAction,
  canReadOwnerOrder,
  canReadUserOrder,
  canUseAdmin,
  canUseEmployerFeatures
} from "./rbac";

const token = createSessionToken("user-employer-001", 1779840000000);
assert.equal(parseSessionToken(token)?.userId, "user-employer-001");
assert.equal(parseSessionToken(`${token}x`), null);
assert.equal(parseSessionToken("bad-token"), null);

const previousNodeEnv = process.env.NODE_ENV;
const previousDatabaseUrl = process.env.DATABASE_URL;
const previousAuthSessionSecret = process.env.AUTH_SESSION_SECRET;

restoreEnvValue("NODE_ENV", "production");
delete process.env.AUTH_SESSION_SECRET;
assert.throws(
  () => createSessionToken("user-employer-001", 1779840000000),
  /AUTH_SESSION_SECRET/
);

process.env.AUTH_SESSION_SECRET = "production-session-secret";
delete process.env.DATABASE_URL;

async function main() {
  await assert.rejects(
    () => getCurrentUserById("user-employer-001"),
    /DATABASE_URL/
  );

  restoreProcessEnv();

  const directory = createSeedUserDirectory();

  const employer = await getCurrentUserById("user-employer-001", directory);
  assert.equal(employer?.role, "employer");
  assert.equal(employer?.ownerId, undefined);

  const owner = await getCurrentUserById("user-owner-invited-001", directory);
  assert.equal(owner?.role, "owner");
  assert.equal(owner?.ownerId, "invited-owner-001");

  const pendingOwner = await getCurrentUserById("user-owner-review-001", directory);
  assert.equal(pendingOwner, null);

  const operator = await getCurrentUserById("user-admin-001", directory);
  assert.equal(operator?.role, "operator");

  assert.equal(canUseEmployerFeatures(employer), true);
  assert.equal(canUseEmployerFeatures(owner), false);
  assert.equal(canUseAdmin(operator), true);
  assert.equal(canUseAdmin(employer), false);

  assert.equal(canReadUserOrder(employer, { employerId: "user-employer-001" }), true);
  assert.equal(canReadUserOrder(employer, { employerId: "user-other" }), false);
  assert.equal(canMutateUserOrder(employer, { employerId: "user-employer-001" }), true);
  assert.equal(canMutateUserOrder(operator, { employerId: "user-employer-001" }), false);

  assert.equal(canReadOwnerOrder(owner, { ownerId: "invited-owner-001" }), true);
  assert.equal(canReadOwnerOrder(owner, { ownerId: "official-owner" }), false);

  assert.equal(canPerformAdminOrderAction(operator, "quality_passed"), true);
  assert.equal(canPerformAdminOrderAction(operator, "mark_settled"), false);
  assert.equal(canPerformAdminOrderAction(employer, "quality_passed"), false);

  assert.equal(getTokenFromCookieHeader("foo=bar; awm_session=session-token; theme=light"), "session-token");

  const credentialUser = await authenticateUserByCredential("buyer@example.com", "Demo@2026", directory);
  assert.equal(credentialUser?.userId, "user-employer-001");

  const phoneCredentialUser = await authenticateUserByCredential("13800000004", "Demo@2026", directory);
  assert.equal(phoneCredentialUser?.userId, "user-owner-invited-001");

  const wrongPasswordUser = await authenticateUserByCredential("buyer@example.com", "wrong-password", directory);
  assert.equal(wrongPasswordUser, null);
}

main().catch((error) => {
  restoreProcessEnv();
  console.error(error);
  process.exit(1);
});

function restoreProcessEnv(): void {
  restoreEnvValue("NODE_ENV", previousNodeEnv);
  restoreEnvValue("DATABASE_URL", previousDatabaseUrl);
  restoreEnvValue("AUTH_SESSION_SECRET", previousAuthSessionSecret);
}

function restoreEnvValue(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}
