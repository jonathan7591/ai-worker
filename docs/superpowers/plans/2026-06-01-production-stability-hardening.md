# Production Stability Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the remaining launch-blocking stability risks after the MySQL shared-pool fix: sustained database outages, write retries, inconsistent API errors, and weak observability.

**Architecture:** Keep the existing Next.js + Drizzle + mysql2 stack. Add small shared infrastructure modules first, then apply them to high-risk write/read routes in phases so each task is testable and rollbackable.

**Tech Stack:** Next.js App Router, TypeScript, Drizzle ORM, mysql2, Node `assert` tests with `tsx`.

---

## Role Allocation

| Role Agent | Owner Scope | Output |
| --- | --- | --- |
| 技术总监 Agent | Architecture, sequencing, code review, final go/no-go | Approves each task after tests and page/API smoke checks |
| 后端基础设施 Agent | Shared DB health, API error envelope, request id, logging | Reusable modules under `apps/web/src/services` and API health route |
| 履约交易 Agent | Idempotency for checkout, dispatch, owner/admin actions, callbacks | Write APIs become retry-safe without duplicate orders/actions |
| 前端体验 Agent | Degraded states for admin/studio/market pages | Users see recoverable empty/error states instead of raw failures |
| 测试 Agent | Regression, stress, and browser smoke tests | Test matrix, repeated requests, build verification |
| 产品经理 Agent | Priority and acceptance criteria | Confirms copy, failure-state behavior, and launch readiness checklist |

## Execution Order

1. **P0-A: Database health and observability**
2. **P0-B: Unified API error envelope**
3. **P0-C: Idempotency for money/order/action writes**
4. **P1-A: Page-level degraded states**
5. **P1-B: Launch readiness checklist and smoke script**

P0 must finish before real external beta traffic. P1 can run in parallel after P0-B because it mostly affects UX and release operations.

---

### Task 1: Database Health And Diagnostics

**Assigned Role:** 后端基础设施 Agent

**Files:**
- Create: `apps/web/src/services/readiness/database-health.ts`
- Create: `apps/web/src/services/readiness/database-health.test.ts`
- Create: `apps/web/src/app/api/health/database/route.ts`
- Create: `apps/web/src/app/api/health/database/route.test.ts`
- Modify: `apps/web/src/db/mysql.ts`

- [ ] **Step 1: Write failing tests for health classification**

Create `apps/web/src/services/readiness/database-health.test.ts` with cases:

```ts
import assert from "node:assert/strict";
import { checkDatabaseHealth, classifyDatabaseHealth } from "./database-health";

assert.equal(classifyDatabaseHealth({ ok: true, latencyMs: 35 }).status, "ok");
assert.equal(classifyDatabaseHealth({ ok: true, latencyMs: 1500 }).status, "degraded");
assert.equal(classifyDatabaseHealth({ ok: false, errorCode: "ECONNRESET" }).status, "down");

const healthy = await checkDatabaseHealth({
  query: async () => [[{ ok: 1 }], []]
} as any);
assert.equal(healthy.status, "ok");

const down = await checkDatabaseHealth({
  query: async () => {
    const error = new Error("connection lost") as Error & { code: string };
    error.code = "ECONNRESET";
    throw error;
  }
} as any);
assert.equal(down.status, "down");
assert.equal(down.errorCode, "ECONNRESET");
```

- [ ] **Step 2: Run test and verify red**

Run:

```bash
pnpm --dir apps/web exec tsx src/services/readiness/database-health.test.ts
```

Expected: fails because `database-health.ts` does not exist.

- [ ] **Step 3: Implement health module**

Create `apps/web/src/services/readiness/database-health.ts` exporting:

```ts
export type DatabaseHealthStatus = "ok" | "degraded" | "down";

export interface DatabaseHealthResult {
  status: DatabaseHealthStatus;
  latencyMs: number;
  checkedAt: string;
  errorCode?: string;
  message?: string;
}

export function classifyDatabaseHealth(input: {
  ok: boolean;
  latencyMs?: number;
  errorCode?: string;
  message?: string;
}): DatabaseHealthResult;

export async function checkDatabaseHealth(pool = getSharedMysqlPool()): Promise<DatabaseHealthResult>;
```

Rules:
- Run `select 1 as ok`.
- `ok`: query succeeds under 1000 ms.
- `degraded`: query succeeds at or above 1000 ms.
- `down`: query throws.
- Never expose `DATABASE_URL`, SQL text with params, or credentials.

- [ ] **Step 4: Add API route**

Create `apps/web/src/app/api/health/database/route.ts`:
- Calls `checkDatabaseHealth()`.
- Returns HTTP `200` for `ok`.
- Returns HTTP `503` for `degraded` or `down`.
- Response body:

```json
{
  "ok": true,
  "database": {
    "status": "ok",
    "latencyMs": 35,
    "checkedAt": "2026-06-01T00:00:00.000Z"
  }
}
```

- [ ] **Step 5: Add route tests**

