import { strict as assert } from "node:assert";
import { createDispatchOrchestrator } from "./dispatch-orchestrator";
import { runDispatchOutboxOnce } from "./dispatch-outbox-service";
import { createInMemoryFulfillmentRepositories } from "./fulfillment-repositories";

async function main(): Promise<void> {
  const repositories = createInMemoryFulfillmentRepositories();
  const runtime = createDispatchOrchestrator({ repositories });

  const checkout = await runtime.createCheckoutOrder({
    taskProductId: "product-title",
    employerId: "employer-outbox",
    now: new Date("2026-05-27T08:00:00.000Z")
  });
  await runtime.markEscrowPaymentSucceeded({
    orderId: checkout.order.orderId,
    paymentId: checkout.payment.paymentId
  });
  const dispatched = await runtime.submitRequirementAndDispatch({
    orderId: checkout.order.orderId,
    taskProductType: "商品标题优化",
    requirementFields: { product: "冻干猫粮", tone: "清楚" },
    now: new Date("2026-05-27T08:01:00.000Z")
  });
  assert.equal(dispatched.ok, true);
  if (!dispatched.ok) throw new Error("dispatch failed");

  const pending = await repositories.dispatches.getByOrderId(checkout.order.orderId);
  assert.equal(pending?.dispatchStatus, "pending");
  assert.equal(pending?.attemptCount, 0);

  const sentRequests: Array<{ url: string; headers: Record<string, string> }> = [];
  const firstRun = await runDispatchOutboxOnce({
    repositories,
    limit: 5,
    workerId: "test-runner",
    now: new Date("2026-05-27T08:02:00.000Z"),
    secretResolver: async () => "secret-value",
    fetch: async (url, init) => {
      sentRequests.push({
        url: String(url),
        headers: Object.fromEntries(new Headers(init?.headers).entries())
      });
      return new Response(JSON.stringify({ status: "accepted", externalRunId: "provider-run-001" }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
  });

  assert.equal(firstRun.sent, 1);
  assert.equal(firstRun.failed, 0);
  assert.equal(sentRequests.length, 1);
  assert.equal(sentRequests[0]?.headers["idempotency-key"], dispatched.workOrderId);

  const sent = await repositories.dispatches.getByOrderId(checkout.order.orderId);
  assert.equal(sent?.dispatchStatus, "sent");
  assert.equal(sent?.externalRunId, "provider-run-001");
  assert.equal(sent?.providerRunId, "provider-run-001");
  assert.equal(sent?.sentAt, "2026-05-27T08:02:00.000Z");

  const secondRun = await runDispatchOutboxOnce({
    repositories,
    limit: 5,
    workerId: "test-runner",
    now: new Date("2026-05-27T08:03:00.000Z"),
    secretResolver: async () => "secret-value",
    fetch: async () => {
      throw new Error("should not send already sent dispatch");
    }
  });
  assert.equal(secondRun.claimed, 0);

  const failedRuntime = createDispatchOrchestrator({ repositories: createInMemoryFulfillmentRepositories() });
  const failedRepositories = createInMemoryFulfillmentRepositories();
  const failedRuntimeWithRepositories = createDispatchOrchestrator({ repositories: failedRepositories });
  const failedCheckout = await failedRuntimeWithRepositories.createCheckoutOrder({
    taskProductId: "product-title",
    employerId: "employer-outbox",
    now: new Date("2026-05-27T09:00:00.000Z")
  });
  await failedRuntimeWithRepositories.markEscrowPaymentSucceeded({
    orderId: failedCheckout.order.orderId,
    paymentId: failedCheckout.payment.paymentId
  });
  await failedRuntime.createCheckoutOrder({
    taskProductId: "product-title",
    employerId: "unused"
  });
  const failedDispatch = await failedRuntimeWithRepositories.submitRequirementAndDispatch({
    orderId: failedCheckout.order.orderId,
    taskProductType: "商品标题优化",
    requirementFields: { product: "猫砂盆" },
    now: new Date("2026-05-27T09:01:00.000Z")
  });
  assert.equal(failedDispatch.ok, true);

  const failedRun = await runDispatchOutboxOnce({
    repositories: failedRepositories,
    limit: 5,
    workerId: "test-runner",
    now: new Date("2026-05-27T09:02:00.000Z"),
    secretResolver: async () => "secret-value",
    fetch: async () => new Response("busy", { status: 503 })
  });
  assert.equal(failedRun.failed, 1);
  const failedRecord = await failedRepositories.dispatches.getByOrderId(failedCheckout.order.orderId);
  assert.equal(failedRecord?.dispatchStatus, "failed");
  assert.equal(failedRecord?.attemptCount, 1);
  assert.equal(Boolean(failedRecord?.nextAttemptAt), true);
}

void main();
