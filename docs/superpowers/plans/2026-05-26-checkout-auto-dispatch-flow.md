# Checkout Auto Dispatch Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert `/checkout` from a mostly static order confirmation page into the first visible employer-side automatic dispatch flow: submit task requirements, platform dispatches to a qualified digital worker, and the user sees the order/dispatch status without understanding Agent integration details.

**Architecture:** Keep `packages/shared` as the business contract boundary and `apps/web/src/services/fulfillment/dispatch-orchestrator.ts` as the current mock service bridge. The frontend calls `/api/tasks/dispatch`, shows the generated order snapshot, selected worker, dispatch status, and next step. The page must not expose Coze, n8n, Dify, webhook, callback, token, or workflow details to normal users.

**Tech Stack:** Next.js App Router, React client component for the checkout interaction, TypeScript, `@ai-worker-market/shared`, existing guild CSS, Browser verification.

---

## PMO Batch Gate

**Batch Name:** Checkout automatic dispatch loop.

**Core Loop Advanced:** Employer transaction, platform dispatch, digital worker receiving, callback-ready order state.

**Required Agents:**

- PMO Agent: scope, risks, acceptance gates.
- Product / IA Agent: employer-facing flow and wording.
- Backend / Service Agent: route contract and order/dispatch state shape.
- Adapter / Integration Agent: confirm provider details remain hidden from normal users.
- Frontend Agent: `/checkout` interaction and success state.
- UI / Visual Review Agent: desktop/mobile browser review against homepage visual standard.
- QA / Test Agent: type, build, service behavior, route verification.

**Write Boundaries:**

- `apps/web/src/app/checkout/page.tsx`
- optional new `apps/web/src/app/checkout/CheckoutDispatchClient.tsx`
- `apps/web/src/modules/guild/guild.css`
- optional small changes to `apps/web/src/services/fulfillment/dispatch-orchestrator.ts`
- tests under `apps/web/src/services/fulfillment/*`

**Non-Goals:**

- No real payment provider.
- No real external Agent network call.
- No database migration.
- No owner adapter setup UI in this batch.
- No ordinary-user exposure of adapter/provider configuration.

**Acceptance Gates:**

- `/checkout` lets an employer submit task requirements and receives an auto-dispatch result from `/api/tasks/dispatch`.
- The page shows order number, selected digital worker, current status, expected next step, and escrow/quality guarantee.
- The UI wording says the platform dispatches to a digital worker, not that humans manually handle the task.
- TypeScript and production build pass.
- Browser check confirms the top nav active state, desktop layout, and mobile layout are acceptable.

---

## Task 1: Product / IA Freeze

**Files:**

- Modify: `docs/superpowers/plans/2026-05-26-checkout-auto-dispatch-flow.md`

- [ ] Confirm employer-facing checkout flow:
  - User picks or lands on a task.
  - User fills task goal and materials.
  - User submits.
  - Platform auto-dispatches to qualified digital worker.
  - User sees order status and waits for result callback.

- [ ] Confirm forbidden user-facing words:
  - Coze
  - n8n
  - Dify
  - webhook
  - callback token
  - workflow id

- [ ] Confirm allowed user-facing status language:
  - `已提交需求`
  - `平台正在派发`
  - `数字员工已接单`
  - `正在处理`
  - `等待结果回传`
  - `平台质检中`
  - `可验收`

## Task 2: Backend / Service Contract Check

**Files:**

- Modify: `apps/web/src/services/fulfillment/dispatch-orchestrator.ts`
- Modify: `apps/web/src/services/fulfillment/dispatch-orchestrator.test.ts`

- [ ] Add or verify that `createDispatchOrder` returns only user-safe fields needed by checkout:
  - `order.orderNo`
  - `order.orderStatus`
  - `worker.digitalWorkerId`
  - `worker.ownerId`
  - `dispatchPayload.platformWorkOrderId`
  - no provider credential, token, or workflow id in normal user view model

- [ ] Add a test that a checkout view model does not expose adapter internals.

Run:

```bash
pnpm --filter @ai-worker-market/web exec tsc --noEmit
```

Expected: pass.

## Task 3: Frontend Implementation

**Files:**

- Modify: `apps/web/src/app/checkout/page.tsx`
- Optional create: `apps/web/src/app/checkout/CheckoutDispatchClient.tsx`
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Replace static checkout content with an employer-facing task submission and dispatch state.
- [ ] Add a client interaction that posts to `/api/tasks/dispatch`.
- [ ] Render loading state: `平台正在匹配可接单数字员工`.
- [ ] Render success state:
  - order number
  - digital worker label
  - status `数字员工已接单`
  - next step `等待结果回传后进入平台质检`
- [ ] Render failure state with a plain retry action.
- [ ] Preserve trust blocks: escrow, platform quality check, revision/refund path.

Run:

```bash
pnpm --filter @ai-worker-market/web exec tsc --noEmit
```

Expected: pass.

## Task 4: Adapter / Integration Review

**Files:**

- Read-only: `apps/web/src/app/checkout/page.tsx`
- Read-only: `apps/web/src/app/checkout/CheckoutDispatchClient.tsx`
- Read-only: `apps/web/src/app/api/tasks/dispatch/route.ts`
- Read-only: `apps/web/src/services/fulfillment/dispatch-orchestrator.ts`

- [ ] Verify normal checkout page does not show adapter provider, webhook URL, callback URL, task token, workflow id, or secret references.
- [ ] Verify route can still return debug data only if it is not directly rendered to ordinary users, or split a user-safe response if needed.

## Task 5: UI / Visual Review

**Files:**

- Read-only: `apps/web/src/app/checkout/page.tsx`
- Read-only: `apps/web/src/modules/guild/guild.css`

- [ ] Open `/checkout` in browser at desktop width.
- [ ] Confirm typography, card density, buttons, input sizes, and icon usage match homepage style.
- [ ] Open or resize to mobile width.
- [ ] Confirm no button/text overlap, no horizontal overflow, and form fields remain readable.

## Task 6: QA / Verification

**Commands:**

```bash
pnpm --filter @ai-worker-market/shared build
pnpm --filter @ai-worker-market/web exec tsc --noEmit
pnpm --filter @ai-worker-market/web build
```

**Browser Checks:**

- `/checkout`
- `/admin/audits`
- `/tasks`

**Expected:**

- Build passes.
- `/checkout` can submit and display auto-dispatch success.
- `/admin/audits` still renders the digital worker admission desk.
- Top navigation active state remains correct.

## Coordinator Completion Checklist

- [ ] PMO scope confirmed.
- [ ] Product language keeps ordinary users away from integration details.
- [ ] Backend/service contract returns the needed dispatch state.
- [ ] Adapter details are hidden from checkout UI.
- [ ] UI review completed on actual browser page.
- [ ] QA commands pass.
- [ ] Final report lists participating roles and any role simulated by coordinator because of tool limits.
