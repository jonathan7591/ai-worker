import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createDispatchOrchestrator } from "./dispatch-orchestrator";
import { createFileFulfillmentRepositories } from "./file-fulfillment-repositories";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function main(): Promise<void> {
  const dataDir = await mkdtemp(join(tmpdir(), "fulfillment-store-"));

  try {
    const repositories = createFileFulfillmentRepositories({ dataDir });
    const orchestrator = createDispatchOrchestrator({ repositories });
    const created = await orchestrator.createDispatchOrder({
      taskProductId: "product-title",
      taskProductType: "商品标题优化",
      requirementFields: {
        product: "冻干猫粮",
        tone: "真实"
      },
      employerId: "employer-file-001",
      now: new Date("2026-05-26T03:00:00.000Z")
    });

    const reloadedRepositories = createFileFulfillmentRepositories({ dataDir });
    const reloadedOrchestrator = createDispatchOrchestrator({ repositories: reloadedRepositories });
    const persistedOrder = await reloadedOrchestrator.getDispatchOrder(created.order.orderId);
    equal(persistedOrder?.orderStatus, "in_progress");

    const persistedDispatch = await reloadedRepositories.dispatches.getByOrderId(created.order.orderId);
    equal(persistedDispatch?.workOrderId, created.workOrderId);
    equal(persistedDispatch?.taskToken, created.taskToken);

    const callback = await reloadedOrchestrator.handleAgentCallback({
      orderId: created.order.orderId,
      callbackId: "cb-file-001",
      taskToken: created.taskToken,
      payload: {
        platformWorkOrderId: created.workOrderId,
        externalRunId: created.externalRunId,
        status: "completed",
        delivery: {
          summary: "已生成标题"
        },
        completedAt: "2026-05-26T06:00:00.000Z"
      }
    });

    equal(callback.ok, true);

    const secondReloadedRepositories = createFileFulfillmentRepositories({ dataDir });
    const secondReloadedOrchestrator = createDispatchOrchestrator({ repositories: secondReloadedRepositories });
    const duplicate = await secondReloadedOrchestrator.handleAgentCallback({
      orderId: created.order.orderId,
      callbackId: "cb-file-001",
      taskToken: created.taskToken,
      payload: {
        platformWorkOrderId: created.workOrderId,
        externalRunId: created.externalRunId,
        status: "completed",
        completedAt: "2026-05-26T06:00:00.000Z"
      }
    });

    equal(duplicate.ok, true);
    if (duplicate.ok) {
      equal(duplicate.order.deliveries.length, 1);
    }

    const receipts = await secondReloadedRepositories.callbacks.listByOrderId(created.order.orderId);
    equal(receipts.length, 1);
    equal(receipts[0]?.status, "applied");

    const invalidToken = await secondReloadedOrchestrator.handleAgentCallback({
      orderId: created.order.orderId,
      callbackId: "cb-file-invalid-token",
      taskToken: "wrong-token",
      payload: {
        platformWorkOrderId: created.workOrderId,
        externalRunId: created.externalRunId,
        status: "completed",
        completedAt: "2026-05-26T07:00:00.000Z"
      }
    });

    equal(invalidToken.ok, false);

    const thirdReloadedRepositories = createFileFulfillmentRepositories({ dataDir });
    const rejectedReceipts = await thirdReloadedRepositories.callbacks.listByOrderId(created.order.orderId);
    equal(rejectedReceipts.some((receipt) => (
      receipt.callbackId === "cb-file-invalid-token"
      && receipt.status === "rejected"
      && receipt.failureReason === "Invalid callback token"
    )), true);
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
}

void main();
