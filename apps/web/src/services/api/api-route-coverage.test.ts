import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const allowedDirectHandlers = new Set([
  "src/app/api/health/database/route.ts"
]);

async function main(): Promise<void> {
  const apiDir = join(process.cwd(), "src/app/api");
  const routeFiles = await findRouteFiles(apiDir);
  const uncovered: string[] = [];

  for (const file of routeFiles) {
    const source = await readFile(file, "utf8");
    const relativeFile = relative(process.cwd(), file);
    if (allowedDirectHandlers.has(relativeFile)) continue;
    if (!exportsHttpHandler(source)) continue;
    if (!source.includes("withApiErrorBoundary")) uncovered.push(relativeFile);
  }

  assert.deepEqual(uncovered, []);
}

async function findRouteFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return findRouteFiles(path);
    return entry.isFile() && entry.name === "route.ts" ? [path] : [];
  }));
  return files.flat();
}

function exportsHttpHandler(source: string): boolean {
  return /export\s+(async\s+function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/.test(source);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
