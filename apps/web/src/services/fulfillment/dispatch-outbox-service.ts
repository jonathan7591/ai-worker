import {
  executeAdapterRequest,
  type AdapterDispatchOutcome
} from "@ai-worker-market/shared/services/adapter-executor";
import type { FulfillmentRepositories } from "./fulfillment-repositories";

export interface RunDispatchOutboxOnceOptions {
  repositories: FulfillmentRepositories;
  limit?: number;
  workerId: string;
  now?: Date;
  secretResolver: (secretRef: string) => Promise<string>;
  fetch?: typeof fetch;
}

export interface RunDispatchOutboxOnceResult {
  claimed: number;
  sent: number;
  failed: number;
}

const dispatchTimeoutSeconds = 30;
const dispatchRetryLimit = 2;
const retryBackoffSeconds = 60;

export async function runDispatchOutboxOnce(
  options: RunDispatchOutboxOnceOptions
): Promise<RunDispatchOutboxOnceResult> {
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const claimed = await options.repositories.dispatches.claimPending(
    options.limit ?? 10,
    nowIso,
    options.workerId
  );
  const result: RunDispatchOutboxOnceResult = {
    claimed: claimed.length,
    sent: 0,
    failed: 0
  };

  for (const record of claimed) {
    const outcome = await executeAdapterRequest(record.adapterRequest, {
      workOrderId: record.workOrderId,
      timeoutSeconds: dispatchTimeoutSeconds,
      retryLimit: 0,
      secretResolver: options.secretResolver,
      fetch: options.fetch,
      now: () => now
    });

    if (outcome.ok) {
      await markDispatchSent(options.repositories, record.orderId, nowIso, outcome);
      result.sent += 1;
      continue;
    }

    const attemptCount = record.attemptCount + 1;
    const dead = !outcome.error.retryable || attemptCount > dispatchRetryLimit;
    const nextAttemptAt = dead ? undefined : new Date(now.getTime() + retryBackoffSeconds * 1000).toISOString();
    await options.repositories.dispatches.markFailed(record.orderId, {
      failedAt: nowIso,
      lastError: outcome.error.reason,
      nextAttemptAt,
      dead
    });
    result.failed += 1;
  }

  return result;
}

async function markDispatchSent(
  repositories: FulfillmentRepositories,
  orderId: string,
  sentAt: string,
  outcome: Extract<AdapterDispatchOutcome, { ok: true }>
): Promise<void> {
  const providerRunId = outcome.response.externalRunId;
  await repositories.runInTransaction(async (transactionRepositories) => {
    await transactionRepositories.dispatches.markSent(orderId, {
      sentAt,
      providerRunId,
      providerResponse: outcome.response as unknown as Record<string, unknown>
    });

    if (providerRunId) {
      const order = await transactionRepositories.orders.getById(orderId);
      if (order) {
        await transactionRepositories.orders.save({
          ...order,
          externalRunId: providerRunId
        });
      }
    }
  });
}
