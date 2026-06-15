# Remaining Launch Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the remaining launch blockers after the current stability hardening: persistent idempotency, callback conflict semantics, full API/page failure containment, real agent-platform integration gates, and operational launch checks.

**Architecture:** Keep the current Next.js App Router, Drizzle, mysql2, and shared package structure. Complete the missing reliability primitives first, then apply them to remaining API/page surfaces, then close adapter-specific launch gates with repeatable smoke tests.

**Tech Stack:** Next.js App Router, TypeScript, Drizzle ORM, MySQL, mysql2, Node `assert` tests with `tsx`, shell/curl smoke checks.

---

## Product Priority

| Priority | Product Meaning | Release Decision |
| --- | --- | --- |
| P0 | Users can duplicate money/order/action writes, see raw failures, or platform cannot prove integration works | Must finish before external beta traffic |
| P1 | Users can operate, but experience degrades under DB/provider incidents or platform onboarding remains manual-heavy | Finish before paid pilot expansion |
| P2 | Improves efficiency, analytics, and long-term operations | Can follow after controlled beta |

## Role Allocation

| Role Agent | Scope | Primary Deliverable |
| --- | --- | --- |
| 产品经理 Agent | Acceptance criteria, release gates, wording, priority control | This plan, go/no-go checklist, role sequencing |
| 技术总监 Agent | Architecture review and merge sequencing | Confirms P0 tasks do not conflict and validates final readiness |
| 后端基础设施 Agent | DB-backed idempotency, API error sweep, auth/database failure semantics | Shared services and route coverage |
| 履约交易 Agent | Checkout, dispatch, callback, payment/order/action idempotency | No duplicated order/payment/work-order/action under retries |
| 前端体验 Agent | DB-dependent page degraded states and stale/fallback content labels | No raw failure pages; users see stable recovery UI |
| Agent 接入 Agent | Coze/百炼/Dify/FastGPT/n8n/Gateway adapter launch gates | Adapter matrix, request/callback contracts, test dispatch coverage |
| 测试 Agent | Regression, smoke, repeated retry, build checks | Automated and manual evidence for go/no-go |
| 运维 Agent | Migration, health, logging, alerting, rollback | Launch runbook and production checks |

## Execution Order

1. P0-A DB-backed idempotency store.
2. P0-B callback payload conflict semantics.
3. P0-C all API routes behind unified error boundary.
4. P0-D DB-dependent pages get degraded or fallback states.
5. P0-E launch smoke checklist and migration/runbook.
6. P1-A real platform adapter gates for Coze、百炼、Dify、FastGPT、n8n、Gateway.
7. P1-B cached market snapshot and operational monitoring.

---

### Task 1: DB-Backed Idempotency Store

**Assigned Role:** 后端基础设施 Agent  
**Product Priority:** P0  
**User Risk:** Repeated clicks, browser retries, server restarts, or multi-instance deployment can create duplicate orders/payments/dispatches because current route stores are in memory.

**Files:**
- Modify: `apps/web/src/services/api/idempotency.ts`
- Create: `apps/web/src/services/api/idempotency-db-store.ts`
- Create: `apps/web/src/services/api/idempotency-db-store.test.ts`
- Modify: `apps/web/src/app/api/checkout/orders/route.ts`
- Modify: `apps/web/src/app/api/tasks/dispatch/route.ts`
- Modify if applicable: `apps/web/src/app/api/checkout/payments/[paymentId]/confirm/route.ts`
- Modify if applicable: `apps/web/src/app/api/orders/[orderId]/actions/route.ts`
- Modify if applicable: `apps/web/src/app/api/studio/orders/[orderId]/actions/route.ts`
- Modify if applicable: `apps/web/src/app/api/admin/orders/[orderId]/actions/route.ts`
- Verify existing migration: `apps/web/drizzle/0003_idempotency_keys.sql`
- Verify existing schema: `apps/web/src/db/schema.ts`

- [ ] **Step 1: Write DB store tests**

Create `apps/web/src/services/api/idempotency-db-store.test.ts` with a fake Drizzle-like DB that supports:
- first insert succeeds;
- duplicate key returns existing row;
- same key + different hash returns conflict through `runIdempotentRequest`;
- expired records are ignored;
- 5xx responses are not stored.

Use this minimum test shape:

