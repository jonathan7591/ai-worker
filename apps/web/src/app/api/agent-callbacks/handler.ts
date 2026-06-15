import { NextResponse } from "next/server";
import { normalizeCallbackResult, verifyPlatformSignature, type AgentIntegrationProvider } from "@ai-worker-market/shared";
import { getDefaultOrchestrator, type DispatchOrchestrator } from "../../../services/fulfillment/dispatch-orchestrator";
import { isProtectedRuntimeEnvironment, resolvePlatformSignatureSecret } from "../../../services/readiness/production-gates";

export interface AgentCallbackRouteOptions {
  orchestrator?: DispatchOrchestrator;
  secretResolver?: (secretRef: string) => Promise<string>;
  now?: Date;
}

export async function handleAgentCallbackRequest(request: Request, options: AgentCallbackRouteOptions = {}) {
  const rawBody = await request.text();
  const headers = Object.fromEntries(request.headers.entries());
  if (hasPlatformSignatureHeaders(headers)) {
    const signatureOk = await verifyCallbackSignature({
      body: rawBody,
      headers,
      secretResolver: options.secretResolver ?? resolveSecret,
      now: options.now
    });
    if (!signatureOk) {
      return NextResponse.json({ ok: false, reason: "Invalid callback signature" }, { status: 401 });
    }
  } else if (isProtectedRuntimeEnvironment()) {
    return NextResponse.json({ ok: false, reason: "Callback signature required" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, reason: "Invalid callback payload" }, { status: 400 });
  }

  if (!isCallbackRequestBody(body)) {
    return NextResponse.json({ ok: false, reason: "Missing callback fields" }, { status: 400 });
  }

  const headerWorkOrderId = request.headers.get("x-awm-work-order-id");
  const payloadWorkOrderId = body.payload.platformWorkOrderId ?? body.payload.workOrderId;
  if (headerWorkOrderId && headerWorkOrderId !== payloadWorkOrderId) {
    return NextResponse.json({ ok: false, reason: "Callback work order mismatch" }, { status: 400 });
  }

  const normalized = normalizeCallbackResult(getCallbackProvider(request), body.payload);
  if (!normalized.ok) {
    return NextResponse.json({
      ok: false,
      reason: normalized.error.reason,
      category: normalized.error.category
    }, { status: 400 });
  }

  const result = await (options.orchestrator ?? getDefaultOrchestrator()).handleAgentCallback({
    orderId: body.orderId,
    callbackId: body.callbackId,
    taskToken: body.taskToken,
    payload: normalized.payload
  });

  if (!result.ok) {
    return NextResponse.json(result, {
      status: result.category === "idempotency_conflict" ? 409 : 400
    });
  }

  return NextResponse.json(result);
}

function isCallbackRequestBody(body: unknown): body is {
  orderId: string;
  callbackId: string;
  taskToken: string;
  payload: {
    platformWorkOrderId?: string;
    workOrderId?: string;
    status?: string;
    state?: string;
  };
} {
  if (typeof body !== "object" || body === null) return false;
  const candidate = body as Record<string, unknown>;
  if (!isNonEmptyString(candidate.orderId)) return false;
  if (!isNonEmptyString(candidate.callbackId)) return false;
  if (!isNonEmptyString(candidate.taskToken)) return false;
  if (typeof candidate.payload !== "object" || candidate.payload === null) return false;
  const payload = candidate.payload as Record<string, unknown>;
  if (!isNonEmptyString(payload.platformWorkOrderId) && !isNonEmptyString(payload.workOrderId)) return false;
  return true;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function getCallbackProvider(request: Request): AgentIntegrationProvider {
  const provider = request.headers.get("x-awm-provider");
  if (!provider || provider === "platform_http" || provider === "generic_http") return "platform_http";
  if (provider === "webhook_n8n") return "n8n_webhook";
  if (provider === "dify_app") return "dify_workflow";
  if (provider === "coze_workflow" || provider === "n8n_webhook" || provider === "dify_workflow" || provider === "custom_adapter") {
    return provider;
  }
  return "unsupported_provider" as AgentIntegrationProvider;
}

async function resolveSecret(secretRef: string): Promise<string> {
  return resolvePlatformSignatureSecret(secretRef);
}

async function verifyCallbackSignature(input: Parameters<typeof verifyPlatformSignature>[0]): Promise<boolean> {
  try {
    return await verifyPlatformSignature(input);
  } catch {
    return false;
  }
}

function hasPlatformSignatureHeaders(headers: Record<string, string>): boolean {
  return Boolean(headers["x-awm-signature"] || headers["x-awm-timestamp"]);
}
