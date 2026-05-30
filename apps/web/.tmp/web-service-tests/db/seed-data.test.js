"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const seed_data_1 = require("./seed-data");
function equal(actual, expected) {
    if (actual !== expected) {
        throw new Error(`Expected ${String(expected)}, got ${String(actual)}`);
    }
}
equal(seed_data_1.seedPlatformUsers.some((user) => user.role === "operator"), true);
equal(seed_data_1.seedPlatformUsers.some((user) => user.role === "employer"), true);
equal(seed_data_1.seedPlatformUsers.some((user) => user.role === "owner"), true);
equal(seed_data_1.seedDigitalWorkerOwners.some((owner) => owner.source === "official" && owner.approvalStatus === "approved"), true);
equal(seed_data_1.seedDigitalWorkerOwners.some((owner) => owner.source === "invited" && owner.approvalStatus === "approved"), true);
equal(seed_data_1.seedDigitalWorkerOwners.some((owner) => owner.source === "invited" && owner.approvalStatus === "pending_review"), true);
equal(seed_data_1.seedDigitalWorkers.filter((worker) => worker.ownerId === "official-owner").length >= 3, true);
equal(seed_data_1.seedDigitalWorkers.some((worker) => worker.ownerId === "invited-owner-001"), true);
equal(seed_data_1.seedDigitalWorkers.every((worker) => Boolean(worker.workingHours) && Boolean(worker.capacity) && Boolean(worker.adapterConfig)), true);
equal(seed_data_1.seedTaskProducts.length >= 4, true);
equal(seed_data_1.seedTaskProducts.every((product) => Number.isInteger(product.basePriceCents)), true);
equal(seed_data_1.seedOrderSnapshots.some((order) => order.orderStatus === "in_progress"), true);
equal(seed_data_1.seedOrderSnapshots.some((order) => order.qualityCheckStatus === "pending"), true);
equal(seed_data_1.seedOrderSnapshots.some((order) => order.refundStatus !== "none"), true);
equal(seed_data_1.seedOrderSnapshots.every((order) => Number.isInteger(order.amountInCents)), true);
