# Digital Worker Marketplace Next Phase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the current static digital-worker marketplace into a clearer transaction flow and then into a real transaction system: task detail, checkout, order tracking, owner fulfillment, platform operations, shared contracts, and backend services.

**Architecture:** Keep the existing Next.js App Router app and the shared `modules/guild` visual system. Use `packages/shared` as the contract boundary for order, work order, delivery, refund, settlement, and action permissions. Build route-level product slices first, then wire them to typed mock repositories and backend services. Prioritize routes and contracts that complete the employer-to-digital-worker-to-platform-guarantee loop.

**Tech Stack:** Next.js App Router, React Server Components, TypeScript, `@ai-worker-market/shared`, shared guild CSS, lucide-react icons, typed mock repositories, future service layer.

---

## Current State

- Homepage, marketplace, task center, checkout, agent detail, author landing, studio, ops, and admin pages exist.
- Visual direction is now mostly unified around the homepage: blue-white grid, compact cards, professional iconography, and task marketplace density.
- The biggest remaining gap is not visual polish. It is the P0 transaction loop:
  - users need a task detail page before checkout;
  - orders need a dedicated order detail and acceptance page;
  - digital employee owners need a receiving and delivery workspace;
  - platform operators need audit, dispatch, refund, and settlement queues.

## Visual Review Findings To Apply

- `/admin` is the strongest remaining legacy-backoffice page. Reframe it as a platform fulfillment desk, reduce Ant Design-like tags, and make actions transaction-specific: refund handling, delivery reminders, payout review, platform mediation.
- `/studio` and `/ops` still feel like internal SaaS dashboards because of the large left sidebar and generic charts. Later passes should reduce sidebar weight and foreground sellable services, pending deliveries, acceptance, and settlement.
- `/author` is still too explanatory. The next version should feel like creating a sellable digital employee service, with a form preview, price, delivery time, service scope, and settlement rules in the first viewport.
- `/agent` should behave more like a service product detail page: service packages, price tiers, required input, sample output, reviews, and guarantee rules.
- `/talent` currently duplicates task tags and has too much row-level information. Keep one task tag area and simplify metrics to price, delivery time, and success rate.
- `/checkout` should avoid AI-tool language such as "AI 电商运营助理" where possible. Prefer "电商运营数字员工" and fulfillment icons such as `ShieldCheck`, `FileCheck2`, and `Clock3`.
- `/tasks` needs higher-fidelity delivery previews. Avoid gray skeleton cards; use concrete document, image, table, or script-style previews.
- Across all routes, keep CTA copy short: "托管支付", "提交任务", "查看交付", "申请修改", "确认完成".

## Multi-Agent Roles

This project must use multi-role agent development for every meaningful implementation batch. A single coordinator can integrate results, but the batch is not considered complete unless the required specialist roles have contributed or their checks have been explicitly run by the coordinator under that role.

### Role 0: Project Manager / PMO Agent

**Responsibility:** Own delivery coherence before any implementation batch starts.

**Output Needed:**
- Batch scope statement.
- Missing-role and missing-flow check.
- Dependency and sequencing risks.
- Acceptance gates for product, architecture, backend, frontend, UI, and testing.

**Rules:**
- Every batch must answer: does this advance the transaction loop?
- Every batch must declare whether it touches product docs, shared contracts, backend services, frontend pages, UI review, tests, or operations.
- PMO can block implementation when roles, dependencies, states, adapter responsibilities, callback behavior, settlement behavior, or test coverage are unclear.
- Decisions discovered during development must be written back into docs and shared contracts before the batch is considered complete.
- PMO must explicitly name the participating roles before implementation begins.
- UI-facing batches must include UI / Visual Review Agent.
- Dispatch, callback, order, refund, settlement, or adapter batches must include Backend / Service Agent, Adapter / Integration Agent, and Test / Verification Agent.

### Role 1: Product / Information Architecture Agent

**Responsibility:** Read-only product flow review and priority setting.

**Output Needed:**
- P0/P1 route priorities.
- Missing business modules per page.
- Concrete next routes.

**Current Finding:** The page narrative is coherent, but the transaction loop is incomplete. P0 should be task detail, checkout/payment/result split, order detail with acceptance/refund, owner fulfillment, and platform audit/refund queues.

### Role 2: Frontend Implementation Agent

**Responsibility:** Implement isolated route slices with disjoint file ownership.

**Initial Slice:** `/checkout`.

**Owned Files:**
- `apps/web/src/app/checkout/page.tsx`
- checkout-specific CSS in `apps/web/src/modules/guild/guild.css`

