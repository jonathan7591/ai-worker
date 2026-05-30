import type { AgentDispatchResponse } from "../contracts/agent-protocol";
import type { AdapterRequest } from "./adapter-service";

export type AdapterDispatchErrorCategory =
  | "auth_failed"
  | "invalid_payload"
  | "timeout"
  | "rate_limited"
  | "provider_error"
  | "network_error"
  | "unsupported_response";

export interface AdapterDispatchError {
  provider: AdapterRequest["provider"];
  category: AdapterDispatchErrorCategory;
  retryable: boolean;
  reason: string;
  statusCode?: number;
  externalRunId?: string;
  raw?: string;
}

export type AdapterDispatchOutcome =
  | { ok: true; response: AgentDispatchResponse; raw?: string }
  | { ok: false; error: AdapterDispatchError };

export interface ExecuteAdapterRequestOptions {
  workOrderId: string;
  timeoutSeconds: number;
  retryLimit: number;
  secretResolver: (secretRef: string) => Promise<string>;
  fetch?: typeof fetch;
  now?: () => Date;
}

export interface PlatformSignatureInput {
  body: string;
  keyId?: string;
  timestamp: string;
  workOrderId: string;
  secretResolver: (secretRef: string) => Promise<string>;
}

export interface VerifyPlatformSignatureInput {
  body: string;
  headers: Record<string, string>;
  secretResolver: (secretRef: string) => Promise<string>;
  now?: Date;
  maxSkewSeconds?: number;
}

const retryableStatusCodes = new Set([429, 502, 503, 504]);

export async function executeAdapterRequest(
  request: AdapterRequest,
  options: ExecuteAdapterRequestOptions
): Promise<AdapterDispatchOutcome> {
  const fetchImpl = options.fetch ?? fetch;
  const body = JSON.stringify(request.body);
  const headers = await buildRequestHeaders(request, body, options);
  let lastError: AdapterDispatchError | undefined;

  for (let attempt = 0; attempt <= options.retryLimit; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutSeconds * 1000);

    try {
      const response = await fetchImpl(request.url, {
        method: request.method,
        headers,
        body,
        signal: controller.signal
      });
      const raw = truncate(await response.text());
      if (!response.ok) {
        lastError = {
          provider: request.provider,
          category: getErrorCategory(response.status),
          retryable: retryableStatusCodes.has(response.status),
          statusCode: response.status,
          reason: raw || response.statusText,
          externalRunId: normalizeDispatchResponse(safeJson(raw)).externalRunId,
          raw
        };
      } else {
        return {
          ok: true,
          response: normalizeDispatchResponse(safeJson(raw)),
          raw
        };
      }
    } catch (error) {
      lastError = {
        provider: request.provider,
        category: isAbortError(error) ? "timeout" : "network_error",
        retryable: true,
        reason: error instanceof Error ? error.message : String(error)
      };
    } finally {
      clearTimeout(timeout);
    }

    if (!lastError.retryable) break;
  }

  return {
    ok: false,
    error: lastError ?? {
      provider: request.provider,
      category: "provider_error",
      retryable: true,
      reason: "Adapter dispatch failed"
    }
  };
}

export function normalizeDispatchResponse(raw: unknown): AgentDispatchResponse {
  const value = isRecord(raw) ? raw : {};
  const response: AgentDispatchResponse = {
    status: assertDispatchStatus(value.status)
  };
  const externalRunId = getFirstString(value, ["externalRunId", "runId", "executionId", "workflow_run_id", "task_id", "id"]);
  const estimatedStartAt = getFirstString(value, ["estimatedStartAt", "estimated_start_at"]);
  const estimatedCompleteAt = getFirstString(value, ["estimatedCompleteAt", "estimated_complete_at"]);
  const reason = getFirstString(value, ["reason", "message", "error"]);

  if (externalRunId) response.externalRunId = externalRunId;
  if (estimatedStartAt) response.estimatedStartAt = estimatedStartAt;
  if (estimatedCompleteAt) response.estimatedCompleteAt = estimatedCompleteAt;
  if (reason) response.reason = reason;
  return response;
}

