import type {
  AgentAdapterAuth,
  AgentIntegrationProvider,
  PlatformAdapterLaunchStatus
} from "../contracts/agent-adapter";
import { getPlatformAdapterLaunchStatus } from "../contracts/agent-adapter";

export type AdapterTestStatus = "untested" | "pending" | "passed" | "failed";

export interface PlatformAdapterConfigContract {
  provider: AgentIntegrationProvider;
  protocolVersion: string;
  callbackMode: "platform_callback" | "sync_response" | "manual";
  timeoutSeconds: number;
  retryLimit: number;
  launchStatus: PlatformAdapterLaunchStatus;
  auth?: AgentAdapterAuth;
  integrationMode?: "http" | "n8n" | "bridge" | "gateway";
  bridgePlatform?: string;
  dispatchUrl?: string;
  productionWebhookUrl?: string;
  testWebhookUrl?: string;
  inputMapping?: unknown;
  outputMapping?: unknown;
  basePriceCents?: number;
  testStatus: AdapterTestStatus;
  testRunId?: string;
  lastTestAt?: string;
  lastTestError?: string;
  lastTestSummary?: string;
  [key: string]: unknown;
}

export type AdapterConfigContractResult =
  | { ok: true; value: PlatformAdapterConfigContract }
  | { ok: false; reason: string };

const providerAliases: Record<string, AgentIntegrationProvider> = {
  platform_http: "generic_http",
  n8n_webhook: "webhook_n8n",
  coze_workflow: "coze_workflow",
  dify_workflow: "dify_app",
  custom_adapter: "generic_http"
};

const automaticallyTestableProviders = new Set<AgentIntegrationProvider>([
  "platform_http",
  "generic_http",
  "n8n_webhook",
  "webhook_n8n",
  "coze_workflow",
  "dify_workflow",
  "dify_app",
  "bailian_app",
  "fastgpt_app",
  "local_agent_gateway",
  "mcp_tool_agent"
]);
const supportedProviders = new Set<AgentIntegrationProvider>([
  "platform_http",
  "generic_http",
  "coze_workflow",
  "coze_bot",
  "n8n_webhook",
  "webhook_n8n",
  "dify_workflow",
  "dify_app",
  "bailian_app",
  "fastgpt_app",
  "local_agent_gateway",
  "mcp_tool_agent",
  "manual_handoff",
  "custom_adapter"
]);

const forbiddenPlainSecretKeys = [
  "token",
  "apiKey",
  "api_key",
  "secret",
  "password",
  "authorization",
  "bearer"
];

export function normalizeAdapterProvider(value: unknown): AgentIntegrationProvider {
  const raw = typeof value === "string" ? value.trim() : "";
  const aliased = providerAliases[raw] ?? raw;
  return supportedProviders.has(aliased as AgentIntegrationProvider)
    ? aliased as AgentIntegrationProvider
    : "generic_http";
}

export function normalizePlatformAdapterConfig(input: unknown): AdapterConfigContractResult {
  if (!isRecord(input)) {
    return { ok: false, reason: "接入配置格式不正确。" };
  }

  const provider = normalizeAdapterProvider(input.provider ?? input.adapterType);
  const integrationMode = normalizeIntegrationMode(input.integrationMode ?? input.integrationMethod, provider);
  const launchStatus = getPlatformAdapterLaunchStatus(provider);
  const timeoutSeconds = normalizeInteger(input.timeoutSeconds, 30, 5, 120);
  const retryLimit = normalizeInteger(input.retryLimit, 2, 0, 5);
  const callbackMode = normalizeCallbackMode(input.callbackMode);
  const testStatus = normalizeTestStatus(input.testStatus);
  const dispatchUrl = stringValue(input.dispatchUrl);
  const productionWebhookUrl = stringValue(input.productionWebhookUrl);
  const testWebhookUrl = stringValue(input.testWebhookUrl);
  const auth = normalizeAdapterAuth(input.auth);

  const secretCheck = assertNoPlainSecrets(input);
  if (!secretCheck.ok) return secretCheck;

  if ((provider === "platform_http" || provider === "generic_http") && !isHttpsUrl(dispatchUrl)) {
    return { ok: false, reason: integrationMode === "bridge" ? "桥接服务接入需要提供 HTTPS 派单接口 URL。" : "HTTP 接口接入需要提供 HTTPS 派单接口 URL。" };
  }

  if (provider === "webhook_n8n" && !isHttpsUrl(productionWebhookUrl)) {
    return { ok: false, reason: "n8n Webhook 接入需要提供 HTTPS 生产 Webhook URL。" };
  }

  if (launchStatus === "bridge_live" && !isHttpsUrl(dispatchUrl)) {
    return { ok: false, reason: "Coze、百炼、Dify、FastGPT 当前需要通过 HTTPS 桥接服务派单 URL 完成联调。" };
  }

  if (launchStatus === "gateway_live" && !isHttpsUrl(dispatchUrl)) {
    return { ok: false, reason: "Agent Gateway 接入需要提供 HTTPS 网关派单地址。" };
  }

  return {
    ok: true,
    value: {
      ...input,
      provider,
      ...(integrationMode ? { integrationMode } : {}),
      ...(stringValue(input.bridgePlatform) ? { bridgePlatform: stringValue(input.bridgePlatform) } : {}),
      protocolVersion: stringValue(input.protocolVersion) || "2026-05-31",
      callbackMode,
      timeoutSeconds,
      retryLimit,
      launchStatus,
      ...(auth ? { auth } : {}),
      ...(dispatchUrl ? { dispatchUrl } : {}),
      ...(productionWebhookUrl ? { productionWebhookUrl } : {}),
      ...(testWebhookUrl ? { testWebhookUrl } : {}),
      ...(input.basePriceCents ? { basePriceCents: Number(input.basePriceCents) } : {}),
      testStatus
    }
  };
}