```ts
import assert from "node:assert/strict";
import { NextResponse } from "next/server";
import { createDatabaseIdempotencyStore } from "./idempotency-db-store";
import { runIdempotentRequest } from "./idempotency";

async function main() {
  const fakeDb = createFakeIdempotencyDb();
  const store = createDatabaseIdempotencyStore(fakeDb as any);

  const first = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: "hash-a",
    execute: async () => NextResponse.json({ ok: true, orderId: "order-001" }, { status: 200 })
  });
  assert.equal(first.status, 200);

  const replay = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: "hash-a",
    execute: async () => NextResponse.json({ ok: true, orderId: "order-002" }, { status: 200 })
  });
  assert.deepEqual(await replay.json(), { ok: true, orderId: "order-001" });

  const conflict = await runIdempotentRequest({
    store,
    scope: "checkout:create-order",
    idempotencyKey: "key-001",
    requestHash: "hash-b",
    execute: async () => NextResponse.json({ ok: true }, { status: 200 })
  });
  assert.equal(conflict.status, 409);
}

void main();
```

- [ ] **Step 2: Implement `createDatabaseIdempotencyStore`**

Create `apps/web/src/services/api/idempotency-db-store.ts` exporting:

```ts
import { and, eq, gt } from "drizzle-orm";
import { idempotencyKeys } from "../../db/schema";
import type { IdempotencyStore, StoredIdempotencyResult } from "./idempotency";

export function createDatabaseIdempotencyStore(db: any): IdempotencyStore {
  return {
    async get(scope, idempotencyKey) {
      const rows = await db.select({
        scope: idempotencyKeys.scope,
        idempotencyKey: idempotencyKeys.idempotencyKey,
        requestHash: idempotencyKeys.requestHash,
        responseBody: idempotencyKeys.responseBody,
        statusCode: idempotencyKeys.statusCode,
        expiresAt: idempotencyKeys.expiresAt
      })
        .from(idempotencyKeys)
        .where(and(
          eq(idempotencyKeys.scope, scope),
          eq(idempotencyKeys.idempotencyKey, idempotencyKey),
          gt(idempotencyKeys.expiresAt, new Date())
        ))
        .limit(1);
      const row = rows[0];
      return row ? mapRow(row) : null;
    },
    async set(record) {
      await db.insert(idempotencyKeys)
        .values({
          scope: record.scope,
          idempotencyKey: record.idempotencyKey,
          requestHash: record.requestHash,
          responseBody: record.responseBody,
          statusCode: record.statusCode,
          expiresAt: record.expiresAt
        })
        .onDuplicateKeyUpdate({
          set: {
            requestHash: record.requestHash,
            responseBody: record.responseBody,
            statusCode: record.statusCode,
            expiresAt: record.expiresAt
          }
        });
    }
  };
}

function mapRow(row: any): StoredIdempotencyResult {
  return {
    scope: String(row.scope),
    idempotencyKey: String(row.idempotencyKey),
    requestHash: String(row.requestHash),
    responseBody: row.responseBody,
    statusCode: Number(row.statusCode),
    expiresAt: new Date(row.expiresAt)
  };
}
```

- [ ] **Step 3: Replace route-level in-memory stores for write routes**

For `checkout/orders` and `tasks/dispatch`, replace `createInMemoryIdempotencyStore()` with a store factory that uses `createDatabaseIdempotencyStore(getSharedDrizzleDb())` when `DATABASE_URL` exists, and keeps in-memory only for local no-DB tests.

Expected route pattern:

```ts
const idempotencyStore = process.env.DATABASE_URL
  ? createDatabaseIdempotencyStore(getSharedDrizzleDb())
  : createInMemoryIdempotencyStore();
```

- [ ] **Step 4: Add idempotency to remaining write APIs**

Apply the same mechanism to:
- payment confirm: scope `checkout:confirm-payment`;
- user order actions: scope `orders:user-action`;
- studio owner order actions: scope `orders:owner-action`;
- admin order actions: scope `orders:admin-action`.

Hash must include actor user id, route id, action name, and request payload. Different payload under same key must return `409 IDEMPOTENCY_CONFLICT`.

- [ ] **Step 5: Verify**

Run:

