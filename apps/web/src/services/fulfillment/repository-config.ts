export type FulfillmentRepositoryConfig =
  | { type: "memory" }
  | { type: "file"; dataDir: string }
  | { type: "mysql"; databaseUrl: string };

export type FulfillmentRepositoryEnv = Partial<Record<
  "FULFILLMENT_REPOSITORY" | "FULFILLMENT_STORE_DIR" | "DATABASE_URL" | "NODE_ENV" | "VERCEL_ENV" | "APP_ENV",
  string
>>;

export function resolveFulfillmentRepositoryConfig(
  env: FulfillmentRepositoryEnv
): FulfillmentRepositoryConfig {
  const isProduction = env.NODE_ENV === "production" || env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview" || env.APP_ENV === "beta";
  const repositoryType = env.FULFILLMENT_REPOSITORY ?? (isProduction ? "mysql" : "memory");

  if (repositoryType === "memory") {
    assertNonProductionRepository(isProduction, repositoryType);
    return { type: "memory" };
  }

  if (repositoryType === "file") {
    assertNonProductionRepository(isProduction, repositoryType);
    if (!env.FULFILLMENT_STORE_DIR) {
      throw new Error("FULFILLMENT_STORE_DIR is required when FULFILLMENT_REPOSITORY=file");
    }

    return {
      type: "file",
      dataDir: env.FULFILLMENT_STORE_DIR
    };
  }

  if (repositoryType === "mysql" || repositoryType === "drizzle") {
    const databaseUrl = env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required when FULFILLMENT_REPOSITORY=mysql");
    }

    if (!databaseUrl.startsWith("mysql://") && !databaseUrl.startsWith("mysqls://")) {
      throw new Error("DATABASE_URL must use MySQL for V0.2, for example mysql://user:password@host:3306/database");
    }

    return {
      type: "mysql",
      databaseUrl
    };
  }

  if (repositoryType === "prisma") {
    throw new Error("Prisma is no longer used for V0.2 data access. Use FULFILLMENT_REPOSITORY=mysql with Drizzle + mysql2.");
  }

  throw new Error(`Unsupported fulfillment repository: ${repositoryType}`);
}

function assertNonProductionRepository(isProduction: boolean, repositoryType: "memory" | "file"): void {
  if (!isProduction) return;
  throw new Error(`FULFILLMENT_REPOSITORY=${repositoryType} is not allowed in production. Use FULFILLMENT_REPOSITORY=mysql.`);
}
