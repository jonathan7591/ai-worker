import type {
  AgentAdapterAuth,
  AgentAdapterConfig,
  AgentAdapterFieldMapping,
  AgentIntegrationProvider
} from "../contracts/agent-adapter";
import type { AgentDispatchPayload } from "../contracts/agent-protocol";

export interface AdapterRequest {
  provider: AgentIntegrationProvider;
  url: string;
  method: "POST";
  auth: AgentAdapterAuth;
  body: Record<string, unknown>;
}

export function createAdapterRequest(
  config: AgentAdapterConfig,
  payload: AgentDispatchPayload
): AdapterRequest {
  switch (config.provider) {
    case "platform_http":
    case "generic_http":
      return {
        provider: config.provider,
        url: config.dispatchUrl,
        method: "POST",
        auth: config.auth,
        body: payload as unknown as Record<string, unknown>
      };
    case "n8n_webhook":
    case "webhook_n8n":
      return {
        provider: config.provider,
        url: config.productionWebhookUrl,
        method: "POST",
        auth: config.auth,
        body: withPlatformCallbackFields(mapRequirementFields(config.parameterMappings, payload), payload)
      };
    case "coze_workflow":
      return {
        provider: config.provider,
        url: requireBridgeDispatchUrl(config.dispatchUrl, "Coze"),
        method: "POST",
        auth: config.auth,
        body: createBridgeDispatchBody(config.provider, mapRequirementFields(config.parameterMappings, payload), payload, {
          workflowId: config.workflowId,
          botId: config.botId,
          appId: config.appId,
          baseUrl: config.baseUrl,
          responseMode: config.responseMode
        })
      };
    case "dify_workflow":
    case "dify_app":
      return {
        provider: config.provider,
        url: requireBridgeDispatchUrl(config.dispatchUrl, "Dify"),
        method: "POST",
        auth: config.auth,
        body: createBridgeDispatchBody(config.provider, mapRequirementFields(config.parameterMappings, payload), payload, {
          workflowUrl: config.workflowUrl,
          responseMode: config.responseMode,
          userScope: config.userScope
        })
      };
    case "bailian_app":
    case "fastgpt_app":
      return {
        provider: config.provider,
        url: config.dispatchUrl,
        method: "POST",
        auth: config.auth,
        body: createBridgeDispatchBody(config.provider, mapRequirementFields(config.parameterMappings, payload), payload, {
          bridgePlatform: config.bridgePlatform
        })
      };
    case "custom_adapter":
      return {
        provider: config.provider,
        url: `/agent-adapters/${config.adapterId}/dispatch`,
        method: "POST",
        auth: config.auth,
        body: withPlatformCallbackFields(mapRequirementFields(config.parameterMappings, payload), payload)
      };
    default:
      return assertNever(config);
  }
}

function mapRequirementFields(
  mappings: AgentAdapterFieldMapping[],
  payload: AgentDispatchPayload
): Record<string, string> {
  return mappings.reduce<Record<string, string>>((mappedFields, mapping) => {
    const value = payload.requirementFields[mapping.platformField];

    if ((value === undefined || value === "") && mapping.required) {
      throw new Error(`Missing required adapter field: ${mapping.platformField}`);
    }

    if (value !== undefined && value !== "") {
      mappedFields[mapping.externalField] = value;
    }

    return mappedFields;
  }, {});
}

function withPlatformCallbackFields(
  mappedFields: Record<string, unknown>,
  payload: AgentDispatchPayload
): Record<string, unknown> {
  return {
    ...mappedFields,
    platformWorkOrderId: payload.platformWorkOrderId,
    callbackUrl: payload.callbackUrl,
    taskToken: payload.taskToken
  };
}

function createBridgeDispatchBody(
  provider: AgentIntegrationProvider,
  mappedFields: Record<string, unknown>,
  payload: AgentDispatchPayload,
  metadata: Record<string, unknown>
): Record<string, unknown> {
  return {
    provider,
    integrationMode: "bridge",
    externalConfig: stripUndefined(metadata),
    payload: {
      ...payload,
      requirementFields: withPlatformCallbackFields(mappedFields, payload)
    }
  };
}

function requireBridgeDispatchUrl(value: string | undefined, platform: string): string {
  if (value) return value;
  throw new Error(`${platform} 当前需要通过桥接服务 dispatchUrl 接入，不能作为直连平台适配上线。`);
}

function stripUndefined(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined));
}

function assertNever(value: never): never {
  throw new Error(`Unsupported adapter provider: ${JSON.stringify(value)}`);
}
