import { strict as assert } from "node:assert";
import {
  clearMarketTaskProductSnapshotCacheForTests,
  listMarketTaskProductCatalog,
  listMarketTaskProducts
} from "./market-task-product-read-model";

async function main(): Promise<void> {
  await clearMarketTaskProductSnapshotCacheForTests();

  const products = await listMarketTaskProducts();
  const productIds = products.map((product) => product.taskProductId);

  assert.ok(productIds.includes("product-detail-copy"));
  assert.ok(productIds.includes("product-redbook-note"));
  assert.ok(productIds.includes("product-sales-script"));
  assert.ok(productIds.includes("product-proposal"));
  assert.ok(productIds.includes("product-dw-seed-listed-tested-001"));
  assert.equal(productIds.includes("product-dw-seed-pending-n8n-001"), false);
  assert.equal(productIds.includes("product-dw-seed-adapter-failed-001"), false);

  const listedCustomProduct = products.find((product) => product.taskProductId === "product-dw-seed-listed-tested-001");
  assert.ok(listedCustomProduct);
  assert.equal(listedCustomProduct.workerName, "已测试上线客服数字员工");
  assert.equal(listedCustomProduct.amountInCents, 9999);

  for (const product of products) {
    const serialized = JSON.stringify(product);
    assert.equal(serialized.includes("dispatchUrl"), false);
    assert.equal(serialized.includes("productionWebhookUrl"), false);
    assert.equal(serialized.includes("testWebhookUrl"), false);
    assert.equal(serialized.includes("secretRef"), false);
    assert.equal(serialized.includes("adapterConfig"), false);
    assert.equal(serialized.includes("taskToken"), false);
  }

  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousMarketTimeout = process.env.MARKET_READ_TIMEOUT_MS;
  process.env.DATABASE_URL = "mysql://example.invalid/app";
  process.env.MARKET_READ_TIMEOUT_MS = "250";

  const liveCatalog = await listMarketTaskProductCatalog(createMarketDb({
    workerRows: [{
      digitalWorkerId: "dw-cache-worker-001",
      name: "缓存测试数字员工",
      serviceCategory: "ecommerce_copywriting",
      listingStatus: "listed",
      verificationStatus: "passed",
      adapterConfig: {
        provider: "generic_http",
        testStatus: "passed"
      }
    }],
    productRows: [{
      taskProductId: "product-dw-cache-worker-001",
      title: "缓存测试服务",
      taskType: "ecommerce_copywriting",
      basePriceCents: 8800,
      listingStatus: "listed",
      requirementSchema: {},
      deliverySchema: {}
    }]
  }) as any);
  assert.equal(liveCatalog.source, "database");
  assert.equal(liveCatalog.products[0]?.taskProductId, "product-dw-cache-worker-001");
  assert.ok(liveCatalog.capturedAt);

  const slowDbProducts = await listMarketTaskProducts({
    select() {
      return {
        from() {
          return {
            where() { return this; },
            orderBy() { return this; },
            limit() {
              return new Promise(() => undefined);
            }
          };
        }
      };
    }
  } as any);
  assert.deepEqual(slowDbProducts.map((product) => product.taskProductId), ["product-dw-cache-worker-001"]);

  await clearMarketTaskProductSnapshotCacheForTests();
  const seedFallbackCatalog = await listMarketTaskProductCatalog({
    select() {
      return {
        from() {
          return {
            where() { return this; },
            orderBy() { return this; },
            limit() {
              return new Promise(() => undefined);
            }
          };
        }
      };
    }
  } as any);
  assert.equal(seedFallbackCatalog.source, "seed");
  assert.ok(seedFallbackCatalog.products.some((product) => product.taskProductId === "product-detail-copy"));

  restoreEnvValue("DATABASE_URL", previousDatabaseUrl);
  restoreEnvValue("MARKET_READ_TIMEOUT_MS", previousMarketTimeout);
}

void main();

function restoreEnvValue(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}

function createMarketDb(input: {
  workerRows: Array<Record<string, unknown>>;
  productRows: Array<Record<string, unknown>>;
}) {
  return {
    select(selection: Record<string, unknown>) {
      const isWorkerQuery = Object.hasOwn(selection, "digitalWorkerId");
      return {
        from() {
          return {
            where() { return this; },
            orderBy() { return this; },
            async limit() {
              return isWorkerQuery ? input.workerRows : input.productRows;
            }
          };
        }
      };
    }
  };
}
