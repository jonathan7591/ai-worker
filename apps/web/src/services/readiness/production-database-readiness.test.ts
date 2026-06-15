import { strict as assert } from "node:assert";
import {
  evaluateProductionDatabaseReadiness,
  type ProductionDatabaseReadinessInput
} from "./production-database-readiness";

const baseInput: ProductionDatabaseReadinessInput = {
  digitalWorkers: [
    {
      digitalWorkerId: "dw-ready-001",
      listingStatus: "listed",
      verificationStatus: "passed",
      adapterConfig: {
        provider: "generic_http",
        testStatus: "passed",
        taskProductId: "product-dw-ready-001",
        auth: { type: "api_key", secretRef: "ready-key" }
      }
    }
  ],
  taskProducts: [
    {
      taskProductId: "product-dw-ready-001",
      listingStatus: "listed"
    }
  ],
  env: {
    SECRET_READY_KEY: "prod-secret"
  }
};

function issueCodes(input: ProductionDatabaseReadinessInput): string[] {
  return evaluateProductionDatabaseReadiness(input).issues.map((issue) => issue.code);
}

assert.equal(evaluateProductionDatabaseReadiness(baseInput).ok, true);

assert.deepEqual(issueCodes({
  ...baseInput,
  taskProducts: []
}), ["LISTED_WORKER_MISSING_TASK_PRODUCT"]);

assert.deepEqual(issueCodes({
  ...baseInput,
  digitalWorkers: [
    {
      ...baseInput.digitalWorkers[0],
      verificationStatus: "pending"
    }
  ]
}), ["LISTED_WORKER_NOT_VERIFICATION_PASSED"]);

assert.deepEqual(issueCodes({
  ...baseInput,
  digitalWorkers: [
    {
      ...baseInput.digitalWorkers[0],
      adapterConfig: {
        provider: "generic_http",
        taskProductId: "product-dw-ready-001",
        auth: { type: "api_key", secretRef: "ready-key" }
      }
    }
  ]
}), ["LISTED_WORKER_ADAPTER_TEST_NOT_PASSED"]);

assert.deepEqual(issueCodes({
  ...baseInput,
  env: {}
}), ["ADAPTER_SECRET_ENV_MISSING"]);

assert.deepEqual(issueCodes({
  ...baseInput,
  digitalWorkers: [
    {
      ...baseInput.digitalWorkers[0],
      adapterConfig: {
        provider: "generic_http",
        testStatus: "passed",
        taskProductId: "product-legacy",
        auth: { type: "api_key", secretRef: "ready-key" }
      }
    }
  ],
  taskProducts: [
    {
      taskProductId: "product-legacy",
      listingStatus: "listed"
    }
  ]
}), ["WORKER_PRODUCT_ID_BINDING_MISMATCH"]);