**Rules:**
- Do not change global navigation.
- Do not refactor unrelated pages.
- Do not revert changes made by other agents.

**Current Status:** The initial checkout slice has been implemented and integrated. Coordinator follow-up removed remaining "AI 电商运营助理" wording and Sparkles-style visual treatment, replacing it with "电商运营数字员工" and task-delivery oriented copy. Build passed after integration, and desktop screenshots for `/checkout` and `/tasks` were checked against the active local dev server.

### Role 3: Visual / Interaction Review Agent

**Responsibility:** Read-only UI review against homepage design standard.

**Output Needed:**
- Specific visual inconsistencies by route and module.
- Ranking by severity.
- Actionable CSS/component recommendations.

### Role 4: Test / Verification Agent

**Responsibility:** Build and route verification.

**Output Needed:**
- `pnpm --filter @ai-worker-market/web build` result.
- Route coverage for `/`, `/talent`, `/checkout`, `/agent`, `/tasks`, `/author`, `/studio`, `/ops`, `/admin`.
- Overflow, missing nav, text compression, button overlap findings.

**Current Finding:** Build passes and all key routes are present. The verification agent could not access `127.0.0.1:3001` in its environment, so browser screenshots still need to be repeated by the coordinator against the active local dev server.

### Role 5: Backend / Service Agent

**Responsibility:** Design and implement services that turn the marketplace from static pages into a transaction system.

**Output Needed:**
- Shared contract review and implementation.
- `OrderService`, `WorkOrderService`, `DispatchService`, `DeliveryService`, `QualityCheckService`, `RefundService`, `SettlementService`, and `AuditLogService` boundaries.
- State transition validation and service-level tests.
- API contract proposals for frontend integration.

**Rules:**
- All state changes must go through service methods.
- Pages and API handlers must not mutate order, work order, refund, or settlement statuses directly.
- Money fields use integer cents.
- Backend-facing terminology keeps `Order` as the transaction object and `WorkOrder` as the fulfillment dispatch object.
- Normal fulfillment is interface-based, not manual. Platform services dispatch tasks to owner-provided digital worker endpoints and receive status/result callbacks.
- Dispatch must respect each digital worker's configured working hours, capacity, pause state, timeout rules, and health-check status.
- External workflow platforms must be hidden behind adapters. Platform internals only speak the standard `AgentDispatchPayload` and `AgentCallbackPayload`.

### Role 6: Adapter / Integration Agent

**Responsibility:** Keep all external agent/workflow integrations behind the platform adapter layer.

**Output Needed:**
- Adapter specs for platform HTTP, Coze workflow, n8n webhook, Dify workflow, and custom adapters.
- Field mapping rules from platform requirements to external workflow inputs.
- Result normalization from external responses to `AgentCallbackPayload`.
- Adapter verification and health-check rules.

**Rules:**
- External providers must not leak private statuses into order, refund, or settlement state.
- Platform internals only speak `AgentDispatchPayload` and `AgentCallbackPayload`.
- Provider credentials must be represented as secret references, not raw values in page data or docs.

### Role 7: Coordinator

**Responsibility:** Integrate sub-agent results, resolve conflicts, keep the implementation aligned to the product decision doc, and run final verification.

---

## Agent Collaboration Workflow

Every implementation batch follows this order:

1. PMO Agent checks scope, dependencies, missing roles, and delivery risks.
2. Product / Information Architecture Agent freezes business scope and acceptance criteria.
3. Architecture / Backend Agent freezes shared contracts and state transitions.
4. Adapter / Integration Agent defines external provider mapping when the batch touches agent execution.
5. Frontend Implementation Agent builds or wires the route slice.
6. UI Review Agent compares screenshots against the homepage visual standard.
7. Test / Verification Agent runs build, route checks, and mobile overflow checks.
8. Coordinator integrates results, fixes cross-cutting issues, and decides the next batch.

The first backend-facing dependency is `packages/shared`. Frontend and backend agents should not start inventing API-specific status names until the shared contract is in place.

### Mandatory Role Coverage By Batch Type

| Batch Type | Required Agents |
| --- | --- |
| User-facing page or checkout flow | PMO, Product / IA, Frontend, UI / Visual Review, Test / Verification |
| Backend service or shared contract | PMO, Backend / Service, Test / Verification |
| Agent dispatch, callback, or external workflow integration | PMO, Backend / Service, Adapter / Integration, Test / Verification |
| Admin operations page | PMO, Product / IA, Frontend, UI / Visual Review, Test / Verification, Operations Review |
| Settlement, refund, or escrow behavior | PMO, Product / IA, Backend / Service, Test / Verification, Operations Review |

