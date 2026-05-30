const defaultSessionSecret = "dev-only-ai-worker-market-session-secret";
const defaultPlatformSignatureSecret = "dev-platform-signature-secret";

export type ProductionReadinessEnv = Partial<Record<
  | "NODE_ENV"
  | "VERCEL_ENV"
  | "APP_ENV"
  | "DATABASE_URL"
  | "FULFILLMENT_REPOSITORY"
  | "AUTH_SESSION_SECRET"
  | "DEMO_AUTH_MODE"
  | "INTERNAL_JOB_TOKEN"
  | "PLATFORM_SIGNATURE_SECRET",
  string
>> & Record<string, string | undefined>;

export function isProtectedRuntimeEnvironment(env: ProductionReadinessEnv = process.env): boolean {
  return env.NODE_ENV === "production" || env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview" || env.APP_ENV === "beta";
}

export function assertProductionReadiness(env: ProductionReadinessEnv = process.env): void {
  if (!isProtectedRuntimeEnvironment(env)) return;

  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required for protected beta/production runtime.");
  }

  if (env.FULFILLMENT_REPOSITORY === "memory" || env.FULFILLMENT_REPOSITORY === "file") {
    throw new Error(`FULFILLMENT_REPOSITORY=${env.FULFILLMENT_REPOSITORY} is not allowed in protected beta/production runtime.`);
  }

  if (!env.AUTH_SESSION_SECRET || env.AUTH_SESSION_SECRET === defaultSessionSecret) {
    throw new Error("AUTH_SESSION_SECRET must be configured with a non-default value for protected beta/production runtime.");
  }

  if (env.DEMO_AUTH_MODE === "header") {
    throw new Error("DEMO_AUTH_MODE=header is not allowed in protected beta/production runtime.");
  }

  if (!env.INTERNAL_JOB_TOKEN) {
    throw new Error("INTERNAL_JOB_TOKEN is required for protected beta/production runtime.");
  }

  if (!env.PLATFORM_SIGNATURE_SECRET || env.PLATFORM_SIGNATURE_SECRET === defaultPlatformSignatureSecret) {
    throw new Error("PLATFORM_SIGNATURE_SECRET must be configured with a non-default value for protected beta/production runtime.");
  }
}

export function getRequiredInternalJobToken(env: ProductionReadinessEnv = process.env): string | null {
  const token = env.INTERNAL_JOB_TOKEN?.trim();
  if (token) return token;
  if (isProtectedRuntimeEnvironment(env)) {
    throw new Error("INTERNAL_JOB_TOKEN is required for protected beta/production runtime.");
  }
  return null;
}

export function resolvePlatformSignatureSecret(secretRef: string, env: ProductionReadinessEnv = process.env): string {
  const normalized = secretRef.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase();
  const secret = env[`SECRET_${normalized}` as keyof ProductionReadinessEnv] ?? env.PLATFORM_SIGNATURE_SECRET;
  if (secret && secret !== defaultPlatformSignatureSecret) return secret;
  if (isProtectedRuntimeEnvironment(env)) {
    throw new Error("PLATFORM_SIGNATURE_SECRET must be configured with a non-default value for protected beta/production runtime.");
  }
  return defaultPlatformSignatureSecret;
}
