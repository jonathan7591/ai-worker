import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

export interface NormalizedApiError {
  code: string;
  status: number;
  message: string;
}

export interface ApiErrorResponseContext {
  requestId: string;
  code?: string;
  status?: number;
}

const transientDatabaseCodes = new Set([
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
  "ER_SERVER_SHUTDOWN",
  "MYSQL_READ_TIMEOUT",
  "AUTH_DIRECTORY_UNAVAILABLE"
]);

export function getRequestId(request: Request): string {
  const headerValue = request.headers.get("x-request-id")?.trim();
  if (headerValue) return sanitizeRequestId(headerValue);
  return `req_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`;
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  const record = asRecord(error);
  const explicitStatus = getStatus(record);
  if (isTransientDatabaseError(error)) {
    return {
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      message: "服务暂时不可用，请稍后重试。"
    };
  }

  if (explicitStatus) {
    return {
      code: getCodeForStatus(explicitStatus),
      status: explicitStatus,
      message: getMessageForStatus(explicitStatus)
    };
  }

  return {
    code: "INTERNAL_ERROR",
    status: 500,
    message: "服务暂时不可用，请稍后重试。"
  };
}

export function createApiErrorResponse(error: unknown, context: ApiErrorResponseContext): Response {
  const normalized = normalizeApiError(error);
  const status = context.status ?? normalized.status;
  const code = context.code ?? normalized.code;
  console.error("[api] request failed", {
    requestId: context.requestId,
    code,
    status,
    ...getErrorSummary(error)
  });

  return NextResponse.json({
    ok: false,
    error: {
      code,
      message: normalized.message,
      requestId: context.requestId
    }
  }, { status });
}

export function withApiErrorBoundary(
  handler: (request: Request) => Promise<Response> | Response
): (request: Request) => Promise<Response>;
export function withApiErrorBoundary<TContext>(
  handler: (request: Request, context: TContext) => Promise<Response> | Response
): (request: Request, context: TContext) => Promise<Response>;
export function withApiErrorBoundary<TContext>(
  handler: (request: Request, context?: TContext) => Promise<Response> | Response
) {
  return async (request: Request, context?: TContext): Promise<Response> => {
    const requestId = getRequestId(request);
    try {
      return await handler(request, context);
    } catch (error) {
      return createApiErrorResponse(error, { requestId });
    }
  };
}

function isTransientDatabaseError(error: unknown): boolean {
  const record = asRecord(error);
  const cause = asRecord(record.cause);
  return hasTransientDatabaseCode(record) || hasTransientDatabaseCode(cause);
}

function hasTransientDatabaseCode(record: Record<string, unknown>): boolean {
  if (typeof record.code === "string" && transientDatabaseCodes.has(record.code)) return true;
  if (typeof record.errno === "number" && [1040, 1053, 2002, 2003, 2006, 2013].includes(record.errno)) return true;
  return false;
}

function getStatus(record: Record<string, unknown>): number | undefined {
  const value = record.status ?? record.statusCode;
  const status = Number(value);
  return Number.isInteger(status) && status >= 400 && status <= 599 ? status : undefined;
}

function getCodeForStatus(status: number): string {
  if (status === 400) return "BAD_REQUEST";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 422) return "VALIDATION_ERROR";
  if (status === 429) return "RATE_LIMITED";
  if (status === 503) return "SERVICE_UNAVAILABLE";
  return status >= 500 ? "INTERNAL_ERROR" : "BAD_REQUEST";
}

function getMessageForStatus(status: number): string {
  if (status === 400) return "请求内容不正确，请检查后重试。";
  if (status === 401) return "请先登录后继续。";
  if (status === 403) return "当前账号没有权限执行此操作。";
  if (status === 404) return "请求的资源不存在。";
  if (status === 409) return "本次请求与当前状态冲突，请刷新后重试。";
  if (status === 422) return "请求内容未通过校验，请检查后重试。";
  if (status === 429) return "操作过于频繁，请稍后重试。";
  return "服务暂时不可用，请稍后重试。";
}

function getErrorSummary(error: unknown): Record<string, string> {
  const record = asRecord(error);
  const cause = asRecord(record.cause);
  return {
    name: typeof record.name === "string" ? record.name : "Error",
    message: sanitizeLogValue(typeof record.message === "string" ? record.message : "Unknown API error"),
    ...(typeof record.code === "string" ? { code: sanitizeLogValue(record.code) } : {}),
    ...(typeof record.errno === "number" ? { errno: String(record.errno) } : {}),
    ...(typeof cause.code === "string" ? { causeCode: sanitizeLogValue(cause.code) } : {}),
    ...(typeof cause.errno === "number" ? { causeErrno: String(cause.errno) } : {})
  };
}

function sanitizeRequestId(value: string): string {
  return value.replace(/[^A-Za-z0-9_.:-]/g, "").slice(0, 96) || `req_${randomUUID().slice(0, 8)}`;
}

function sanitizeLogValue(value: string): string {
  return value
    .replace(/mysql:\/\/[^\s'"]+/gi, "[redacted-mysql-url]")
    .replace(/Failed query:[\s\S]*/gi, "Failed query: [redacted]")
    .replace(/password\s*=\s*['"][^'"]+['"]/gi, "password=[redacted]")
    .slice(0, 500);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
