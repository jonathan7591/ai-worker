import { strict as assert } from "node:assert";
import { normalizeAgentCallback, normalizeCallbackResult } from "./callback-normalizer";

function main(): void {
  assert.deepEqual(normalizeAgentCallback("platform_http", {
    platformWorkOrderId: "wo-001",
    externalRunId: "run-001",
    status: "completed",
    delivery: {
      summary: "已完成标题优化"
    },
    completedAt: "2026-05-27T09:00:00.000Z"
  }), {
    platformWorkOrderId: "wo-001",
    externalRunId: "run-001",
    status: "completed",
    delivery: {
      summary: "已完成标题优化"
    },
    completedAt: "2026-05-27T09:00:00.000Z"
  });

  assert.deepEqual(normalizeAgentCallback("n8n_webhook", {
    platformWorkOrderId: "wo-002",
    executionId: "n8n-run-001",
    state: "success",
    result: {
      summary: "已生成 3 条卖点",
      text: "卖点正文"
    }
  }), {
    platformWorkOrderId: "wo-002",
    externalRunId: "n8n-run-001",
    status: "completed",
    delivery: {
      summary: "已生成 3 条卖点",
      text: "卖点正文"
    }
  });

  assert.deepEqual(normalizeAgentCallback("coze_workflow", {
    platformWorkOrderId: "wo-003",
    workflow_run_id: "coze-run-001",
    status: "requires_input",
    message: "请补充商品规格"
  }), {
    platformWorkOrderId: "wo-003",
    externalRunId: "coze-run-001",
    status: "needs_more_material",
    needsMoreMaterialMessage: "请补充商品规格"
  });

  assert.deepEqual(normalizeAgentCallback("dify_workflow", {
    platformWorkOrderId: "wo-004",
    task_id: "dify-run-001",
    status: "failed",
    error: "素材无法读取"
  }), {
    platformWorkOrderId: "wo-004",
    externalRunId: "dify-run-001",
    status: "failed",
    failureReason: "素材无法读取"
  });

  const unsupportedProvider = normalizeCallbackResult("unknown_provider", {
    platformWorkOrderId: "wo-005",
    status: "completed"
  });
  assert.equal(unsupportedProvider.ok, false);
  if (!unsupportedProvider.ok) {
    assert.equal(unsupportedProvider.error.category, "unsupported_provider");
  }

  const unsupportedStatus = normalizeCallbackResult("platform_http", {
    platformWorkOrderId: "wo-006",
    status: "mystery"
  });
  assert.equal(unsupportedStatus.ok, false);
  if (!unsupportedStatus.ok) {
    assert.equal(unsupportedStatus.error.category, "unsupported_status");
  }

  const missingField = normalizeCallbackResult("platform_http", {
    status: "completed"
  });
  assert.equal(missingField.ok, false);
  if (!missingField.ok) {
    assert.equal(missingField.error.category, "missing_required_field");
  }
}

main();
