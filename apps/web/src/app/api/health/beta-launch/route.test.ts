import assert from "node:assert/strict";
import { createBetaLaunchReadinessResponse } from "../../../../services/readiness/beta-launch-readiness-response";

async function main() {
  const ok = await createBetaLaunchReadinessResponse(async () => ({
    ok: true,
    stage: "protected",
    checkedAt: "2026-06-04T00:00:00.000Z",
    summary: {
      blockers: 0,
      warnings: 0,
      listedWorkers: 2,
      listedTaskProducts: 2
    },
    issues: []
  }));
  assert.equal(ok.status, 200);
  const okBody = await ok.json() as any;
  assert.equal(okBody.ok, true);
  assert.equal(okBody.readiness.summary.blockers, 0);

  const blocked = await createBetaLaunchReadinessResponse(async () => ({
    ok: false,
    stage: "protected",
    checkedAt: "2026-06-04T00:00:00.000Z",
    summary: {
      blockers: 1,
      warnings: 0,
      listedWorkers: 0,
      listedTaskProducts: 0
    },
    issues: [{
      code: "REHEARSAL_NORMAL_ORDER_MISSING",
      severity: "blocker",
      message: "R1 normal completion rehearsal evidence is missing."
    }]
  }));
  assert.equal(blocked.status, 503);
  const blockedBody = await blocked.json() as any;
  assert.equal(blockedBody.ok, false);
  assert.equal(blockedBody.readiness.issues[0].code, "REHEARSAL_NORMAL_ORDER_MISSING");

  const failed = await createBetaLaunchReadinessResponse(async () => {
    throw new Error("DATABASE_URL=mysql://user:pass@example.com/prod password_hash leaked");
  });
  assert.equal(failed.status, 503);
  const failedText = JSON.stringify(await failed.json());
  assert.equal(failedText.includes("mysql://"), false);
  assert.equal(failedText.includes("DATABASE_URL=mysql"), false);
  assert.equal(failedText.includes("password_hash"), false);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