Create `apps/web/src/app/api/health/database/route.test.ts` that verifies:
- Healthy response has `ok: true`.
- Down response has `ok: false`, status `503`, and no secret fields.

- [ ] **Step 6: Verify**

Run:

```bash
pnpm --dir apps/web exec tsx src/services/readiness/database-health.test.ts
pnpm --dir apps/web exec tsx src/app/api/health/database/route.test.ts
pnpm --dir apps/web build
```

Acceptance:
- Health route works locally.
- Build passes.
- No secret is emitted in response or logs.

---

### Task 2: Unified API Error Envelope

**Assigned Role:** 后端基础设施 Agent

**Files:**
- Create: `apps/web/src/services/api/api-error.ts`
- Create: `apps/web/src/services/api/api-error.test.ts`
- Modify: high-risk route handlers first:
  - `apps/web/src/app/api/auth/login/route.ts`
  - `apps/web/src/app/api/checkout/orders/route.ts`
  - `apps/web/src/app/api/studio/agents/route.ts`
  - `apps/web/src/app/api/studio/agents/[digitalWorkerId]/actions/route.ts`
  - `apps/web/src/app/api/admin/agents/[digitalWorkerId]/actions/route.ts`
  - `apps/web/src/app/api/admin/orders/[orderId]/actions/route.ts`
  - `apps/web/src/app/api/agent-callbacks/route.ts`

- [ ] **Step 1: Write failing tests**

Create `apps/web/src/services/api/api-error.test.ts`:

```ts
import assert from "node:assert/strict";
import {
  createApiErrorResponse,
  getRequestId,
  normalizeApiError
} from "./api-error";

assert.match(getRequestId(new Request("http://localhost/api")), /^req_/);
assert.equal(getRequestId(new Request("http://localhost/api", {
  headers: { "x-request-id": "req-client-001" }
})), "req-client-001");

const normalized = normalizeApiError(Object.assign(new Error("database failed"), { code: "ECONNRESET" }));
assert.equal(normalized.code, "SERVICE_UNAVAILABLE");
assert.equal(normalized.status, 503);

const response = createApiErrorResponse(new Error("secret database url mysql://user:pass@host/db"), {
  requestId: "req-test-001"
});
assert.equal(response.status, 500);
const body = await response.json();
assert.equal(body.ok, false);
assert.equal(body.error.requestId, "req-test-001");
assert.equal(JSON.stringify(body).includes("mysql://"), false);
```

- [ ] **Step 2: Implement shared error module**

`apps/web/src/services/api/api-error.ts` exports:
- `getRequestId(request: Request): string`
- `normalizeApiError(error: unknown): { code: string; status: number; message: string }`
- `createApiErrorResponse(error: unknown, context: { requestId: string; code?: string; status?: number }): Response`
- `withApiErrorBoundary(handler)` for route handlers.

Rules:
- Known validation errors return `400`.
- Unauthorized returns `401`.
- Forbidden returns `403`.
- Not found returns `404`.
- MySQL transient errors return `503`.
- Unknown errors return `500`.
- Log full internal error server-side with request id.
- Return only stable safe message client-side.

- [ ] **Step 3: Apply to high-risk routes**

Wrap each route handler so unexpected thrown errors return:

```json
{
  "ok": false,
  "error": {
    "code": "SERVICE_UNAVAILABLE",
    "message": "服务暂时不可用，请稍后重试。",
    "requestId": "req_..."
  }
}
```

- [ ] **Step 4: Verify**

Run targeted route tests plus:

```bash
pnpm --dir apps/web exec tsx src/services/api/api-error.test.ts
pnpm --dir apps/web build
```

Acceptance:
- No route returns raw `Failed query`.
- Every failed API response has `ok:false`, `error.code`, `error.message`, `error.requestId`.

---

### Task 3: Idempotency For Write APIs

**Assigned Role:** 履约交易 Agent

**Files:**
- Modify: `apps/web/src/db/schema.ts`
- Create: `apps/web/drizzle/000X_idempotency_keys.sql`
- Create: `apps/web/src/services/api/idempotency.ts`
- Create: `apps/web/src/services/api/idempotency.test.ts`
- Modify:
  - `apps/web/src/app/api/checkout/orders/route.ts`
  - `apps/web/src/app/api/tasks/dispatch/route.ts`
  - `apps/web/src/app/api/studio/agents/route.ts`
  - `apps/web/src/app/api/studio/agents/[digitalWorkerId]/actions/route.ts`
  - `apps/web/src/app/api/admin/orders/[orderId]/actions/route.ts`
  - `apps/web/src/app/api/admin/agents/[digitalWorkerId]/actions/route.ts`
  - `apps/web/src/app/api/agent-callbacks/handler.ts`

- [ ] **Step 1: Add schema test expectation**

Extend `apps/web/src/services/fulfillment/drizzle-schema-contract.test.ts` to assert:
- `idempotency_keys` table exists.
- Unique key exists for `(scope, idempotency_key)`.
- Columns include `request_hash`, `response_body`, `status_code`, `expires_at`.

- [ ] **Step 2: Add Drizzle table**