```bash
pnpm --dir apps/web exec tsx src/services/api/idempotency.test.ts
pnpm --dir apps/web exec tsx src/services/api/idempotency-db-store.test.ts
pnpm --dir apps/web exec tsx src/app/api/checkout/orders/route.test.ts
pnpm --dir apps/web exec tsx src/app/api/tasks/dispatch/route.test.ts
pnpm --dir apps/web build
```

**Acceptance:**
- Same idempotency key + same body returns same result after route module reload.
- Same key + different body returns 409.
- 5xx is not cached.
- Multi-instance deployment can replay idempotency records from MySQL.

---

### Task 2: Callback Payload Conflict Semantics

**Assigned Role:** 履约交易 Agent  
**Product Priority:** P0  
**User Risk:** A provider can send same `callbackId` with different payload; current replay path confirms success without proving the payload matches the first receipt.

**Files:**
- Modify: `apps/web/src/db/schema.ts`
- Create: `apps/web/drizzle/0005_callback_receipt_hash.sql`
- Modify: `apps/web/src/services/fulfillment/fulfillment-repositories.ts`
- Modify: `apps/web/src/services/fulfillment/drizzle-fulfillment-repositories.ts`
- Modify: `apps/web/src/services/fulfillment/file-fulfillment-repositories.ts`
- Modify: `apps/web/src/services/fulfillment/dispatch-orchestrator.ts`
- Modify: `apps/web/src/services/fulfillment/dispatch-orchestrator.test.ts`
- Modify: `apps/web/src/app/api/agent-callbacks/route.test.ts`

- [ ] **Step 1: Add payload hash to callback receipts**

Migration:

```sql
ALTER TABLE `callback_receipts`
  ADD COLUMN `payload_hash` varchar(64);
```

Schema addition:

```ts
payloadHash: varchar("payload_hash", { length: 64 })
```

- [ ] **Step 2: Extend callback repository contract**

Change callback receipt record type to include:

```ts
payloadHash?: string | null;
```

Add repository method:

```ts
getReceipt(orderId: string, callbackId: string): Promise<CallbackReceiptRecord | null>;
```

- [ ] **Step 3: Hash normalized callback payload**

In `dispatch-orchestrator.ts`, compute:

```ts
const payloadHash = hashRequestBody(input.payload);
```

Use the existing stable hash helper from `apps/web/src/services/api/idempotency.ts`.

- [ ] **Step 4: Return conflict on same callback ID with different payload**

Before returning replay success:

```ts
const existing = await repositories.callbacks.getReceipt(input.orderId, input.callbackId);
if (existing) {
  if (existing.payloadHash && existing.payloadHash !== payloadHash) {
    return { ok: false, reason: "Callback payload conflict", category: "idempotency_conflict" };
  }
  return { ok: true, order };
}
```

- [ ] **Step 5: Add route and orchestrator tests**

Test cases:
- same `callbackId` + same payload returns 200 and receipt count remains 1;
- same `callbackId` + different payload returns 409 or route-level 400 with stable category `idempotency_conflict`;
- conflict response does not include `taskToken`, callback raw body, SQL, or adapter secrets.

- [ ] **Step 6: Verify**

Run:

```bash
pnpm --dir apps/web exec tsx src/services/fulfillment/dispatch-orchestrator.test.ts
pnpm --dir apps/web exec tsx src/app/api/agent-callbacks/route.test.ts
pnpm --dir apps/web build
```

**Acceptance:**
- Callback replay is safe.
- Callback tampering under same id is visible and actionable.
- No duplicate callback receipt rows are created.

---

### Task 3: Full API Error Boundary Sweep

**Assigned Role:** 后端基础设施 Agent  
**Product Priority:** P0  
**User Risk:** Remaining routes can still leak raw DB errors or convert service failures into misleading business errors.

**Files:**
- Modify remaining unwrapped route handlers under `apps/web/src/app/api/**/route.ts`
- Test existing route tests under `apps/web/src/app/api/**/route.test.ts`
- Create: `apps/web/src/services/api/api-route-coverage.test.ts`

Current unwrapped candidates from code scan:
- `apps/web/src/app/api/orders/[orderId]/route.ts`
- `apps/web/src/app/api/orders/[orderId]/actions/route.ts`
- `apps/web/src/app/api/orders/[orderId]/requirements/route.ts`
- `apps/web/src/app/api/checkout/payments/[paymentId]/confirm/route.ts`
- `apps/web/src/app/api/admin/orders/route.ts`
- `apps/web/src/app/api/admin/beta-applications/route.ts`
- `apps/web/src/app/api/admin/beta-applications/[applicationId]/actions/route.ts`
- `apps/web/src/app/api/auth/session/route.ts`
- `apps/web/src/app/api/studio/orders/[orderId]/actions/route.ts`

