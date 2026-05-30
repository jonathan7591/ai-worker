import { strict as assert } from "node:assert";
import {
  assertProductionReadiness,
  isProtectedRuntimeEnvironment,
  type ProductionReadinessEnv
} from "./production-gates";

function throwsFor(env: ProductionReadinessEnv, expectedMessage: string): void {
  try {
    assertProductionReadiness(env);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes(expectedMessage)) {
      throw new Error(`Expected error including "${expectedMessage}", got "${message}"`);
    }
    return;
  }

  throw new Error(`Expected error including "${expectedMessage}"`);
}

const ready: ProductionReadinessEnv = {
  NODE_ENV: "production",
  DATABASE_URL: "mysql://user:pass@example.com:3306/ai_worker_market",
  FULFILLMENT_REPOSITORY: "mysql",
  AUTH_SESSION_SECRET: "production-session-secret",
  INTERNAL_JOB_TOKEN: "production-internal-job-token",
  PLATFORM_SIGNATURE_SECRET: "production-platform-signature-secret"
};

assert.equal(isProtectedRuntimeEnvironment({ NODE_ENV: "development" }), false);
assert.equal(isProtectedRuntimeEnvironment({ NODE_ENV: "production" }), true);
assert.equal(isProtectedRuntimeEnvironment({ VERCEL_ENV: "preview" }), true);
assert.equal(isProtectedRuntimeEnvironment({ APP_ENV: "beta" }), true);

assertProductionReadiness(ready);

throwsFor({
  ...ready,
  DATABASE_URL: undefined
}, "DATABASE_URL");

throwsFor({
  ...ready,
  FULFILLMENT_REPOSITORY: "memory"
}, "FULFILLMENT_REPOSITORY=memory");

throwsFor({
  ...ready,
  AUTH_SESSION_SECRET: undefined
}, "AUTH_SESSION_SECRET");

throwsFor({
  ...ready,
  AUTH_SESSION_SECRET: "dev-only-ai-worker-market-session-secret"
}, "AUTH_SESSION_SECRET");

throwsFor({
  ...ready,
  DEMO_AUTH_MODE: "header"
}, "DEMO_AUTH_MODE=header");

throwsFor({
  ...ready,
  INTERNAL_JOB_TOKEN: undefined
}, "INTERNAL_JOB_TOKEN");

throwsFor({
  ...ready,
  PLATFORM_SIGNATURE_SECRET: "dev-platform-signature-secret"
}, "PLATFORM_SIGNATURE_SECRET");

assertProductionReadiness({
  NODE_ENV: "development",
  DEMO_AUTH_MODE: "header",
  FULFILLMENT_REPOSITORY: "memory"
});
