import { createAdapterRequest } from "./adapter-service";
import type { AgentDispatchPayload } from "../contracts/agent-protocol";
import type { AgentAdapterConfig } from "../contracts/agent-adapter";

function deepEqual(actual: unknown, expected: unknown): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);

  if (actualJson !== expectedJson) {
    throw new Error(`Expected ${expectedJson}, got ${actualJson}`);
  }
}

const payload: AgentDispatchPayload = {
  platformWorkOrderId: "wo-001",
  orderNo: "ORD-260526-1024",
  taskProductId: "task-title",
  taskProductType: "商品标题优化",
  requirementFields: {
    product: "冻干猫粮",
    tone: "真实、清楚"
  },
  deliverySchema: {
    format: "structured",
    requiredFields: ["titles", "reason"],
    instructions: "返回 3 组标题和优化理由"
  },
  deadlineAt: "2026-05-26T10:00:00.000Z",
  callbackUrl: "https://platform.example/callbacks/agent",
  taskToken: "task-token"
};

const n8nConfig: AgentAdapterConfig = {
  provider: "n8n_webhook",
  productionWebhookUrl: "https://n8n.example/webhook/task",
  auth: { type: "bearer_token", secretRef: "secret:n8n" },
  respondMode: "when_finished",
  parameterMappings: [
    { platformField: "product", externalField: "item_name", required: true },
    { platformField: "tone", externalField: "copy_tone" }
  ]
};

deepEqual(createAdapterRequest(n8nConfig, payload), {
  provider: "n8n_webhook",
  url: "https://n8n.example/webhook/task",
  method: "POST",
  auth: { type: "bearer_token", secretRef: "secret:n8n" },
  body: {
    item_name: "冻干猫粮",
    copy_tone: "真实、清楚",
    platformWorkOrderId: "wo-001",
    callbackUrl: "https://platform.example/callbacks/agent",
    taskToken: "task-token"
  }
});

const cozeConfig: AgentAdapterConfig = {
  provider: "coze_workflow",
  workflowId: "wf-001",
  baseUrl: "https://api.coze.example",
  auth: { type: "api_key", headerName: "Authorization", secretRef: "secret:coze" },
  responseMode: "blocking",
  parameterMappings: [{ platformField: "product", externalField: "product_name", required: true }]
};

deepEqual(createAdapterRequest(cozeConfig, payload), {
  provider: "coze_workflow",
  url: "https://api.coze.example/workflows/wf-001/run",
  method: "POST",
  auth: { type: "api_key", headerName: "Authorization", secretRef: "secret:coze" },
  body: {
    parameters: {
      product_name: "冻干猫粮",
      platformWorkOrderId: "wo-001",
      callbackUrl: "https://platform.example/callbacks/agent",
      taskToken: "task-token"
    },
    responseMode: "blocking"
  }
});
