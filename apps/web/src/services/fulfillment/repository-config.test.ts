import { resolveFulfillmentRepositoryConfig } from "./repository-config";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

function throws(fn: () => unknown, expectedMessage: string): void {
  try {
    fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.includes(expectedMessage)) {
      throw new Error(`Expected error including "${expectedMessage}", got "${message}"`);
    }
    return;
  }

  throw new Error(`Expected error including "${expectedMessage}"`);
}

const memory = resolveFulfillmentRepositoryConfig({});
equal(memory.type, "memory");

const explicitMemory = resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "memory"
});
equal(explicitMemory.type, "memory");

const file = resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "file",
  FULFILLMENT_STORE_DIR: "/tmp/fulfillment-store"
});
equal(file.type, "file");
if (file.type === "file") {
  equal(file.dataDir, "/tmp/fulfillment-store");
}

const mysql = resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "mysql",
  DATABASE_URL: "mysql://user:pass@localhost:3306/ai_worker_market"
});
equal(mysql.type, "mysql");

const drizzle = resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "drizzle",
  DATABASE_URL: "mysqls://user:pass@example.com:3306/ai_worker_market"
});
equal(drizzle.type, "mysql");

const productionMysql = resolveFulfillmentRepositoryConfig({
  NODE_ENV: "production",
  FULFILLMENT_REPOSITORY: "mysql",
  DATABASE_URL: "mysql://user:pass@localhost:3306/ai_worker_market"
});
equal(productionMysql.type, "mysql");

throws(() => resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "file"
}), "FULFILLMENT_STORE_DIR");

throws(() => resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "mysql"
}), "DATABASE_URL");

throws(() => resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "mysql",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/app"
}), "MySQL");

throws(() => resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "sqlite",
  DATABASE_URL: "sqlite:./dev.db"
}), "Unsupported fulfillment repository");

throws(() => resolveFulfillmentRepositoryConfig({
  FULFILLMENT_REPOSITORY: "prisma",
  DATABASE_URL: "mysql://user:pass@localhost:3306/app"
}), "Prisma is no longer used");

throws(() => resolveFulfillmentRepositoryConfig({
  NODE_ENV: "production"
}), "DATABASE_URL");

throws(() => resolveFulfillmentRepositoryConfig({
  NODE_ENV: "production",
  FULFILLMENT_REPOSITORY: "memory"
}), "not allowed in production");

throws(() => resolveFulfillmentRepositoryConfig({
  VERCEL_ENV: "production",
  FULFILLMENT_REPOSITORY: "file",
  FULFILLMENT_STORE_DIR: "/tmp/fulfillment-store"
}), "not allowed in production");

throws(() => resolveFulfillmentRepositoryConfig({
  VERCEL_ENV: "preview",
  FULFILLMENT_REPOSITORY: "memory"
}), "not allowed in production");

throws(() => resolveFulfillmentRepositoryConfig({
  APP_ENV: "beta",
  FULFILLMENT_REPOSITORY: "file",
  FULFILLMENT_STORE_DIR: "/tmp/fulfillment-store"
} as any), "not allowed in production");