If a role cannot be spawned because of tool or thread limits, the coordinator must still perform that role's checklist explicitly and state that limitation in the final report.

### PMO Batch Gate Checklist

Before implementation starts, PMO must confirm:

- The batch advances one of the core loops: employer transaction, owner fulfillment, platform operations, adapter execution, or settlement.
- The batch has a single owner and clear write boundaries.
- Shared contracts are updated before dependent frontend/backend work.
- Adapter work stays behind `AgentDispatchPayload` / `AgentCallbackPayload`.
- Digital worker working hours, capacity, pause state, health status, timeout, retry, and callback behavior are addressed when dispatch is touched.
- User-facing pages do not expose provider-specific terms such as Coze, n8n, workflow id, webhook, token, or callback unless the page is for owners/operators.
- Testing includes at least build verification; service changes need behavior tests; UI changes need desktop/mobile screenshots and overflow checks.
- Documentation and contracts are updated for every new product or architecture decision.

---

## Phase 0: Shared Contracts And State Machine

### Task 0: Order, Work Order, And Fulfillment Contract

**Files:**
- Modify: `packages/shared/src/status.ts`
- Modify: `packages/shared/src/contracts/order.ts`
- Create: `packages/shared/src/contracts/fulfillment.ts`
- Create: `packages/shared/src/contracts/digital-worker.ts`
- Create: `packages/shared/src/contracts/agent-adapter.ts`
- Modify: `packages/shared/src/index.ts`
- Update generated build output by running `pnpm --filter @ai-worker-market/shared build`

- [ ] Add canonical P0 order statuses while preserving current `OrderStatus` compatibility.
- [ ] Add fulfillment-facing status groups: work order, quality check, aftersales, settlement, and refund case status.
- [ ] Define `OrderLifecycleSnapshot` as the typed state payload shared by frontend mock data and backend services.
- [ ] Define digital worker working hours, capacity, dispatch endpoint, callback protocol, timeout, and health-check contracts.
- [ ] Define supported adapter configs for platform HTTP, Coze workflow, n8n webhook, Dify workflow, and custom adapters.
- [ ] Add transition helpers: `canTransitionOrderStatus`, `getNextOrderStatuses`, `assertOrderTransition`, and role/action helpers.
- [ ] Keep existing page imports working by preserving existing exports.
- [ ] Verify `pnpm --filter @ai-worker-market/shared build` and `pnpm --filter @ai-worker-market/web build`.

### Task 0.1: Agent Dispatch Protocol

**Files:**
- Create: `packages/shared/src/contracts/agent-protocol.ts`
- Create: `packages/shared/src/contracts/agent-adapter.ts`
- Modify: `packages/shared/src/contracts/fulfillment.ts`
- Modify: `packages/shared/src/index.ts`

- [ ] Define `AgentDispatchPayload`: work order id, task product type, structured requirement, attachments, delivery schema, deadline, callback URL, and signed task token.
- [ ] Define `AgentDispatchResponse`: accepted, rejected, busy, invalid_payload, estimated start time, and owner-facing rejection reason.
- [ ] Define `AgentCallbackPayload`: accepted, in_progress, needs_more_material, failed, completed, delivery payload, logs summary, and completion time.
- [ ] Define callback retry and timeout metadata.
- [ ] Define adapter field mapping so external workflow inputs can be mapped from platform requirement fields.
- [ ] Verify protocol types are UI-agnostic and do not expose ordinary users to interface details.

---

## Phase 1: Complete Employer Transaction Loop

### Task 1: Task Detail Page

**Files:**
- Create: `apps/web/src/app/task/[id]/page.tsx`
- Modify: `apps/web/src/modules/guild/data.ts`
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Create static task catalog data with task id, title, price, estimated delivery, worker count, required materials, deliverables, examples, refund rules, and recommended digital employees.
- [ ] Build `/task/[id]` as the canonical landing page before checkout.
- [ ] Add primary CTA to `/checkout?taskId=<id>`.
- [ ] Update homepage and market task links to point at `/task/<id>` instead of only `/checkout`.
- [ ] Verify task page has no horizontal overflow at 1440px and 390px.

### Task 2: Checkout Flow Refinement

