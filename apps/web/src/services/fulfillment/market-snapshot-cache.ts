import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

export type MarketSnapshotSource = "database" | "cache" | "seed";

export interface MarketSnapshot<T> {
  data: T;
  capturedAt: string;
  source: MarketSnapshotSource;
}

export interface MarketSnapshotCache<T> {
  get(maxAgeMs?: number): Promise<MarketSnapshot<T> | null>;
  set(data: T, capturedAt?: Date): Promise<MarketSnapshot<T>>;
  clear(): Promise<void>;
}

const defaultMaxAgeMs = 1000 * 60 * 60 * 24;
let memorySnapshot: MarketSnapshot<unknown> | null = null;

export function createMarketSnapshotCache<T>(
  filePath = getMarketSnapshotCachePath()
): MarketSnapshotCache<T> {
  return {
    async get(maxAgeMs = defaultMaxAgeMs) {
      const memory = getFreshSnapshot(memorySnapshot as MarketSnapshot<T> | null, maxAgeMs);
      if (memory) {
        return { ...memory, source: "cache" };
      }

      try {
        const parsed = JSON.parse(await readFile(filePath, "utf8")) as MarketSnapshot<T>;
        const snapshot = getFreshSnapshot(parsed, maxAgeMs);
        if (!snapshot) return null;
        memorySnapshot = snapshot as MarketSnapshot<unknown>;
        return { ...snapshot, source: "cache" };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    async set(data, capturedAt = new Date()) {
      const snapshot: MarketSnapshot<T> = {
        data,
        capturedAt: capturedAt.toISOString(),
        source: "database"
      };
      memorySnapshot = snapshot as MarketSnapshot<unknown>;
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, JSON.stringify(snapshot), "utf8");
      return snapshot;
    },
    async clear() {
      memorySnapshot = null;
      await rm(filePath, { force: true });
    }
  };
}

export function getMarketSnapshotCachePath(): string {
  return process.env.MARKET_SNAPSHOT_CACHE_PATH
    ?? join(tmpdir(), "ai-worker-market", "market-snapshot-cache.json");
}

function getFreshSnapshot<T>(
  snapshot: MarketSnapshot<T> | null,
  maxAgeMs: number
): MarketSnapshot<T> | null {
  if (!snapshot) return null;
  const capturedAt = Date.parse(snapshot.capturedAt);
  if (!Number.isFinite(capturedAt)) return null;
  if (Date.now() - capturedAt > maxAgeMs) return null;
  return snapshot;
}
