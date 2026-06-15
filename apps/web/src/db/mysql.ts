import { drizzle } from "drizzle-orm/mysql2";
import mysql, { type Pool, type PoolOptions } from "mysql2/promise";

type MysqlEnv = Record<string, string | undefined>;

interface SharedMysqlState {
  databaseUrl?: string;
  pool?: Pool;
  drizzleDb?: unknown;
}

interface RetryOptions {
  retries?: number;
  delayMs?: number;
  operationTimeoutMs?: number;
}

const retryableMysqlCodes = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "PROTOCOL_CONNECTION_LOST",
  "PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR",
  "PROTOCOL_ENQUEUE_AFTER_QUIT",
  "PROTOCOL_SEQUENCE_TIMEOUT",
  "ER_CON_COUNT_ERROR",
  "ER_SERVER_SHUTDOWN"
]);

export function createMysqlPoolOptions(databaseUrl: string, env: MysqlEnv = process.env): PoolOptions {
  const connectionLimit = readPositiveInteger(env.MYSQL_CONNECTION_LIMIT, 8, 1, 50);
  const maxIdle = readPositiveInteger(env.MYSQL_MAX_IDLE, connectionLimit, 1, connectionLimit);
  return {
    uri: databaseUrl,
    waitForConnections: true,
    connectionLimit,
    maxIdle,
    idleTimeout: readPositiveInteger(env.MYSQL_IDLE_TIMEOUT_MS, 60_000, 1_000, 600_000),
    queueLimit: readNonNegativeInteger(env.MYSQL_QUEUE_LIMIT, 0, 0, 10_000),
    connectTimeout: readPositiveInteger(env.MYSQL_CONNECT_TIMEOUT_MS, 5_000, 1_000, 30_000),
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
  };
}

export function getSharedMysqlPool(databaseUrl = process.env.DATABASE_URL): Pool {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required for MySQL database access.");
  }

  const state = getSharedMysqlState();
  if (state.pool && state.databaseUrl !== databaseUrl) {
    void state.pool.end().catch((error) => {
      console.error("[db] failed to close stale MySQL pool", getMysqlErrorSummary(error));
    });
    state.pool = undefined;
    state.drizzleDb = undefined;
  }

  if (!state.pool) {
    state.databaseUrl = databaseUrl;
    state.pool = patchPoolForReadRetries(mysql.createPool(createMysqlPoolOptions(databaseUrl)));
  }

  return state.pool;
}

export function getSharedDrizzleDb<T = unknown>(databaseUrl = process.env.DATABASE_URL): T {
  const state = getSharedMysqlState();
  if (!state.drizzleDb || state.databaseUrl !== databaseUrl) {
    state.drizzleDb = drizzle(getSharedMysqlPool(databaseUrl), { mode: "default" });
  }
  return state.drizzleDb as T;
}

export async function retryMysqlReadOperation<T>(
  sql: string,
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  if (!isReadOnlySql(sql)) {
    return operation();
  }

  const retries = options.retries ?? readPositiveInteger(process.env.MYSQL_READ_RETRIES, 1, 0, 3);
  const delayMs = options.delayMs ?? readPositiveInteger(process.env.MYSQL_RETRY_DELAY_MS, 80, 0, 2_000);
  const operationTimeoutMs = options.operationTimeoutMs
    ?? readPositiveInteger(process.env.MYSQL_READ_TIMEOUT_MS, 6_000, 250, 30_000);

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await withMysqlReadTimeout(operation(), operationTimeoutMs);
    } catch (error) {
      if (attempt >= retries || !isRetryableMysqlError(error)) {
        throw error;
      }
      console.warn("[db] retrying MySQL read after transient failure", {
        attempt: attempt + 1,
        sqlKind: getSqlKind(sql),
        ...getMysqlErrorSummary(error)
      });
      if (delayMs > 0) await delay(delayMs * (attempt + 1));
    }
  }
}

async function withMysqlReadTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => {
          const error = new Error("MySQL read operation timed out.") as Error & { code: string };
          error.code = "MYSQL_READ_TIMEOUT";
          reject(error);
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export function isReadOnlySql(sql: string): boolean {
  const normalized = sql.trim().replace(/^\/\*[\s\S]*?\*\//, "").trim().toLowerCase();
  return normalized.startsWith("select ") ||
    normalized.startsWith("select\n") ||
    normalized === "select" ||
    normalized.startsWith("show ") ||
    normalized.startsWith("describe ") ||
    normalized.startsWith("desc ") ||
    normalized.startsWith("explain ");
}

export function isRetryableMysqlError(error: unknown): boolean {
  const record = asRecord(error);
  const cause = asRecord(record.cause);
  return hasRetryableCode(record) || hasRetryableCode(cause);
}

function patchPoolForReadRetries(pool: Pool): Pool {
  const patched = pool as Pool & { __aiWorkerMarketReadRetryPatched?: boolean };
  if (patched.__aiWorkerMarketReadRetryPatched) return pool;

  const originalQuery = pool.query.bind(pool) as (...args: unknown[]) => Promise<unknown>;
  const originalExecute = pool.execute.bind(pool) as (...args: unknown[]) => Promise<unknown>;
  const mutablePool = pool as Pool & {
    query: Pool["query"];
    execute: Pool["execute"];
  };

  mutablePool.query = ((...args: unknown[]) =>
    retryMysqlReadOperation(getSqlFromMysqlArgs(args), () => originalQuery(...args))) as Pool["query"];
  mutablePool.execute = ((...args: unknown[]) =>
    retryMysqlReadOperation(getSqlFromMysqlArgs(args), () => originalExecute(...args))) as Pool["execute"];

  Object.defineProperty(patched, "__aiWorkerMarketReadRetryPatched", {
    value: true,
    configurable: false,
    enumerable: false
  });
  return pool;
}

function getSqlFromMysqlArgs(args: unknown[]): string {
  const first = args[0];
  if (typeof first === "string") return first;
  const options = asRecord(first);
  return typeof options.sql === "string" ? options.sql : "";
}

function getSharedMysqlState(): SharedMysqlState {
  const globalState = globalThis as typeof globalThis & { __aiWorkerMarketMysql?: SharedMysqlState };
  globalState.__aiWorkerMarketMysql ??= {};
  return globalState.__aiWorkerMarketMysql;
}

function hasRetryableCode(record: Record<string, unknown>): boolean {
  if (typeof record.code === "string" && retryableMysqlCodes.has(record.code)) return true;
  if (typeof record.errno === "number" && [1040, 1053, 2002, 2003, 2006, 2013].includes(record.errno)) return true;
  return false;
}

function getMysqlErrorSummary(error: unknown): Record<string, string> {
  const record = asRecord(error);
  const cause = asRecord(record.cause);
  return {
    name: typeof record.name === "string" ? record.name : "Error",
    message: typeof record.message === "string" ? record.message : "Unknown MySQL error",
    ...(typeof record.code === "string" ? { code: record.code } : {}),
    ...(typeof record.errno === "number" ? { errno: String(record.errno) } : {}),
    ...(typeof cause.code === "string" ? { causeCode: cause.code } : {}),
    ...(typeof cause.errno === "number" ? { causeErrno: String(cause.errno) } : {})
  };
}

function getSqlKind(sql: string): string {
  return sql.trim().split(/\s+/, 1)[0]?.toLowerCase() || "unknown";
}

function readPositiveInteger(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

function readNonNegativeInteger(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(Math.max(parsed, min), max);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