- [ ] **Step 1: Add static route coverage test**

Create `apps/web/src/services/api/api-route-coverage.test.ts`:

```ts
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

async function main() {
  const routeFiles = await findRouteFiles(join(process.cwd(), "src/app/api"));
  const uncovered: string[] = [];
  for (const file of routeFiles) {
    const source = await readFile(file, "utf8");
    if (source.includes("export const POST") && !source.includes("withApiErrorBoundary")) {
      uncovered.push(file.replace(process.cwd() + "/", ""));
    }
  }
  assert.deepEqual(uncovered, []);
}

async function findRouteFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return findRouteFiles(path);
    return entry.name === "route.ts" ? [path] : [];
  }));
  return files.flat();
}

void main();
```

- [ ] **Step 2: Wrap remaining routes**

For every unwrapped mutating route, use:

```ts
async function postHandler(request: Request, context: RouteContext) {
  // existing logic
}

export const POST = withApiErrorBoundary<RouteContext>(postHandler);
```

For GET routes that read DB and can throw, use:

```ts
async function getHandler(request: Request, context: RouteContext) {
  // existing logic
}

export const GET = withApiErrorBoundary<RouteContext>(getHandler);
```

- [ ] **Step 3: Ensure dynamic route context remains Next-compatible**

Use:

```ts
type RouteContext = {
  params: Promise<{ orderId: string }>;
};
```

Then:

```ts
const { orderId } = await context.params;
```

- [ ] **Step 4: Verify**

Run:

```bash
pnpm --dir apps/web exec tsx src/services/api/api-error.test.ts
pnpm --dir apps/web exec tsx src/services/api/api-route-coverage.test.ts
pnpm --dir apps/web build
```

**Acceptance:**
- Every API route that can throw has stable `ok:false/error/requestId`.
- No raw `Failed query` can reach client responses.
- Auth directory DB failure returns 503 on APIs, not misleading 401.

---

### Task 4: DB-Dependent Page Degraded States

**Assigned Role:** 前端体验 Agent  
**Product Priority:** P0  
**User Risk:** DB incidents can still blank or stall pages outside `/talent` and `/studio/agents`.

**Files:**
- Modify: `apps/web/src/app/admin/page.tsx`
- Modify: `apps/web/src/app/admin/audits/page.tsx`
- Modify: `apps/web/src/app/admin/orders/[orderId]/page.tsx`
- Modify: `apps/web/src/app/admin/refunds/page.tsx`
- Modify: `apps/web/src/app/studio/page.tsx`
- Modify: `apps/web/src/app/studio/orders/[orderId]/page.tsx`
- Modify: `apps/web/src/app/tasks/page.tsx`
- Modify: `apps/web/src/app/tasks/[orderId]/page.tsx`
- Modify if needed: `apps/web/src/app/checkout/page.tsx`
- Reuse: `apps/web/src/components/ServiceDegradedState.tsx`

- [ ] **Step 1: Wrap DB reads per page**

Pattern:

```tsx
let summary;
try {
  summary = await getOwnerWorkbenchSummary(currentUser.ownerId ?? "");
} catch {
  return (
    <ServiceDegradedState
      title="经营台暂时不可用"
      description="订单和结算数据当前无法加载，稍后重试即可恢复。"
      retryHref="/studio"
    />
  );
}
```

- [ ] **Step 2: Use page-specific copy**

Copy requirements:
- admin list: “运营后台暂时不可用”
- order detail: “订单详情暂时不可用”
- studio home: “经营台暂时不可用”
- tasks list: “我的任务暂时不可用”
- checkout: if fallback products available, show fallback; if no products, show degraded state.

- [ ] **Step 3: Add page smoke script**

Create `apps/web/src/services/readiness/page-smoke-checklist.md` with URLs:

```md
/talent
/checkout
/tasks
/studio
/studio/agents
/admin
/admin/audits
/admin/refunds
```

For each URL, smoke acceptance:
- returns 200, 302 to login, or stable degraded page;
- does not include `Failed query`;
- does not include `mysql://`;
- does not include `password_hash`;
- does not include raw stack traces.

