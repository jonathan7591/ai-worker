import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createMarketSnapshotCache } from "./market-snapshot-cache";

async function main(): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "market-snapshot-cache-test-"));
  const filePath = join(dir, "snapshot.json");
  try {
    const cache = createMarketSnapshotCache<Array<{ id: string }>>(filePath);
    assert.equal(await cache.get(), null);

    const capturedAt = new Date(Date.now() - 1_000);
    const stored = await cache.set([{ id: "product-001" }], capturedAt);
    assert.equal(stored.source, "database");
    assert.equal(stored.capturedAt, capturedAt.toISOString());

    const replay = await cache.get(1000 * 60 * 60 * 24 * 30);
    assert.equal(replay?.source, "cache");
    assert.deepEqual(replay?.data, [{ id: "product-001" }]);

    const reloadedCache = createMarketSnapshotCache<Array<{ id: string }>>(filePath);
    const reloaded = await reloadedCache.get(1000 * 60 * 60 * 24 * 30);
    assert.equal(reloaded?.source, "cache");
    assert.deepEqual(reloaded?.data, [{ id: "product-001" }]);

    assert.equal(await reloadedCache.get(1), null);

    await cache.clear();
    assert.equal(await cache.get(1000 * 60 * 60 * 24 * 30), null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
