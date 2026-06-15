export interface ProductionDatabaseReadinessInput {
  digitalWorkers: Array<{
    digitalWorkerId: string;
    listingStatus: string;
    verificationStatus: string;
    adapterConfig?: unknown;
  }>;
  taskProducts: Array<{
    taskProductId: string;
    listingStatus: string;
  }>;
  env: Record<string, string | undefined>;
}

export interface ProductionDatabaseReadinessIssue {
  code:
    | "LISTED_WORKER_MISSING_TASK_PRODUCT"
    | "LISTED_WORKER_NOT_VERIFICATION_PASSED"
    | "LISTED_WORKER_ADAPTER_TEST_NOT_PASSED"
    | "WORKER_PRODUCT_ID_BINDING_MISMATCH"
    | "ADAPTER_SECRET_ENV_MISSING";
  digitalWorkerId?: string;
  taskProductId?: string;
  message: string;
}

export interface ProductionDatabaseReadinessResult {
  ok: boolean;
  issues: ProductionDatabaseReadinessIssue[];
}

export function evaluateProductionDatabaseReadiness(
  input: ProductionDatabaseReadinessInput
): ProductionDatabaseReadinessResult {
  const taskProductsById = new Map(input.taskProducts.map((product) => [product.taskProductId, product]));
  const issues = input.digitalWorkers
    .filter((worker) => worker.listingStatus === "listed")
    .flatMap((worker) => evaluateListedWorker(worker, taskProductsById, input.env));

  return {
    ok: issues.length === 0,
    issues
  };
}

function evaluateListedWorker(
  worker: ProductionDatabaseReadinessInput["digitalWorkers"][number],
  taskProductsById: Map<string, ProductionDatabaseReadinessInput["taskProducts"][number]>,
  env: Record<string, string | undefined>
): ProductionDatabaseReadinessIssue[] {
  const issues: ProductionDatabaseReadinessIssue[] = [];
  const adapterConfig = asRecord(worker.adapterConfig);
  const taskProductId = stringValue(adapterConfig.taskProductId) || `product-${worker.digitalWorkerId}`;
  const taskProduct = taskProductsById.get(taskProductId);

  if (!taskProduct || taskProduct.listingStatus !== "listed") {
    issues.push({
      code: "LISTED_WORKER_MISSING_TASK_PRODUCT",
      digitalWorkerId: worker.digitalWorkerId,
      taskProductId,
      message: "Listed worker must have a listed task product."
    });
  }

  if (worker.verificationStatus !== "passed") {
    issues.push({
      code: "LISTED_WORKER_NOT_VERIFICATION_PASSED",
      digitalWorkerId: worker.digitalWorkerId,
      taskProductId,
      message: "Listed worker must have verificationStatus=passed."
    });
  }

  if (adapterConfig.testStatus !== "passed") {
    issues.push({
      code: "LISTED_WORKER_ADAPTER_TEST_NOT_PASSED",
      digitalWorkerId: worker.digitalWorkerId,
      taskProductId,
      message: "Listed worker adapter testStatus must be passed."
    });
  }

  if (taskProductId !== `product-${worker.digitalWorkerId}`) {
    issues.push({
      code: "WORKER_PRODUCT_ID_BINDING_MISMATCH",
      digitalWorkerId: worker.digitalWorkerId,
      taskProductId,
      message: "Worker-backed task product must use product-${digitalWorkerId} binding."
    });
  }

  const secretRef = getSecretRef(adapterConfig.auth);
  if (secretRef && !env[getSecretEnvName(secretRef)]) {
    issues.push({
      code: "ADAPTER_SECRET_ENV_MISSING",
      digitalWorkerId: worker.digitalWorkerId,
      taskProductId,
      message: `Missing secret env for adapter secretRef: ${secretRef}.`
    });
  }

  return issues;
}

function getSecretRef(auth: unknown): string | undefined {
  const value = asRecord(auth);
  return stringValue(value.secretRef);
}

function getSecretEnvName(secretRef: string): string {
  return `SECRET_${secretRef.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase()}`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
