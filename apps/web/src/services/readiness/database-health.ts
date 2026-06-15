import { getSharedMysqlPool } from "../../db/mysql";

export type DatabaseHealthStatus = "ok" | "degraded" | "down";

export interface DatabaseHealthResult {
  status: DatabaseHealthStatus;
  latencyMs: number;
  checkedAt: string;
  errorCode?: string;
  message?: string;
}

interface DatabaseHealthInput {
  ok: boolean;
  latencyMs?: number;
  errorCode?: string;
  message?: string;
}

interface QueryableDatabasePool {
  query(sql: string): Promise<unknown>;
}

const degradedLatencyMs = 1000;
const defaultHealthTimeoutMs = 2500;

export function classifyDatabaseHealth(input: DatabaseHealthInput): DatabaseHealthResult {
  const latencyMs = Math.max(0, Math.round(input.latencyMs ?? 0));
  const checkedAt = new Date().toISOString();

  if (!input.ok) {
    return {
      status: "down",
      latencyMs,
      checkedAt,
      ...(input.errorCode ? { errorCode: sanitizeDiagnosticValue(input.errorCode) } : {}),
      message: "Database health check failed."
    };
  }

  return {
    status: latencyMs >= degradedLatencyMs ? "degraded" : "ok",
    latencyMs,
    checkedAt
  };
}

export async function checkDatabaseHealth(pool: QueryableDatabasePool = getSharedMysqlPool()): Promise<DatabaseHealthResult> {
  const startedAt = nowMs();
  const timeoutMs = readHealthTimeoutMs();

  try {
    await withTimeout(pool.query("select 1 as ok"), timeoutMs);
    return classifyDatabaseHealth({
      ok: true,
      latencyMs: nowMs() - startedAt
    });
  } catch (error) {
    return classifyDatabaseHealth({
      ok: false,
      latencyMs: nowMs() - startedAt,
      errorCode: getErrorCode(error)
    });
  }
}

async function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => {
          const error = new Error("Database health check timed out.") as Error & { code: string };
          error.code = "HEALTH_CHECK_TIMEOUT";
          reject(error);
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

function readHealthTimeoutMs(): number {
  const parsed = Number(process.env.DATABASE_HEALTH_TIMEOUT_MS);
  if (!Number.isInteger(parsed)) return defaultHealthTimeoutMs;
  return Math.min(Math.max(parsed, 250), 10_000);
}

function nowMs(): number {
  return Number(process.hrtime.bigint() / 1_000_000n);
}

function getErrorCode(error: unknown): string | undefined {
  const record = asRecord(error);
  if (typeof record.code === "string") return sanitizeDiagnosticValue(record.code);

  const cause = asRecord(record.cause);
  if (typeof cause.code === "string") return sanitizeDiagnosticValue(cause.code);

  return undefined;
}

function sanitizeDiagnosticValue(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
