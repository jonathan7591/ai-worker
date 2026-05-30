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
      return {
        provider: config.provider,
        url: config.dispatchUrl,
        method: "POST",
        auth: config.auth,
        body: payload as unknown as Record<string, unknown>
      };
    case "n8n_webhook":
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
        url: `${trimTrailingSlash(config.baseUrl ?? "https://api.coze.cn")}/workflows/${config.workflowId}/run`,
        method: "POST",
        auth: config.auth,
        body: {
          parameters: withPlatformCallbackFields(mapRequirementFields(config.parameterMappings, payload), payload),
          responseMode: config.responseMode
        }
      };
    case "dify_workflow":
      return {
        provider: config.provider,
        url: config.workflowUrl,
        method: "POST",
        auth: config.auth,
        body: {
          inputs: withPlatformCallbackFields(mapRequirementFields(config.parameterMappings, payload), payload),
          responseMode: config.responseMode,
          user: config.userScope
        }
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

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

function assertNever(value: never): never {
  throw new Error(`Unsupported adapter provider: ${JSON.stringify(value)}`);
}
