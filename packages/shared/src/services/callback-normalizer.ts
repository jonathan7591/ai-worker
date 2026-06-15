import type { AgentIntegrationProvider } from "../contracts/agent-adapter";
import type { AgentCallbackDelivery, AgentCallbackPayload, AgentCallbackStatus } from "../contracts/agent-protocol";

export type AdapterCallbackErrorCategory =
  | "invalid_payload"
  | "missing_required_field"
  | "unsupported_status"
  | "unsupported_provider";

export interface AdapterCallbackError {
  provider: AgentIntegrationProvider | string;
  category: AdapterCallbackErrorCategory;
  retryable: false;
  reason: string;
  raw?: string;
}

export type NormalizeCallbackResult =
  | { ok: true; payload: AgentCallbackPayload }
  | { ok: false; error: AdapterCallbackError };

export function normalizeCallbackResult(
  provider: AgentIntegrationProvider | string,
  rawBody: unknown
): NormalizeCallbackResult {
  if (!isSupportedProvider(provider)) {
    return error(provider, "unsupported_provider", "Unsupported callback provider", rawBody);
  }

  if (!isRecord(rawBody)) {
    return error(provider, "invalid_payload", "Callback payload must be an object", rawBody);
  }

  const platformWorkOrderId = getFirstString(rawBody, ["platformWorkOrderId", "workOrderId"]);
  if (!platformWorkOrderId) {
    return error(provider, "missing_required_field", "Missing platformWorkOrderId", rawBody);
  }

  const status = normalizeStatus(rawBody.status ?? rawBody.state, rawBody);
  if (!status) {
    return error(provider, "unsupported_status", "Unsupported callback status", rawBody);
  }

  const delivery = status === "completed" ? normalizeDelivery(provider, rawBody) : undefined;
  const needsMoreMaterialMessage = status === "needs_more_material" ? getFirstString(rawBody, ["needsMoreMaterialMessage", "message"]) : undefined;
  const failureReason = status === "failed" ? getFirstString(rawBody, ["failureReason", "reason", "error", "message"]) : undefined;
  if (status === "completed" && !hasDeliveryContent(delivery)) {
    return error(provider, "missing_required_field", "Missing completed delivery", rawBody);
  }
  if (status === "failed" && !failureReason) {
    return error(provider, "missing_required_field", "Missing failureReason", rawBody);
  }
  if (status === "needs_more_material" && !needsMoreMaterialMessage) {
    return error(provider, "missing_required_field", "Missing needsMoreMaterialMessage", rawBody);
  }

  const payload: AgentCallbackPayload = {
    platformWorkOrderId,
    status,
    externalRunId: getExternalRunId(provider, rawBody),
    completedAt: getFirstString(rawBody, ["completedAt", "finishedAt", "completed_at", "finished_at"]),
    needsMoreMaterialMessage,
    failureReason,
    logSummary: getFirstString(rawBody, ["logSummary", "log"]),
    delivery,
    signature: getFirstString(rawBody, ["signature"])
  };

  return { ok: true, payload: stripUndefined(payload) };
}

export function normalizeAgentCallback(
  provider: AgentIntegrationProvider | string,
  rawBody: unknown
): AgentCallbackPayload {
  const result = normalizeCallbackResult(provider, rawBody);
  if (!result.ok) {
    throw new Error(result.error.reason);
  }
  return result.payload;
}

function normalizeDelivery(
  provider: AgentIntegrationProvider,
  rawBody: Record<string, unknown>
): AgentCallbackDelivery | undefined {
  const directDelivery = isRecord(rawBody.delivery) ? rawBody.delivery : undefined;
  const result = isRecord(rawBody.result) ? rawBody.result : undefined;
  const data = isRecord(rawBody.data) ? rawBody.data : undefined;
  const output = isRecord(rawBody.output) ? rawBody.output : undefined;
  const outputs = isRecord(rawBody.outputs) ? rawBody.outputs : undefined;
  const source = directDelivery
    ?? result
    ?? (provider === "dify_workflow" ? outputs : undefined)
    ?? data
    ?? output
    ?? rawBody;

  const delivery: AgentCallbackDelivery = {
    summary: getFirstString(source, ["summary"]),
    text: getFirstString(source, ["text"]),
    structuredResult: getStructuredResult(provider, rawBody, source),
    links: getStringArray(source.links),
    attachments: Array.isArray(source.attachments) ? source.attachments as AgentCallbackDelivery["attachments"] : undefined
  };

  return stripUndefined(delivery);
}

