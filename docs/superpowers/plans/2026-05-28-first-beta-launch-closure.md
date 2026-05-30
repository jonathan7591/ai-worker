# First Beta Launch Closure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the first controlled beta of the AI digital worker marketplace with a verified minimal transaction loop, protected admin operations, owner workbench basics, and a clean GitHub handoff target.

**Architecture:** Keep the first beta narrow: PC Web is the main path, mock payment keeps the real provider shape, MySQL is required for production-like runs, and internal adapter details stay behind service/API boundaries. The closure work focuses on correctness gates, conflict protection, and missing beta workflows rather than broad new product surface.

**Tech Stack:** Next.js 16, React 19, TypeScript, Drizzle ORM, MySQL, file/memory repositories for development tests, Taro miniapp as non-blocking P1 mobile path.

---

## Launch Decision

First beta is allowed only after P0 closure passes. The target GitHub repository is `https://github.com/jonathan7591/ai-worker.git`.

### Current Baseline

- Web pages exist for `/`, `/talent`, `/task/[id]`, `/checkout`, `/checkout/success`, `/tasks`, `/tasks/[orderId]`, `/studio`, `/studio/agents`, `/studio/orders/[orderId]`, `/admin`, `/admin/orders/[orderId]`, `/admin/refunds`, and `/admin/audits`.
- API and service tests cover auth/session, checkout, order actions, callbacks, dispatch outbox, admin order APIs, owner workbench, and repository config.
- `@ai-worker-market/shared` build passes.
- `apps/web` TypeScript check passes.
- The previous failing file repository callback test has been aligned with the idempotent callback contract.

### P0 Closure Roles

- PMO Agent: own launch scope, risks, and final go/no-go.
- Product Agent: confirm user, owner, and operator copy avoids internal technical terms.
- Backend Agent: own MySQL transaction, conflict, refund, settlement, and repository gates.
- Adapter Agent: own dispatch outbox, callback validation, signature boundary, and retry semantics.
- Frontend Web Agent: own first-beta route behavior and visible actions.
- UI Agent: own responsive and operational UI checks.
- QA Agent: own tests, type checks, route audit, and release report.
- Operations Agent: own seed accounts, manual settlement policy, refund SOP, and beta runbook.

## P0 Blockers

### Blocker 1: Backend Mutation Consistency

**Files:**
- Modify: `apps/web/src/services/fulfillment/admin-order-action-service.ts`
- Modify: `apps/web/src/services/fulfillment/drizzle-fulfillment-repositories.ts`
- Modify: `apps/web/src/services/fulfillment/fulfillment-repositories.ts`
- Test: `apps/web/src/services/fulfillment/admin-order-action-service.test.ts`
- Test: `apps/web/src/services/fulfillment/drizzle-fulfillment-repositories.test.ts`

- [ ] **Step 1: Add tests for stale admin snapshots**

Add service tests showing a second admin action with stale `previousSnapshot` is rejected for refund, settlement, and quality actions.

Run: `cd apps/web && node_modules/.bin/tsx src/services/fulfillment/admin-order-action-service.test.ts`

Expected: FAIL until stale snapshot checks are enforced on all high-risk actions.

- [ ] **Step 2: Enforce previous snapshot checks before high-risk writes**

Ensure high-risk admin actions pass `previousSnapshot` into order saves and reject changed orders with the existing conflict result. Keep action reason validation unchanged.

Run: `cd apps/web && node_modules/.bin/tsx src/services/fulfillment/admin-order-action-service.test.ts`

Expected: PASS.

- [ ] **Step 3: Add Drizzle affected-row assertions**

For MySQL repository updates, assert conditional updates affect exactly one row when previous snapshot or status conditions are provided. Throw the existing conflict error when affected rows are zero.

Run: `cd apps/web && node_modules/.bin/tsx src/services/fulfillment/drizzle-fulfillment-repositories.test.ts`

Expected: PASS.

### Blocker 2: Refund And Settlement State Guards

**Files:**
- Modify: `apps/web/src/services/fulfillment/admin-order-action-service.ts`
- Modify: `apps/web/src/services/fulfillment/drizzle-fulfillment-repositories.ts`
- Test: `apps/web/src/services/fulfillment/admin-order-action-service.test.ts`
- Test: `apps/web/src/services/fulfillment/drizzle-schema-contract.test.ts`

- [ ] **Step 1: Add tests for current-open refund selection**

Create tests for full refund, partial refund, and rejection where only the current open refund case may be finalized.

Run: `cd apps/web && node_modules/.bin/tsx src/services/fulfillment/admin-order-action-service.test.ts`

Expected: FAIL until actions ignore historical closed refund cases.

- [ ] **Step 2: Guard settlement transitions**

Settlement marking must require an existing settlement record in a settleable state. Repeated settlement actions must be rejected or idempotent with no silent partial update.

Run: `cd apps/web && node_modules/.bin/tsx src/services/fulfillment/admin-order-action-service.test.ts`

Expected: PASS.

- [ ] **Step 3: Document DB constraint gaps as beta runbook risks**

Until database-level FK/status/money constraints are fully migrated, the beta runbook must list manual checks and rollback behavior.

Modify: `docs/77-v0.2-p0-6-admin-ops-execution-sheet.md`

Expected: the doc separates "code-enforced for beta" from "DB-hardening for P1".

### Blocker 3: Owner Supplement Material Loop