Add `idempotencyKeys` to `apps/web/src/db/schema.ts`:
- `scope`
- `idempotencyKey`
- `requestHash`
- `responseBody`
- `statusCode`
- `createdAt`
- `expiresAt`

- [ ] **Step 3: Implement idempotency service**

Create `apps/web/src/services/api/idempotency.ts` exporting:
- `getIdempotencyKey(request: Request): string | null`
- `hashRequestBody(body: unknown): string`
- `withIdempotency(scope, request, handler)`

Behavior:
- If no `Idempotency-Key`, execute handler normally for routes where backward compatibility is required.
- If key exists and request hash matches existing row, return stored response.
- If key exists and hash differs, return `409 IDEMPOTENCY_KEY_CONFLICT`.
- If first request succeeds, store status/body.
- If first request fails with `4xx`, store response.
- If first request fails with `5xx`, do not store response.

- [ ] **Step 4: Apply to write routes**

Priority order:
1. `POST /api/checkout/orders`
2. `POST /api/tasks/dispatch`
3. `POST /api/studio/agents`
4. Owner/admin action routes
5. Agent callbacks using callback id or external run id as idempotency key

- [ ] **Step 5: Verify**

For each route, add/extend tests:
- Same key + same payload returns same response and creates one domain record.
- Same key + different payload returns `409`.
- Missing key still works where existing clients depend on it.

Run:

```bash
pnpm --dir apps/web exec tsx src/services/api/idempotency.test.ts
pnpm --dir apps/web exec tsx src/app/api/checkout/orders/route.test.ts
pnpm --dir apps/web exec tsx src/app/api/tasks/dispatch/route.test.ts
pnpm --dir apps/web exec tsx src/app/api/agent-callbacks/route.test.ts
pnpm --dir apps/web build
```

Acceptance:
- Browser refresh/retry cannot create duplicate paid orders.
- Replayed callbacks cannot duplicate lifecycle events.
- Admin/Owner repeated clicks cannot double-apply actions.

---

### Task 4: Page-Level Degraded States

**Assigned Role:** 前端体验 Agent

**Files:**
- Create: `apps/web/src/components/ServiceDegradedState.tsx`
- Modify:
  - `apps/web/src/app/studio/agents/page.tsx`
  - `apps/web/src/app/admin/audits/page.tsx`
  - `apps/web/src/app/admin/orders/page.tsx`
  - `apps/web/src/app/talent/page.tsx`
  - `apps/web/src/app/checkout/page.tsx`

- [ ] **Step 1: Create shared component**

Component API:

```ts
export interface ServiceDegradedStateProps {
  title: string;
  description: string;
  requestId?: string;
  retryHref?: string;
}
```

Visual rules:
- No raw stack traces.
- No `Failed query`.
- Provide retry action.
- Keep layout stable in Chrome/Safari.

- [ ] **Step 2: Apply to pages**

Each page must catch recoverable read failures and render:
- Existing partial data if available.
- Otherwise `ServiceDegradedState`.

- [ ] **Step 3: Verify in browser**

Use repeated requests and browser screenshots:
- `/studio/agents`
- `/admin/audits`
- `/admin/orders`
- `/talent`
- `/checkout`

Acceptance:
- Users see a controlled unavailable/empty state.
- Text does not overlap on desktop or mobile.

---

### Task 5: Launch Readiness Smoke Script

**Assigned Role:** 测试 Agent

Runbook: [2026-06 Beta Launch Runbook](../../launch/2026-06-beta-launch-runbook.md)

**Files:**
- Create: `apps/web/src/services/readiness/launch-smoke.test.ts`
- Create: `docs/launch-readiness-checklist.md`

- [ ] **Step 1: Implement smoke coverage**

Smoke test covers:
- `getSharedMysqlPool().query("select 1 as ok")`
- `checkDatabaseHealth()`
- `getCurrentUserById("user-owner-13305198813")`
- `getOwnerWorkbenchSummary("owner-13305198813")`
- Marketplace product listing read
- Checkout order creation with idempotency key in fake repository mode
- Callback replay idempotency test

- [ ] **Step 2: Add checklist**

`docs/launch-readiness-checklist.md` sections:
- Database
- Auth
- Marketplace listing
- Checkout
- Dispatch
- Agent callback
- Admin review
- Owner workbench
- Monitoring and rollback

- [ ] **Step 3: Verify**

Run:

```bash
pnpm --dir apps/web exec tsx src/services/readiness/launch-smoke.test.ts
pnpm --dir apps/web build
```

Acceptance:
- One command confirms launch-critical paths.
- Checklist gives go/no-go state without reading implementation details.

---

## Completion Criteria

- All P0 tasks pass targeted tests.
- Full TS test batch passes.
- `pnpm --dir apps/web build` passes.
- Repeated authenticated requests to `/studio/agents` return `200`.
- Repeated write requests with same idempotency key do not duplicate records.
- No user-facing page or API returns raw `Failed query`.
- Product manager confirms degraded-state copy and launch checklist.
