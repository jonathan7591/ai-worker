import { createHash } from "node:crypto";
import { NextResponse } from "next/server";

export interface StoredIdempotencyResult {
  scope: string;
  idempotencyKey: string;
  requestHash: string;
  responseBody: unknown;
  statusCode: number;
  expiresAt: Date;
}

export interface IdempotencyStore {
  get(scope: string, idempotencyKey: string): Promise<StoredIdempotencyResult | null>;
  set(record: StoredIdempotencyResult): Promise<void>;
}

export interface RunIdempotentRequestInput {
  store: IdempotencyStore;
  scope: string;
  idempotencyKey: string;
  requestHash: string;
  requestId?: string;
  expiresAt?: Date;
  execute(): Promise<Response>;
}

const maxIdempotencyKeyLength = 128;
const defaultTtlMs = 1000 * 60 * 60 * 24;
const pendingIdempotentRequests = new Map<string, {
  requestHash: string;
  response: Promise<Response>;
}>();

export function getIdempotencyKey(request: Request): string | undefined {
  const value = request.headers.get("idempotency-key")?.trim();
  if (!value || value.length > maxIdempotencyKeyLength) return undefined;
  return value;
}

export function hashRequestBody(body: unknown): string {
  return createHash("sha256").update(stableStringify(body)).digest("hex");
}

export function createIdempotencyConflictResponse(requestId?: string): Response {
  return NextResponse.json({
    ok: false,
    error: {
      code: "IDEMPOTENCY_CONFLICT",
      message: "本次请求与之前提交内容不一致，请重新发起操作。",
      ...(requestId ? { requestId } : {})
    }
  }, { status: 409 });
}

export function createInMemoryIdempotencyStore(): IdempotencyStore {
  const records = new Map<string, StoredIdempotencyResult>();
  return {
    async get(scope, idempotencyKey) {
      const record = records.get(getStoreKey(scope, idempotencyKey));
      if (!record) return null;
      if (record.expiresAt.getTime() <= Date.now()) {
        records.delete(getStoreKey(scope, idempotencyKey));
        return null;
      }
      return cloneRecord(record);
    },
    async set(record) {
      records.set(getStoreKey(record.scope, record.idempotencyKey), cloneRecord(record));
    }
  };
}

export async function runIdempotentRequest(input: RunIdempotentRequestInput): Promise<Response> {
  const pendingKey = getStoreKey(input.scope, input.idempotencyKey);
  const pending = pendingIdempotentRequests.get(pendingKey);
  if (pending) {
    if (pending.requestHash !== input.requestHash) {
      return createIdempotencyConflictResponse(input.requestId);
    }
    return cloneResponse(await pending.response);
  }

  const run = runIdempotentRequestOnce(input);
  pendingIdempotentRequests.set(pendingKey, {
    requestHash: input.requestHash,
    response: run
  });
  try {
    return cloneResponse(await run);
  } finally {
    pendingIdempotentRequests.delete(pendingKey);
  }
}

async function runIdempotentRequestOnce(input: RunIdempotentRequestInput): Promise<Response> {
  const existing = await input.store.get(input.scope, input.idempotencyKey);
  if (existing) {
    if (existing.requestHash !== input.requestHash) {
      return createIdempotencyConflictResponse(input.requestId);
    }
    return NextResponse.json(existing.responseBody, { status: existing.statusCode });
  }

  const response = await input.execute();
  if (response.status < 500) {
    await input.store.set({
      scope: input.scope,
      idempotencyKey: input.idempotencyKey,
      requestHash: input.requestHash,
      responseBody: await readResponseBody(response),
      statusCode: response.status,
      expiresAt: input.expiresAt ?? new Date(Date.now() + defaultTtlMs)
    });
    const stored = await input.store.get(input.scope, input.idempotencyKey);
    if (stored) return NextResponse.json(stored.responseBody, { status: stored.statusCode });
  }

  return response;
}

function getStoreKey(scope: string, idempotencyKey: string): string {
  return `${scope}:${idempotencyKey}`;
}

function cloneRecord(record: StoredIdempotencyResult): StoredIdempotencyResult {
  return {
    ...record,
    responseBody: cloneJsonValue(record.responseBody),
    expiresAt: new Date(record.expiresAt)
  };
}

function cloneResponse(response: Response): Response {
  return response.clone();
}

async function readResponseBody(response: Response): Promise<unknown> {
  const cloned = response.clone();
  const text = await cloned.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function stableStringify(value: unknown): string {
  return JSON.stringify(normalizeForHash(value));
}

function normalizeForHash(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(normalizeForHash);
  const record = value as Record<string, unknown>;
  return Object.keys(record)
    .sort()
    .reduce<Record<string, unknown>>((result, key) => {
      result[key] = normalizeForHash(record[key]);
      return result;
    }, {});
}

function cloneJsonValue(value: unknown): unknown {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value)) as unknown;
}