- [ ] **Step 4: Verify**

Run:

```bash
pnpm --dir apps/web build
```

Manual smoke with local dev server:

```bash
curl --max-time 12 -sS http://localhost:3000/talent
curl --max-time 12 -sS http://localhost:3000/checkout
curl --max-time 12 -sS http://localhost:3000/studio/agents
```

**Acceptance:**
- No user-facing DB page leaks SQL or stalls beyond 12 seconds.
- Degraded copy gives retry path and stable user explanation.

---

### Task 5: Real Agent Platform Adapter Gates

**Assigned Role:** Agent 接入 Agent  
**Product Priority:** P1 for broad platform list, P0 for any platform claimed as “can onboard now”  
**User Risk:** Product copy can imply Coze、百炼、Dify、FastGPT 等 are directly integrated when current stable path is HTTP/n8n/bridge/gateway.

**Files:**
- Modify: `packages/shared/src/contracts/agent-adapter.ts`
- Modify: `packages/shared/src/services/adapter-config-contract.ts`
- Modify: `packages/shared/src/services/adapter-service.ts`
- Modify: `packages/shared/src/services/callback-normalizer.ts`
- Modify: `packages/shared/src/services/callback-normalizer.test.ts`
- Modify: `apps/web/src/services/fulfillment/agent-adapter-test-service.ts`
- Modify: `apps/web/src/app/docs/integrations/page.tsx`
- Modify: `apps/web/src/app/studio/agents/OwnerWorkerListingForm.tsx`

- [ ] **Step 1: Define adapter status taxonomy**

Add product-facing statuses:

```ts
export type PlatformAdapterLaunchStatus =
  | "direct_live"
  | "bridge_live"
  | "gateway_live"
  | "manual_review_required";
```

Product meaning:
- `direct_live`: platform has real request + callback adapter and automated test.
- `bridge_live`: platform can be used through HTTP/n8n bridge and automated test validates the bridge endpoint.
- `gateway_live`: Local Agent Gateway can dispatch and callback with signed payload.
- `manual_review_required`: listed only as planned/assisted onboarding, not self-serve.

- [ ] **Step 2: Map current platforms honestly**

Initial matrix:

```ts
const launchMatrix = {
  generic_http: "direct_live",
  webhook_n8n: "direct_live",
  n8n_webhook: "direct_live",
  coze_workflow: "bridge_live",
  dify_app: "bridge_live",
  dify_workflow: "bridge_live",
  bailian_app: "bridge_live",
  fastgpt_app: "bridge_live",
  coze_bot: "manual_review_required",
  custom_adapter: "manual_review_required"
} as const;
```

- [ ] **Step 3: Update docs and owner listing form**

Rules:
- Do not say “主流平台都可以直接接入”.
- Say “HTTP/n8n 可直接联调；Coze、百炼、Dify、FastGPT 通过桥接服务或 Gateway 接入，需完成测试派单和回调验收后上架.”
- Listing form must show what test is required for each mode.

- [ ] **Step 4: Add adapter tests**

Tests must cover:
- HTTP dispatch request creation.
- n8n webhook request creation.
- Coze bridge config creates bridge dispatch request, not fake direct Coze call unless actual API contract is implemented.
- Dify bridge config creates bridge dispatch request.
- callback normalizer supports n8n、Coze、Dify payloads already covered and must not expose secrets.

- [ ] **Step 5: Verify**

Run:

```bash
pnpm --dir packages/shared build
pnpm --dir apps/web exec tsx src/services/fulfillment/agent-adapter-test-service.test.ts
pnpm --dir apps/web build
```

**Acceptance:**
- Product UI distinguishes direct, bridge, gateway, manual review.
- No platform is described as production-ready without an automated test path.

---

### Task 6: Launch Runbook, Smoke Script, And Migration Gate

**Assigned Role:** 运维 Agent + 测试 Agent  
**Product Priority:** P0  
**User Risk:** Fixes exist in code but production deploy can miss migration, health checks, or smoke validation.

**Files:**
- Create: `docs/launch/2026-06-beta-launch-runbook.md`
- Create: `apps/web/scripts/smoke-launch.mjs`
- Modify: `apps/web/package.json`
- Modify: `docs/superpowers/plans/2026-06-01-production-stability-hardening.md` to link the new runbook.