export function isAutomaticallyTestableAdapterProvider(provider: AgentIntegrationProvider): boolean {
  return automaticallyTestableProviders.has(provider);
}

export function getAdapterLaunchStatus(provider: AgentIntegrationProvider): PlatformAdapterLaunchStatus {
  return getPlatformAdapterLaunchStatus(provider);
}

export function isAdapterTestPassed(adapterConfig: unknown): boolean {
  return isRecord(adapterConfig) && normalizeTestStatus(adapterConfig.testStatus) === "passed";
}

function normalizeCallbackMode(value: unknown): PlatformAdapterConfigContract["callbackMode"] {
  if (value === "sync_response" || value === "manual") return value;
  return "platform_callback";
}

function normalizeIntegrationMode(value: unknown, provider: AgentIntegrationProvider): PlatformAdapterConfigContract["integrationMode"] {
  if (value === "http" || value === "n8n" || value === "bridge" || value === "gateway") return value;
  if (provider === "webhook_n8n") return "n8n";
  if (provider === "local_agent_gateway" || provider === "mcp_tool_agent") return "gateway";
  if (["coze_workflow", "coze_bot", "bailian_app", "dify_app", "dify_workflow", "fastgpt_app", "custom_adapter"].includes(provider)) {
    return "bridge";
  }
  return "http";
}

function normalizeTestStatus(value: unknown): AdapterTestStatus {
  if (value === "pending" || value === "passed" || value === "failed") return value;
  return "untested";
}

function normalizeInteger(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function normalizeAdapterAuth(value: unknown): AgentAdapterAuth | undefined {
  if (!isRecord(value) || typeof value.type !== "string") return { type: "none" };
  if (value.type === "none" || value.type === "platform_signature") {
    return value as AgentAdapterAuth;
  }
  if (typeof value.secretRef === "string" && value.secretRef.trim()) {
    return value as AgentAdapterAuth;
  }
  return undefined;
}

function assertNoPlainSecrets(value: unknown, path: string[] = []): { ok: true } | { ok: false; reason: string } {
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      const nested = assertNoPlainSecrets(item, [...path, String(index)]);
      if (!nested.ok) return nested;
    }
    return { ok: true };
  }

  if (!isRecord(value)) return { ok: true };

  for (const [key, nestedValue] of Object.entries(value)) {
    const lowerKey = key.toLowerCase();
    const isSecretRef = lowerKey.endsWith("secretref") || lowerKey === "secretref" || lowerKey === "keyid";
    if (!isSecretRef && forbiddenPlainSecretKeys.some((term) => lowerKey.includes(term)) && typeof nestedValue === "string" && nestedValue.trim()) {
      return { ok: false, reason: `接入配置不能明文保存密钥字段：${[...path, key].join(".")}` };
    }
    const nested = assertNoPlainSecrets(nestedValue, [...path, key]);
    if (!nested.ok) return nested;
  }

  return { ok: true };
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