function hasDeliveryContent(delivery: AgentCallbackDelivery | undefined): boolean {
  if (!delivery) return false;
  if (delivery.summary || delivery.text) return true;
  if (delivery.structuredResult && Object.keys(delivery.structuredResult).length > 0) return true;
  if (delivery.links && delivery.links.length > 0) return true;
  if (delivery.attachments && delivery.attachments.length > 0) return true;
  return false;
}

function getStructuredResult(
  provider: AgentIntegrationProvider,
  rawBody: Record<string, unknown>,
  source: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (isRecord(source.structuredResult)) return source.structuredResult;
  if (provider === "n8n_webhook" && isRecord(rawBody.result) && !("summary" in rawBody.result) && !("text" in rawBody.result)) return rawBody.result;
  if (provider === "coze_workflow" && isRecord(rawBody.data)) return rawBody.data;
  if (provider === "coze_workflow" && isRecord(rawBody.output)) return rawBody.output;
  if (provider === "dify_workflow" && isRecord(rawBody.outputs)) return rawBody.outputs;
  if (provider === "dify_workflow" && isRecord(rawBody.data)) return rawBody.data;
  return undefined;
}

function normalizeStatus(status: unknown, rawBody: Record<string, unknown>): AgentCallbackStatus | undefined {
  if (!status && (rawBody.error || rawBody.failureReason)) return "failed";
  if (typeof status !== "string") return undefined;
  const normalized = status.toLowerCase();
  if (["accepted", "queued", "pending", "waiting"].includes(normalized)) return "accepted";
  if (["running", "processing", "in_progress", "executing", "started"].includes(normalized)) return "in_progress";
  if (["requires_input", "need_input", "needs_more_material", "blocked", "waiting_user_input"].includes(normalized)) return "needs_more_material";
  if (["success", "succeeded", "completed", "done", "finished"].includes(normalized)) return "completed";
  if (["failed", "error", "timeout", "cancelled", "canceled"].includes(normalized)) return "failed";
  return undefined;
}

function getExternalRunId(provider: AgentIntegrationProvider, rawBody: Record<string, unknown>): string | undefined {
  if (provider === "coze_workflow") {
    return getFirstString(rawBody, ["externalRunId", "workflow_run_id", "execute_id", "runId", "id"]);
  }
  if (provider === "dify_workflow") {
    return getFirstString(rawBody, ["externalRunId", "task_id", "workflow_run_id", "runId", "id"]);
  }
  if (provider === "n8n_webhook") {
    return getFirstString(rawBody, ["externalRunId", "executionId", "runId", "id"]);
  }
  return getFirstString(rawBody, ["externalRunId", "runId", "executionId", "workflow_run_id", "task_id", "id"]);
}

function getFirstString(value: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const item = value[key];
    if (typeof item === "string" && item.length > 0) return item;
  }
  return undefined;
}

function getStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const strings = value.filter((item): item is string => typeof item === "string" && item.length > 0);
  return strings.length > 0 ? strings : undefined;
}

function error(
  provider: AgentIntegrationProvider | string,
  category: AdapterCallbackErrorCategory,
  reason: string,
  rawBody: unknown
): NormalizeCallbackResult {
  const sanitizedRaw = redactSecrets(rawBody);
  return {
    ok: false,
    error: {
      provider,
      category,
      retryable: false,
      reason,
      raw: truncate(JSON.stringify(sanitizedRaw))
    }
  };
}

function stripUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}

function truncate(raw: string): string {
  return raw.length > 2000 ? `${raw.slice(0, 2000)}...` : raw;
}

function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (!isRecord(value)) return value;

  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    const lowerKey = key.toLowerCase();
    const isSecretRef = lowerKey.endsWith("secretref") || lowerKey === "secretref" || lowerKey === "keyid";
    const shouldRedact = !isSecretRef && [
      "token",
      "secret",
      "password",
      "authorization",
      "api_key",
      "apikey",
      "bearer",
      "signature"
    ].some((term) => lowerKey.includes(term));
    return [key, shouldRedact ? "[REDACTED]" : redactSecrets(item)];
  }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSupportedProvider(provider: string): provider is AgentIntegrationProvider {
  return provider === "platform_http"
    || provider === "generic_http"
    || provider === "coze_workflow"
    || provider === "n8n_webhook"
    || provider === "webhook_n8n"
    || provider === "dify_workflow"
    || provider === "dify_app"
    || provider === "bailian_app"
    || provider === "fastgpt_app"
    || provider === "local_agent_gateway"
    || provider === "mcp_tool_agent"
    || provider === "custom_adapter";
}
