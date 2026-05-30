import {
  seedAuditLogEntries,
  seedCallbackReceipts,
  seedDigitalWorkerOwners,
  seedDigitalWorkers,
  seedOrderSnapshots,
  seedPaymentRecords,
  seedPlatformUsers,
  seedRefundCases,
  seedSettlementRecords,
  seedTaskProducts
} from "./seed-data";

function equal<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
  }
}

equal(seedPlatformUsers.some((user) => user.role === "operator"), true);
equal(seedPlatformUsers.some((user) => user.role === "employer"), true);
equal(seedPlatformUsers.some((user) => user.role === "owner"), true);

equal(seedDigitalWorkerOwners.some((owner) => owner.source === "official" && owner.approvalStatus === "approved"), true);
equal(seedDigitalWorkerOwners.some((owner) => owner.source === "invited" && owner.approvalStatus === "approved"), true);
equal(seedDigitalWorkerOwners.some((owner) => owner.source === "invited" && owner.approvalStatus === "pending_review"), true);

equal(seedDigitalWorkers.filter((worker) => worker.ownerId === "official-owner").length >= 3, true);
equal(seedDigitalWorkers.some((worker) => worker.ownerId === "invited-owner-001"), true);
equal(seedDigitalWorkers.every((worker) => Boolean(worker.workingHours) && Boolean(worker.capacity) && Boolean(worker.adapterConfig)), true);

equal(seedTaskProducts.length >= 4, true);
equal(seedTaskProducts.every((product) => Number.isInteger(product.basePriceCents)), true);

equal(seedOrderSnapshots.some((order) => order.orderStatus === "in_progress"), true);
equal(seedOrderSnapshots.some((order) => order.qualityCheckStatus === "pending"), true);
equal(seedOrderSnapshots.some((order) => order.refundStatus !== "none"), true);
equal(seedOrderSnapshots.every((order) => Number.isInteger(order.amountInCents)), true);

equal(seedPaymentRecords.length >= 3, true);
equal(seedCallbackReceipts.some((receipt) => receipt.status === "applied"), true);
equal(seedRefundCases.some((refund) => refund.status === "requested"), true);
equal(seedSettlementRecords.some((settlement) => settlement.status === "blocked"), true);
equal(seedAuditLogEntries.some((entry) => entry.action === "callback_applied"), true);