- [ ] **Step 1: Create launch runbook**

Runbook sections:
- Required migrations: `0003_idempotency_keys.sql`, `0004_dispatch_outbox_columns.sql`, `0005_callback_receipt_hash.sql`.
- Required health check: `/api/health/database`.
- Required page smoke: `/talent`, `/checkout`, `/studio/agents`, `/admin`.
- Required API smoke: checkout idempotent replay, dispatch idempotent replay, callback replay.
- Rollback rule: if health returns 503 for 3 consecutive checks after deploy, stop external traffic and rollback release.

- [ ] **Step 2: Create smoke script**

`apps/web/scripts/smoke-launch.mjs` should:
- accept `BASE_URL`;
- fetch `/api/health/database`;
- fetch public pages;
- scan response text for forbidden strings:

```js
const forbidden = ["Failed query", "mysql://", "DATABASE_URL", "password_hash", "adapterConfig", "taskToken", "secretRef"];
```

- exit `1` on any failure.

- [ ] **Step 3: Add npm script**

Modify `apps/web/package.json`:

```json
{
  "scripts": {
    "smoke:launch": "node scripts/smoke-launch.mjs"
  }
}
```

- [ ] **Step 4: Verify**

Run:

```bash
BASE_URL=http://localhost:3000 pnpm --dir apps/web smoke:launch
pnpm --dir apps/web build
```

**Acceptance:**
- A non-engineer can follow runbook to decide go/no-go.
- Smoke script catches raw SQL, secret leakage, and dead health endpoint.

---

### Task 7: Cached Market Snapshot

**Assigned Role:** 前端体验 Agent + 后端基础设施 Agent  
**Product Priority:** P1  
**User Risk:** Current `/talent` fallback can show seed/stored data; better product behavior is “last known good marketplace snapshot” with freshness label.

**Files:**
- Create: `apps/web/src/services/fulfillment/market-snapshot-cache.ts`
- Create: `apps/web/src/services/fulfillment/market-snapshot-cache.test.ts`
- Modify: `apps/web/src/services/fulfillment/market-task-product-read-model.ts`
- Modify: `apps/web/src/app/talent/page.tsx`
- Modify: `apps/web/src/app/checkout/page.tsx`

- [ ] **Step 1: Store last known good market snapshot**

Define:

```ts
export interface MarketSnapshot<T> {
  data: T;
  capturedAt: string;
  source: "database" | "cache" | "seed";
}
```

- [ ] **Step 2: Use cache before seed fallback**

Fallback order:
1. live DB data;
2. last known good snapshot less than 24 hours old;
3. seed/stored local fallback;
4. degraded state if all fail.

- [ ] **Step 3: Add freshness label**

On `/talent`, if source is cache or seed, show small neutral text:

```tsx
<span className="market-freshness">当前展示备用服务目录，提交前会再次校验可用性。</span>
```

- [ ] **Step 4: Verify**

Run:

```bash
pnpm --dir apps/web exec tsx src/services/fulfillment/market-snapshot-cache.test.ts
pnpm --dir apps/web exec tsx src/services/fulfillment/market-task-product-read-model.test.ts
pnpm --dir apps/web build
```

**Acceptance:**
- Market pages stay usable under DB incident.
- User is not misled that cached/seed listings are guaranteed live.
- Checkout still re-validates listing availability before order creation.

---

## Go/No-Go Checklist

External beta can open only when all P0 checks pass:

- [ ] DB-backed idempotency works after process restart.
- [ ] Same write request replay returns same result; different payload returns 409.
- [ ] Callback same id + different payload is detected as conflict.
- [ ] Every API route has stable error envelope or explicit safe response.
- [ ] DB-dependent pages return 200/302/degraded within 12 seconds.
- [ ] Health check returns within 3 seconds in healthy state and within configured timeout in failure state.
- [ ] Launch smoke script passes against local and beta environment.
- [ ] Migration runbook has been executed and confirmed.

## Product Manager Acceptance Summary

The product is not “fully ready for broad self-serve platform integration” until P0 and Task 5 are completed. After P0, the marketplace can support controlled beta traffic for HTTP/n8n/Gateway-style integrations. Coze、百炼、Dify、FastGPT should remain described as bridge/gateway-supported until each has direct adapter tests and callback normalization verified.

