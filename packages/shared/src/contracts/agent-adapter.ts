export type AgentIntegrationProvider =
  | "platform_http"
  | "generic_http"
  | "coze_workflow"
  | "n8n_webhook"
  | "webhook_n8n"
  | "dify_workflow"
  | "dify_app"
  | "bailian_app"
  | "fastgpt_app"
  | "coze_bot"
  | "local_agent_gateway"
  | "mcp_tool_agent"
  | "manual_handoff"
  | "custom_adapter";

export type PlatformAdapterLaunchStatus =
  | "direct_live"
  | "bridge_live"
  | "gateway_live"
  | "manual_review_required";

export const platformAdapterLaunchMatrix = {
  platform_http: "direct_live",
  generic_http: "direct_live",
  n8n_webhook: "direct_live",
  webhook_n8n: "direct_live",
  coze_workflow: "bridge_live",
  dify_app: "bridge_live",
  dify_workflow: "bridge_live",
  bailian_app: "bridge_live",
  fastgpt_app: "bridge_live",
  local_agent_gateway: "gateway_live",
  mcp_tool_agent: "gateway_live",
  coze_bot: "manual_review_required",
  custom_adapter: "manual_review_required",
  manual_handoff: "manual_review_required"
} as const satisfies Record<AgentIntegrationProvider, PlatformAdapterLaunchStatus>;

export function getPlatformAdapterLaunchStatus(provider: AgentIntegrationProvider): PlatformAdapterLaunchStatus {
  return platformAdapterLaunchMatrix[provider] ?? "manual_review_required";
}

export type AgentAdapterAuth =
  | { type: "none" }
  | { type: "bearer_token"; secretRef: string }
  | { type: "api_key"; headerName: string; secretRef: string }
  | { type: "basic"; secretRef: string }
  | { type: "platform_signature"; keyId?: string };

export interface AgentAdapterFieldMapping {
  platformField: string;
  externalField: string;
  required?: boolean;
}

export interface PlatformHttpAdapterConfig {
  provider: "platform_http" | "generic_http";
  dispatchUrl: string;
  callbackMode: "platform_callback";
  auth: AgentAdapterAuth;
}

export interface CozeWorkflowAdapterConfig {
  provider: "coze_workflow";
  integrationMode?: "bridge";
  dispatchUrl?: string;
  workflowId: string;
  botId?: string;
  appId?: string;
  baseUrl?: string;
  auth: AgentAdapterAuth;
  parameterMappings: AgentAdapterFieldMapping[];
  responseMode: "blocking" | "streaming";
}

export interface N8nWebhookAdapterConfig {
  provider: "n8n_webhook" | "webhook_n8n";
  productionWebhookUrl: string;
  testWebhookUrl?: string;
  auth: AgentAdapterAuth;
  respondMode: "immediate" | "when_finished";
  parameterMappings: AgentAdapterFieldMapping[];
}

export interface DifyWorkflowAdapterConfig {
  provider: "dify_workflow" | "dify_app";
  integrationMode?: "bridge";
  dispatchUrl?: string;
  workflowUrl?: string;
  auth: AgentAdapterAuth;
  userScope: string;
  parameterMappings: AgentAdapterFieldMapping[];
  responseMode: "blocking" | "streaming";
}

export interface BridgePlatformAdapterConfig {
  provider: "bailian_app" | "fastgpt_app";
  integrationMode?: "bridge";
  dispatchUrl: string;
  auth: AgentAdapterAuth;
  bridgePlatform?: string;
  parameterMappings: AgentAdapterFieldMapping[];
}

export interface CustomAdapterConfig {
  provider: "custom_adapter";
  adapterId: string;
  auth: AgentAdapterAuth;
  parameterMappings: AgentAdapterFieldMapping[];
}

export type AgentAdapterConfig =
  | PlatformHttpAdapterConfig
  | CozeWorkflowAdapterConfig
  | N8nWebhookAdapterConfig
  | DifyWorkflowAdapterConfig
  | BridgePlatformAdapterConfig
  | CustomAdapterConfig;

export interface AgentAdapterRuntime {
  provider: AgentIntegrationProvider;
  config: AgentAdapterConfig;
  version: string;
  lastVerifiedAt?: string;
  verificationStatus: "untested" | "passed" | "failed";
}
