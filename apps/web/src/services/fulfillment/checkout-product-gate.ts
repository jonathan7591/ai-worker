import { and, eq } from "drizzle-orm";
import { isAdapterTestPassed } from "@ai-worker-market/shared";
import {
  digitalWorkers,
  taskProducts
} from "../../db/schema";
import { getSharedDrizzleDb } from "../../db/mysql";

export type CheckoutProductAvailability =
  | { ok: true; amountInCents: number }
  | { ok: false; status: number; reason: string };

export interface CheckoutProductGateDb {
  select(selection?: Record<string, unknown>): {
    from(table: unknown): {
      leftJoin(table: unknown, condition: unknown): {
        where(condition: unknown): {
          limit(count: number): Promise<Array<Record<string, unknown>>>;
        };
      };
    };
  };
}

const builtInTaskProducts: Record<string, number> = {
  "product-title": 3900,
  "product-detail-copy": 3900,
  "product-redbook-note": 3900,
  "product-sales-script": 2900,
  "product-proposal": 19900
};

let checkoutProductGateDb: CheckoutProductGateDb | undefined;

export async function assertCheckoutProductAvailable(
  taskProductId: string,
  db?: CheckoutProductGateDb
): Promise<CheckoutProductAvailability> {
  if (builtInTaskProducts[taskProductId]) {
    return { ok: true, amountInCents: builtInTaskProducts[taskProductId] };
  }

  if (!taskProductId.startsWith("product-dw-")) {
    return { ok: false, status: 409, reason: "该数字员工服务暂未上架，不能下单。" };
  }

  if (!db && !process.env.DATABASE_URL) {
    return { ok: false, status: 409, reason: "该数字员工服务暂未上架，不能下单。" };
  }

  const digitalWorkerId = taskProductId.slice("product-".length);
  const queryDb = db ?? getCheckoutProductGateDb();
  const rows = await queryDb.select({
    taskProductId: taskProducts.taskProductId,
    basePriceCents: taskProducts.basePriceCents,
    productListingStatus: taskProducts.listingStatus,
    workerListingStatus: digitalWorkers.listingStatus,
    verificationStatus: digitalWorkers.verificationStatus,
    adapterConfig: digitalWorkers.adapterConfig
  })
    .from(taskProducts)
    .leftJoin(digitalWorkers, eq(digitalWorkers.digitalWorkerId, digitalWorkerId))
    .where(and(
      eq(taskProducts.taskProductId, taskProductId),
      eq(taskProducts.listingStatus, "listed")
    ))
    .limit(1);

  const row = rows[0];
  if (!row) return { ok: false, status: 409, reason: "该数字员工服务暂未上架，不能下单。" };
  if (row.workerListingStatus !== "listed" || row.verificationStatus !== "passed" || !isAdapterTestPassed(row.adapterConfig)) {
    return { ok: false, status: 409, reason: "该数字员工服务暂未上架，不能下单。" };
  }

  return {
    ok: true,
    amountInCents: normalizeAmount(row.basePriceCents)
  };
}

export function getBuiltInTaskProductAmount(taskProductId: string): number | undefined {
  return builtInTaskProducts[taskProductId];
}

function normalizeAmount(value: unknown): number {
  const amount = Number(value);
  return Number.isInteger(amount) && amount > 0 ? amount : 3900;
}

function getCheckoutProductGateDb(): CheckoutProductGateDb {
  if (!checkoutProductGateDb) {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required for checkout product gate.");
    }
    checkoutProductGateDb = getSharedDrizzleDb<CheckoutProductGateDb>();
  }
  return checkoutProductGateDb;
}
