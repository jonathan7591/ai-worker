import {
  createAdapterRequest,
  isAutomaticallyTestableAdapterProvider,
  normalizePlatformAdapterConfig,
  type AgentAdapterConfig,
  type AgentAdapterFieldMapping,
  type PlatformAdapterConfigContract
} from "@ai-worker-market/shared";

export interface AgentAdapterTestExecutorInput {
  adapterConfig: PlatformAdapterConfigContract;
  payload: Record<string, unknown>;
}

export type AgentAdapterTestExecutor = (
  input: AgentAdapterTestExecutorInput
) => Promise<unknown>;

export type AgentAdapterTestResult =
  | { ok: true; summary: string; externalRunId?: string }
  | { ok: false; reason: string };

export async function runAgentAdapterTestDispatch(input: {
  adapterConfig: Record<string, unknown>;
  executor?: AgentAdapterTestExecutor;
}): Promise<AgentAdapterTestResult> {
  const normalized = normalizePlatformAdapterConfig(input.adapterConfig);
  if (!normalized.ok) return { ok: false, reason: normalized.reason };

  if (!isAutomaticallyTestableAdapterProvider(normalized.value.provider) || normalized.value.launchStatus === "manual_review_required") {
    return { ok: false, reason: "该接入方式需要专项联调或人工复核，暂不能自动测试派单。" };
  }

  const executor = input.executor ?? createFetchAgentAdapterTestExecutor();

  try {
    const response = await executor({
      adapterConfig: normalized.value,
      payload: createTestDispatchPayload()
    });
    return parseAdapterTestResponse(response);
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : "测试派单执行失败。"
    };
  }
}

export function createFetchAgentAdapterTestExecutor(): AgentAdapterTestExecutor {
  return async ({ adapterConfig, payload }) => {
    const url = adapterConfig.provider === "webhook_n8n" || adapterConfig.provider === "n8n_webhook"
      ? adapterConfig.testWebhookUrl || adapterConfig.productionWebhookUrl
      : adapterConfig.dispatchUrl;
    if (!url) throw new Error("测试派单缺少可调用 URL。");

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), adapterConfig.timeoutSeconds * 1000);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      const text = await response.text();
      let body: unknown;
      try {
        body = text ? JSON.parse(text) : {};
      } catch {
        throw new Error("测试派单响应不是合法 JSON。");
      }
      if (!response.ok) {
        const reason = isRecord(body) ? stringValue(body.reason ?? body.error) : "";
        throw new Error(reason || `测试派单 HTTP 状态异常：${response.status}`);
      }
      return body;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("测试派单超时。");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  };
}

export function createAgentAdapterTestRequest(adapterConfig: PlatformAdapterConfigContract): ReturnType<typeof createAdapterRequest> {
  return createAdapterRequest(toAgentAdapterConfig(adapterConfig), createTestDispatchPayload() as any);
}

function parseAdapterTestResponse(response: unknown): AgentAdapterTestResult {
  if (!isRecord(response)) {
    return { ok: false, reason: "测试派单响应必须是 JSON 对象。" };
  }

  const status = stringValue(response.status ?? response.state);
  const ok = response.ok === true || status === "accepted" || status === "completed";
  const failed = response.ok === false || status === "failed" || status === "error";

  if (failed) {
    return { ok: false, reason: stringValue(response.reason ?? response.error) || "测试派单返回失败。" };
  }

  if (!ok) {
    return { ok: false, reason: "测试派单响应缺少 ok/status 字段。" };
  }

  const externalRunId = stringValue(response.externalRunId ?? response.runId ?? response.executionId);
  if (!externalRunId) {
    return { ok: false, reason: "测试派单响应缺少 externalRunId。" };
  }

  return {
    ok: true,
    summary: status === "completed" ? "测试派单已完成并返回标准结果。" : "测试派单已被接收并返回标准结果。",
    externalRunId
  };
}

function createTestDispatchPayload(): Record<string, unknown> {
  return {
    platformWorkOrderId: `test-wo-${Date.now()}`,
    orderNo: "TEST-ORDER",
    taskProductId: "test-task-product",
    taskProductType: "adapter_test",
    requirementFields: {
      taskGoal: "平台接入测试",
      resultRequirement: "请返回 accepted 或 completed 标准响应。"
    },
    callbackUrl: "/api/agent-callbacks",
    taskToken: `test-token-${Date.now()}`
  };
}

function toAgentAdapterConfig(adapterConfig: PlatformAdapterConfigContract): AgentAdapterConfig {
  const auth = adapterConfig.auth ?? { type: "none" as const };
  const parameterMappings = Array.isArray(adapterConfig.parameterMappings)
    ? adapterConfig.parameterMappings as AgentAdapterFieldMapping[]
    : [];

  if (adapterConfig.provider === "webhook_n8n" || adapterConfig.provider === "n8n_webhook") {
    return {
      provider: adapterConfig.provider,
      productionWebhookUrl: adapterConfig.productionWebhookUrl ?? "",
      testWebhookUrl: adapterConfig.testWebhookUrl,
      auth,
      respondMode: adapterConfig.respondMode === "when_finished" ? "when_finished" : "immediate",
      parameterMappings
    };
  }

  if (adapterConfig.provider === "coze_workflow") {
    return {
      provider: "coze_workflow",
      integrationMode: "bridge",
      dispatchUrl: adapterConfig.dispatchUrl,
      workflowId: stringValue(adapterConfig.workflowId) || stringValue(adapterConfig.externalWorkflowId) || "bridge-workflow",
      botId: stringValue(adapterConfig.botId),
      appId: stringValue(adapterConfig.appId) || stringValue(adapterConfig.externalAppId),
      baseUrl: stringValue(adapterConfig.baseUrl) || stringValue(adapterConfig.externalBaseUrl),
      auth,
      responseMode: adapterConfig.responseMode === "streaming" ? "streaming" : "blocking",
      parameterMappings
    };
  }

  if (adapterConfig.provider === "dify_workflow" || adapterConfig.provider === "dify_app") {
    return {
      provider: adapterConfig.provider,
      integrationMode: "bridge",
      dispatchUrl: adapterConfig.dispatchUrl,
      workflowUrl: stringValue(adapterConfig.workflowUrl) || stringValue(adapterConfig.externalBaseUrl),
      auth,
      userScope: stringValue(adapterConfig.userScope) || "adapter-test",
      responseMode: adapterConfig.responseMode === "streaming" ? "streaming" : "blocking",
      parameterMappings
    };
  }

  if (adapterConfig.provider === "bailian_app" || adapterConfig.provider === "fastgpt_app") {
    return {
      provider: adapterConfig.provider,
      integrationMode: "bridge",
      dispatchUrl: adapterConfig.dispatchUrl ?? "",
      auth,
      bridgePlatform: stringValue(adapterConfig.bridgePlatform),
      parameterMappings
    };
  }

  return {
    provider: "generic_http",
    dispatchUrl: adapterConfig.dispatchUrl ?? "",
    auth,
    callbackMode: "platform_callback"
  };
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
