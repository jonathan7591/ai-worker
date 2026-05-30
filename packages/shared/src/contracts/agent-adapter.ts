export type AgentIntegrationProvider =
  | "platform_http"
  | "coze_workflow"
  | "n8n_webhook"
  | "dify_workflow"
  | "custom_adapter";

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
  provider: "platform_http";
  dispatchUrl: string;
  callbackMode: "platform_callback";
  auth: AgentAdapterAuth;
}

export interface CozeWorkflowAdapterConfig {
  provider: "coze_workflow";
  workflowId: string;
  botId?: string;
  appId?: string;
  baseUrl?: string;
  auth: AgentAdapterAuth;
  parameterMappings: AgentAdapterFieldMapping[];
  responseMode: "blocking" | "streaming";
}

export interface N8nWebhookAdapterConfig {
  provider: "n8n_webhook";
  productionWebhookUrl: string;
  testWebhookUrl?: string;
  auth: AgentAdapterAuth;
  respondMode: "immediate" | "when_finished";
  parameterMappings: AgentAdapterFieldMapping[];
}

export interface DifyWorkflowAdapterConfig {
  provider: "dify_workflow";
  workflowUrl: string;
  auth: AgentAdapterAuth;
  userScope: string;
  parameterMappings: AgentAdapterFieldMapping[];
  responseMode: "blocking" | "streaming";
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
  | CustomAdapterConfig;

export interface AgentAdapterRuntime {
  provider: AgentIntegrationProvider;
  config: AgentAdapterConfig;
  version: string;
  lastVerifiedAt?: string;
  verificationStatus: "untested" | "passed" | "failed";
}
