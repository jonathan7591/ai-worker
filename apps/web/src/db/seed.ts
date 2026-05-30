import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  auditLogEntries,
  callbackReceipts,
  digitalWorkerOwners,
  digitalWorkers,
  dispatchExecutions,
  fulfillmentOrders,
  paymentRecords,
  platformUsers,
  refundCases,
  settlementRecords,
  taskProducts
} from "./schema";
import {
  seedAuditLogEntries,
  seedCallbackReceipts,
  seedDigitalWorkerOwners,
  seedDigitalWorkers,
  seedDispatchExecutions,
  seedOrderSnapshots,
  seedPaymentRecords,
  seedRefundCases,
  seedSettlementRecords,
  seedPlatformUsers,
  seedTaskProducts
} from "./seed-data";

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to seed the MySQL database.");
  }

  const pool = mysql.createPool(databaseUrl);
  const db = drizzle(pool, { mode: "default" });

  await db.insert(platformUsers).values(seedPlatformUsers).onDuplicateKeyUpdate({
    set: {
      displayName: sql`values(display_name)`,
      role: sql`values(role)`,
      status: sql`values(status)`
    }
  });

  await db.insert(digitalWorkerOwners).values(seedDigitalWorkerOwners).onDuplicateKeyUpdate({
    set: {
      displayName: sql`values(display_name)`,
      source: sql`values(source)`,
      approvalStatus: sql`values(approval_status)`
    }
  });

  await db.insert(digitalWorkers).values(seedDigitalWorkers).onDuplicateKeyUpdate({
    set: {
      name: sql`values(name)`,
      serviceCategory: sql`values(service_category)`,
      listingStatus: sql`values(listing_status)`,
      verificationStatus: sql`values(verification_status)`
    }
  });

  await db.insert(taskProducts).values(seedTaskProducts).onDuplicateKeyUpdate({
    set: {
      title: sql`values(title)`,
      taskType: sql`values(task_type)`,
      basePriceCents: sql`values(base_price_cents)`,
      listingStatus: sql`values(listing_status)`
    }
  });

  await db.insert(fulfillmentOrders).values(seedOrderSnapshots.map((snapshot) => ({
    orderId: snapshot.orderId,
    orderNo: snapshot.orderNo,
    employerId: snapshot.employerId,
    ownerId: snapshot.ownerId,
    digitalWorkerId: snapshot.digitalWorkerId,
    externalRunId: snapshot.externalRunId,
    taskProductId: snapshot.taskProductId,
    amountInCents: snapshot.amountInCents,
    orderStatus: snapshot.orderStatus,
    paymentStatus: snapshot.paymentStatus,
    workOrderStatus: snapshot.workOrderStatus,
    qualityCheckStatus: snapshot.qualityCheckStatus,
    refundStatus: snapshot.refundStatus,
    aftersalesStatus: snapshot.aftersalesStatus,
    settlementStatus: snapshot.settlementStatus,
    snapshot
  }))).onDuplicateKeyUpdate({
    set: {
      orderStatus: sql`values(order_status)`,
      paymentStatus: sql`values(payment_status)`,
      workOrderStatus: sql`values(work_order_status)`,
      snapshot: sql`values(snapshot)`
    }
  });

  await db.insert(dispatchExecutions).values(seedDispatchExecutions).onDuplicateKeyUpdate({
    set: {
      taskToken: sql`values(task_token)`,
      externalRunId: sql`values(external_run_id)`,
      deadlineAt: sql`values(deadline_at)`
    }
  });

  await db.insert(paymentRecords).values(seedPaymentRecords).onDuplicateKeyUpdate({
    set: {
      amountInCents: sql`values(amount_in_cents)`,
      status: sql`values(status)`,
      paidAt: sql`values(paid_at)`
    }
  });

  await db.insert(callbackReceipts).values(seedCallbackReceipts).onDuplicateKeyUpdate({
    set: {
      payload: sql`values(payload)`,
      status: sql`values(status)`,
      failureReason: sql`values(failure_reason)`,
      appliedAt: sql`values(applied_at)`
    }
  });

  await db.insert(refundCases).values(seedRefundCases).onDuplicateKeyUpdate({
    set: {
      requestedAmountCents: sql`values(requested_amount_cents)`,
      approvedAmountCents: sql`values(approved_amount_cents)`,
      status: sql`values(status)`,
      reason: sql`values(reason)`,
      evidence: sql`values(evidence)`
    }
  });

  await db.insert(settlementRecords).values(seedSettlementRecords).onDuplicateKeyUpdate({
    set: {
      grossAmountCents: sql`values(gross_amount_cents)`,
      refundAmountCents: sql`values(refund_amount_cents)`,
      platformFeeCents: sql`values(platform_fee_cents)`,
      ownerIncomeCents: sql`values(owner_income_cents)`,
      status: sql`values(status)`,
      blockedReason: sql`values(blocked_reason)`,
      settledAt: sql`values(settled_at)`
    }
  });

  await db.insert(auditLogEntries).values(seedAuditLogEntries).onDuplicateKeyUpdate({
    set: {
      action: sql`values(action)`,
      reason: sql`values(reason)`
    }
  });

  await pool.end();
}

void main();
