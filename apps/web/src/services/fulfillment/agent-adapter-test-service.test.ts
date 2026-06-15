import { strict as assert } from "node:assert";
import { createAgentAdapterTestRequest, runAgentAdapterTestDispatch } from "./agent-adapter-test-service";

async function main(): Promise<void> {
  const manualReviewResult = await runAgentAdapterTestDispatch({
    adapterConfig: {
      integrationMode: "bridge",
      provider: "coze_bot",
      dispatchUrl: "https://bridge.example.com/dispatch"
    }
  });
  assert.equal(manualReviewResult.ok, false);
  if (!manualReviewResult.ok) {
    assert.equal(manualReviewResult.reason, "该接入方式需要专项联调或人工复核，暂不能自动测试派单。");
    assert.equal(manualReviewResult.reason.includes(["P", "0"].join("")), false);
    assert.equal(manualReviewResult.reason.includes(["适", "配", "器"].join("")), false);
  }

  const httpResult = await runAgentAdapterTestDispatch({
    adapterConfig: {
      provider: "generic_http",
      dispatchUrl: "https://worker.example.com/dispatch"
    },
    async executor({ adapterConfig, payload }) {
      assert.equal(adapterConfig.provider, "generic_http");
      assert.equal(adapterConfig.launchStatus, "direct_live");
      assert.equal(payload.taskProductType, "adapter_test");
      return {
        status: "accepted",
        externalRunId: "http-test-run-001"
      };
    }
  });
  assert.deepEqual(httpResult, {
    ok: true,
    summary: "测试派单已被接收并返回标准结果。",
    externalRunId: "http-test-run-001"
  });

  const n8nRequest = createAgentAdapterTestRequest({
    provider: "webhook_n8n",
    protocolVersion: "2026-05-31",
    callbackMode: "platform_callback",
    timeoutSeconds: 30,
    retryLimit: 2,
    launchStatus: "direct_live",
    productionWebhookUrl: "https://n8n.example.com/webhook/task",
    testWebhookUrl: "https://n8n.example.com/webhook-test/task",
    auth: { type: "bearer_token", secretRef: "secret:n8n" },
    parameterMappings: [{ platformField: "taskGoal", externalField: "goal", required: true }],
    testStatus: "untested"
  });
  assert.equal(n8nRequest.provider, "webhook_n8n");
  assert.equal(n8nRequest.url, "https://n8n.example.com/webhook/task");
  assert.equal(n8nRequest.body.platformWorkOrderId !== undefined, true);

  const cozeRequest = createAgentAdapterTestRequest({
    provider: "coze_workflow",
    protocolVersion: "2026-05-31",
    callbackMode: "platform_callback",
    timeoutSeconds: 30,
    retryLimit: 2,
    launchStatus: "bridge_live",
    integrationMode: "bridge",
    dispatchUrl: "https://bridge.example.com/coze/dispatch",
    workflowId: "wf-001",
    baseUrl: "https://api.coze.cn",
    auth: { type: "api_key", headerName: "Authorization", secretRef: "secret:coze" },
    parameterMappings: [{ platformField: "taskGoal", externalField: "prompt", required: true }],
    testStatus: "untested"
  });
  assert.equal(cozeRequest.provider, "coze_workflow");
  assert.equal(cozeRequest.url, "https://bridge.example.com/coze/dispatch");
  assert.equal(cozeRequest.body.integrationMode, "bridge");
  assert.equal((cozeRequest.body.externalConfig as Record<string, unknown>).workflowId, "wf-001");

  const difyResult = await runAgentAdapterTestDispatch({
    adapterConfig: {
      integrationMode: "bridge",
      provider: "dify_app",
      dispatchUrl: "https://bridge.example.com/dify/dispatch",
      workflowUrl: "https://api.dify.ai/v1/workflows/run"
    },
    async executor({ adapterConfig }) {
      assert.equal(adapterConfig.provider, "dify_app");
      assert.equal(adapterConfig.integrationMode, "bridge");
      assert.equal(adapterConfig.launchStatus, "bridge_live");
      return {
        status: "accepted",
        externalRunId: "dify-bridge-test-run-001"
      };
    }
  });
  assert.deepEqual(difyResult, {
    ok: true,
    summary: "测试派单已被接收并返回标准结果。",
    externalRunId: "dify-bridge-test-run-001"
  });
}

void main();