**Files:**
- Modify: `apps/web/src/app/checkout/page.tsx`
- Create: `apps/web/src/app/checkout/success/page.tsx`
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Keep `/checkout` focused on order confirmation and escrow payment.
- [ ] Make task requirement submission visibly part of the next step after payment, not mixed with payment confirmation.
- [ ] Add `/checkout/success` static success state with next action to `/tasks/ORD-260526-1024`.
- [ ] Preserve platform trust signals: escrow, acceptance, modification/refund, platform mediation.
- [ ] Verify build and screenshot `/checkout` and `/checkout/success`.

### Task 3: Order Detail And Acceptance Page

**Files:**
- Create: `apps/web/src/app/tasks/[orderId]/page.tsx`
- Modify: `apps/web/src/app/tasks/page.tsx`
- Modify: `apps/web/src/modules/guild/data.ts`
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Add static order detail data: status, task, worker, payment, requirement, timeline, delivery files, revision/refund history.
- [ ] Build order detail page with state-specific actions: confirm completion, request modification, request refund, leave review.
- [ ] Update `/tasks` list actions to link to `/tasks/<orderId>`.
- [ ] Keep `/tasks` as the overview dashboard.
- [ ] Verify no `href="#"` remains for key task actions.

---

## Phase 2: Complete Owner Fulfillment Loop

### Task 4: Digital Employee Publish / Manage Page

**Files:**
- Create: `apps/web/src/app/studio/agents/page.tsx`
- Modify: `apps/web/src/modules/guild/data.ts`
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Build a management page for owner-listed digital employees.
- [ ] Show role positioning, acceptable tasks, price, delivery time, required input, output examples, capacity, and audit state.
- [ ] Add static publish/edit panel with working hours, capacity, pause state, dispatch endpoint, callback auth, and health-check status.
- [ ] Link `/studio` CTA to `/studio/agents`.

### Task 5: Owner Order Workbench

**Files:**
- Create: `apps/web/src/app/studio/orders/[orderId]/page.tsx`
- Modify: `apps/web/src/modules/guild/data.ts`
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Build a workbench for a digital employee owner to view user requirements.
- [ ] Include deadline, status, submitted materials, interface dispatch status, callback result, delivery checklist, and modification/refund response area.
- [ ] Add links from `/studio` order rows to the workbench.

---

## Phase 3: Platform Operations Loop

### Task 6: Admin Order Detail

**Files:**
- Create: `apps/web/src/app/admin/orders/[orderId]/page.tsx`
- Modify: `apps/web/src/app/admin/page.tsx`
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Build platform order detail with payment, requirement, worker, delivery, acceptance, refund, review, and settlement records.
- [ ] Add platform actions: mark abnormal, dispatch/reassign, retry callback, quality pass, platform mediation.
- [ ] Link admin order queue rows to order details.

### Task 7: Audit And Refund Queues

**Files:**
- Create: `apps/web/src/app/admin/audits/page.tsx`
- Create: `apps/web/src/app/admin/refunds/page.tsx`
- Modify: `apps/web/src/modules/guild/data.ts`
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Build audit queue for owner applications and task listing approvals.
- [ ] Build refund queue for full refund, partial refund, rejection, and evidence review.
- [ ] Add links from `/ops` and `/admin` to these queues.

---

## Phase 4: Visual And Interaction Consistency

### Task 8: Route-Level Visual Pass

**Files:**
- Modify: route pages as needed.
- Modify: `apps/web/src/modules/guild/guild.css`

- [ ] Audit all primary routes for homepage visual consistency.
- [ ] Remove internal-explanation copy where a user needs action-oriented copy.
- [ ] Normalize button heights, card radii, section spacing, and icon usage.
- [ ] Verify desktop and narrow viewport screenshots for all P0 routes.

### Task 9: Verification Pass

**Files:**
- No expected production file changes unless fixing found issues.

- [ ] Run `pnpm --filter @ai-worker-market/web build`.
- [ ] Check `/`, `/talent`, `/task/<id>`, `/checkout`, `/checkout/success`, `/tasks`, `/tasks/<orderId>`, `/agent`, `/author`, `/studio`, `/studio/agents`, `/ops`, `/admin`, `/admin/audits`, `/admin/refunds`.
- [ ] Confirm no horizontal overflow.
- [ ] Confirm no key CTA points to `#`.
- [ ] Confirm no obvious compressed vertical Chinese text.

---

## Immediate Execution Order

1. Completed: finish current `/checkout` implementation agent slice and review it.
2. Completed: use product and visual review findings to refine the plan.
3. Next: start Task 1 and Task 3 together because they complete the employer journey.
4. Then: start Task 4 and Task 5 after employer order detail exists.
5. Then: start Task 6 and Task 7 after owner flow has enough order states for operations pages to manage.
