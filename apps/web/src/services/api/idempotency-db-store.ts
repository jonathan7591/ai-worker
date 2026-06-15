import { and, eq, gt } from "drizzle-orm";
import { getSharedDrizzleDb } from "../../db/mysql";
import { idempotencyKeys } from "../../db/schema";
import {
  createInMemoryIdempotencyStore,
  type IdempotencyStore,
  type StoredIdempotencyResult
} from "./idempotency";

export interface IdempotencyDb {
  select(selection: Record<string, unknown>): {
    from(table: unknown): {
      where(condition: unknown): {
        limit(count: number): Promise<Array<Record<string, unknown>>>;
      };
    };
  };
  insert(table: unknown): {
    values(values: Record<string, unknown>): Promise<unknown>;
  };
}

export function createDefaultIdempotencyStore(): IdempotencyStore {
  if (!process.env.DATABASE_URL) return createInMemoryIdempotencyStore();
  return createDatabaseIdempotencyStore(getSharedDrizzleDb<IdempotencyDb>());
}

export function createDatabaseIdempotencyStore(db: IdempotencyDb): IdempotencyStore {
  async function get(scope: string, idempotencyKey: string): Promise<StoredIdempotencyResult | null> {
    const now = new Date();
    const rows = await db.select({
      scope: idempotencyKeys.scope,
      idempotencyKey: idempotencyKeys.idempotencyKey,
      requestHash: idempotencyKeys.requestHash,
      responseBody: idempotencyKeys.responseBody,
      statusCode: idempotencyKeys.statusCode,
      expiresAt: idempotencyKeys.expiresAt
    })
      .from(idempotencyKeys)
      .where(and(
        eq(idempotencyKeys.scope, scope),
        eq(idempotencyKeys.idempotencyKey, idempotencyKey),
        gt(idempotencyKeys.expiresAt, now)
      ))
      .limit(1);

    const row = rows
      .map(mapRow)
      .find((candidate) =>
        candidate.scope === scope &&
        candidate.idempotencyKey === idempotencyKey &&
        candidate.expiresAt.getTime() > now.getTime()
      );
    return row ?? null;
  }

  return {
    get,
    async set(record) {
      const existing = await get(record.scope, record.idempotencyKey);
      if (existing) return;

      try {
        await db.insert(idempotencyKeys).values({
          scope: record.scope,
          idempotencyKey: record.idempotencyKey,
          requestHash: record.requestHash,
          responseBody: record.responseBody,
          statusCode: record.statusCode,
          expiresAt: record.expiresAt
        });
      } catch (error) {
        if (isDuplicateKeyError(error)) return;
        throw error;
      }
    }
  };
}

function mapRow(row: Record<string, unknown>): StoredIdempotencyResult {
  return {
    scope: String(row.scope),
    idempotencyKey: String(row.idempotencyKey),
    requestHash: String(row.requestHash),
    responseBody: row.responseBody,
    statusCode: Number(row.statusCode),
    expiresAt: toDate(row.expiresAt)
  };
}

function toDate(value: unknown): Date {
  if (value instanceof Date) return new Date(value);
  return new Date(String(value));
}

function isDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { code?: unknown; errno?: unknown; cause?: unknown };
  if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062) return true;
  return isDuplicateKeyError(candidate.cause);
}