export async function buildPlatformSignatureHeaders(input: PlatformSignatureInput): Promise<Record<string, string>> {
  const keyId = input.keyId ?? "default";
  const secret = await input.secretResolver(`platform-signature:${keyId}`);
  const signature = await signBody({
    body: input.body,
    secret,
    timestamp: input.timestamp
  });

  return {
    "x-awm-timestamp": input.timestamp,
    "x-awm-key-id": keyId,
    "x-awm-signature": signature,
    "x-awm-work-order-id": input.workOrderId
  };
}

export async function verifyPlatformSignature(input: VerifyPlatformSignatureInput): Promise<boolean> {
  const timestamp = getHeader(input.headers, "x-awm-timestamp");
  const keyId = getHeader(input.headers, "x-awm-key-id") ?? "default";
  const signature = getHeader(input.headers, "x-awm-signature");
  if (!timestamp || !signature) return false;

  const receivedAt = new Date(timestamp);
  if (Number.isNaN(receivedAt.getTime())) return false;

  const now = input.now ?? new Date();
  const maxSkewSeconds = input.maxSkewSeconds ?? 300;
  if (Math.abs(now.getTime() - receivedAt.getTime()) > maxSkewSeconds * 1000) return false;

  const secret = await input.secretResolver(`platform-signature:${keyId}`);
  const expected = await signBody({ body: input.body, secret, timestamp });
  return safeEqual(signature, expected);
}

async function buildRequestHeaders(
  request: AdapterRequest,
  body: string,
  options: ExecuteAdapterRequestOptions
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "idempotency-key": options.workOrderId
  };

  if (request.auth.type === "bearer_token") {
    headers.authorization = `Bearer ${await options.secretResolver(request.auth.secretRef)}`;
  }

  if (request.auth.type === "api_key") {
    headers[request.auth.headerName.toLowerCase()] = await options.secretResolver(request.auth.secretRef);
  }

  if (request.auth.type === "basic") {
    headers.authorization = `Basic ${await options.secretResolver(request.auth.secretRef)}`;
  }

  if (request.auth.type === "platform_signature") {
    Object.assign(headers, await buildPlatformSignatureHeaders({
      body,
      keyId: request.auth.keyId,
      timestamp: (options.now?.() ?? new Date()).toISOString(),
      workOrderId: options.workOrderId,
      secretResolver: options.secretResolver
    }));
  }

  return headers;
}

async function signBody(input: { body: string; secret: string; timestamp: string }): Promise<string> {
  const encoder = new TextEncoder();
  const cryptoImpl = await getCrypto();
  const key = await cryptoImpl.subtle.importKey(
    "raw",
    encoder.encode(input.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await cryptoImpl.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${input.timestamp}.${input.body}`)
  );
  return [...new Uint8Array(signature)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function safeEqual(actual: string, expected: string): boolean {
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let index = 0; index < actual.length; index += 1) {
    diff |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return diff === 0;
}

async function getCrypto(): Promise<Crypto> {
  if (globalThis.crypto?.subtle) return globalThis.crypto;
  const importRuntimeModule = new Function("specifier", "return import(specifier)") as (specifier: string) => Promise<{ webcrypto: Crypto }>;
  const nodeCrypto = await importRuntimeModule("node:crypto");
  return nodeCrypto.webcrypto as Crypto;
}

function getHeader(headers: Record<string, string>, name: string): string | undefined {
  return headers[name] ?? headers[name.toLowerCase()] ?? headers[name.toUpperCase()];
}

function assertDispatchStatus(status: unknown): AgentDispatchResponse["status"] {
  if (status === "rejected" || status === "busy" || status === "invalid_payload") return status;
  return "accepted";
}

function getFirstString(value: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const item = value[key];
    if (typeof item === "string" && item.length > 0) return item;
  }
  return undefined;
}

function getErrorCategory(statusCode: number): AdapterDispatchErrorCategory {
  if (statusCode === 401 || statusCode === 403) return "auth_failed";
  if (statusCode === 400 || statusCode === 404 || statusCode === 422) return "invalid_payload";
  if (statusCode === 429) return "rate_limited";
  return "provider_error";
}

function safeJson(raw: string): unknown {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function truncate(raw: string): string {
  return raw.length > 2000 ? `${raw.slice(0, 2000)}...` : raw;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}
