import { strict as assert } from "node:assert";
import { assertCheckoutProductAvailable, type CheckoutProductGateDb } from "./checkout-product-gate";

async function main(): Promise<void> {
  const passed = await assertCheckoutProductAvailable("product-dw-listed-001", createDb([{
    basePriceCents: 8800,
    workerListingStatus: "listed",
    verificationStatus: "passed",
    adapterConfig: { testStatus: "passed" }
  }]));
  assert.deepEqual(passed, { ok: true, amountInCents: 8800 });

  const pending = await assertCheckoutProductAvailable("product-dw-pending-001", createDb([{
    basePriceCents: 8800,
    workerListingStatus: "unlisted",
    verificationStatus: "pending",
    adapterConfig: { testStatus: "untested" }
  }]));
  assert.equal(pending.ok, false);
  assert.equal(pending.status, 409);

  const failedAdapter = await assertCheckoutProductAvailable("product-dw-failed-001", createDb([{
    basePriceCents: 8800,
    workerListingStatus: "listed",
    verificationStatus: "passed",
    adapterConfig: { testStatus: "failed" }
  }]));
  assert.equal(failedAdapter.ok, false);
  assert.equal(failedAdapter.status, 409);

  const missing = await assertCheckoutProductAvailable("product-dw-missing-001", createDb([]));
  assert.equal(missing.ok, false);
  assert.equal(missing.status, 409);
}

function createDb(rows: Array<Record<string, unknown>>): CheckoutProductGateDb {
  return {
    select() {
      return {
        from() {
          return {
            leftJoin() {
              return {
                where() {
                  return {
                    async limit() {
                      return rows;
                    }
                  };
                }
              };
            }
          };
        }
      };
    }
  };
}

void main();