**Files:**
- Modify: `apps/web/src/services/fulfillment/user-order-action-service.ts`
- Modify: `apps/web/src/services/fulfillment/owner-workbench-read-model.ts`
- Modify: `apps/web/src/app/tasks/[orderId]/UserOrderActions.tsx`
- Modify: `apps/web/src/app/studio/orders/[orderId]/page.tsx`
- Test: `apps/web/src/services/fulfillment/user-order-action-service.test.ts`
- Test: `apps/web/src/services/fulfillment/owner-workbench-read-model.test.ts`

- [ ] **Step 1: Add user action tests for supplement material**

Add a user action that lets an employer submit supplemental material only when the order is waiting for material. The action must record content, actor, and timestamp without exposing adapter fields.

Run: `cd apps/web && node_modules/.bin/tsx src/services/fulfillment/user-order-action-service.test.ts`

Expected: FAIL until the action exists.

- [ ] **Step 2: Implement minimal supplement material action**

Add the minimal service action and read-model fields needed for owner and user pages. Do not build chat, attachments upload, or notification delivery in P0 closure.

Run: `cd apps/web && node_modules/.bin/tsx src/services/fulfillment/user-order-action-service.test.ts src/services/fulfillment/owner-workbench-read-model.test.ts`

Expected: PASS.

- [ ] **Step 3: Surface the action in user and owner pages**

User order detail shows a plain supplement form only when needed. Owner order detail shows the submitted supplemental material in the requirement context.

Run: `cd apps/web && node_modules/.bin/tsc --noEmit`

Expected: PASS.

### Blocker 4: Production Repository Gate

**Files:**
- Modify: `apps/web/src/services/fulfillment/repository-config.ts`
- Test: `apps/web/src/services/fulfillment/repository-config.test.ts`
- Modify: `apps/web/README.md`

- [ ] **Step 1: Add production env tests**

Test that production requires `FULFILLMENT_REPOSITORY=mysql` and `DATABASE_URL`, and rejects memory/file repositories.

Run: `cd apps/web && node_modules/.bin/tsx src/services/fulfillment/repository-config.test.ts`

Expected: PASS or FAIL only if missing cases are found.

- [ ] **Step 2: Update beta run instructions**

Document required beta environment variables and explicitly mark file/memory repositories as local development only.

Run: `rg -n "FULFILLMENT_REPOSITORY|DATABASE_URL|memory|file" apps/web/README.md`

Expected: README contains the beta gate.

### Blocker 5: Route And Copy Audit

**Files:**
- Modify as needed: `apps/web/src/app/*`
- Modify as needed: `apps/web/src/modules/guild/*`
- Test: add focused route/read-model tests only if audit finds leakage.

- [ ] **Step 1: Audit forbidden internal terms**

Search ordinary user and owner pages for `Agent`, `workflow`, `token`, `adapter`, `callback`, `webhook`, `Coze`, `Dify`, `n8n`, `externalRunId`, `workOrderId`, `secretRef`, and Chinese equivalents.

Run: `rg -n "Agent|workflow|token|adapter|callback|webhook|Coze|Dify|n8n|externalRunId|workOrderId|secretRef|接口|回调|适配器|令牌" apps/web/src/app apps/web/src/modules`

Expected: only allowed technical/debug/admin contexts remain.

- [ ] **Step 2: Verify P0 route set**

Run browser checks for desktop and mobile widths on `/`, `/talent`, `/task/product-title`, `/checkout`, `/checkout/success`, `/tasks`, `/tasks/ORD-260526-1024`, `/studio`, `/studio/agents`, `/studio/orders/ORD-260526-1024`, `/admin`, `/admin/refunds`, `/admin/audits`.

Expected: no horizontal overflow, no compressed Chinese text, no key CTA to `#`.

### Blocker 6: GitHub Handoff

**Files:**
- Modify: `.gitignore`
- Modify: `README.md`
- Modify: `docs/71-v0.2-multi-role-execution-master-plan.md`
- Create: `docs/79-first-beta-launch-readiness-report.md`

- [ ] **Step 1: Confirm remote**

Run: `git remote -v`

Expected: `origin` points to `https://github.com/jonathan7591/ai-worker.git`; add it if missing.

- [ ] **Step 2: Create launch readiness report**

Report must include build/test results, P0 blockers, P1 deferrals, seed accounts policy, environment gates, and go/no-go status.

- [ ] **Step 3: Stage, commit, and push only after verification**

Run all verification commands first. Then stage intentional files, commit, push a `codex/first-beta-launch-closure` branch, and open a draft PR.

## Verification Commands

Run from repository root unless noted.

```bash
pnpm --filter @ai-worker-market/shared build
cd apps/web && node_modules/.bin/tsc --noEmit
cd apps/web && for f in $(find src -name '*.test.ts' | sort); do node_modules/.bin/tsx "$f" || exit 1; done
cd packages/shared && for f in $(find src -name '*.test.ts' | sort); do ../../apps/web/node_modules/.bin/tsx "$f" || exit 1; done
```

## P1 Deferrals

- Real WeChat/Alipay/bank payment provider, real refund provider, and automated payout.
- Full Coze/n8n/Dify self-service connection UI.
- Owner revenue trends, withdrawal, automatic settlement, and finance reconciliation.
- Miniapp/H5 full order operations; PC Web remains the first beta main path.
- Open marketplace onboarding beyond official and invited owners.
- Automatic quality scoring, auto reassignment strategy, and large-scale owner admission.

## Go/No-Go Rule

- **Go:** all P0 blockers are closed, all verification commands pass, route/copy audit passes, and launch readiness report is updated.
- **No-Go:** any high-risk mutation can silently succeed after stale state, ordinary users see internal dispatch fields, production can run on memory/file repository, or the full test suite is red.
