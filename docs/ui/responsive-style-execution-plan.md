# AI Digital Worker Marketplace Responsive UI Execution Plan

## Scope

This plan applies only to the current `apps/web` mainline pages. Do not analyze or modify `apps/web/src/app/v3/**` or legacy v0.1 surfaces.

Primary pages:

- `/`
- `/talent`
- `/task/[id]`
- `/checkout`
- `/checkout/success`
- `/tasks`
- `/tasks/[orderId]`
- `/studio`
- `/studio/agents`
- `/studio/orders/[orderId]`
- `/admin`
- `/admin/audits`
- `/admin/refunds`
- `/admin/orders/[orderId]`
- `/ops`
- `/author`
- `/agent`
- `/login`
- `/register`
- `/forbidden`

`/author` and `/agent` are redirect or compatibility entry pages in the current mainline app. They must be verified for shell/layout safety, but they should not receive new visual investment unless they render meaningful content.

## Design Direction

Use a restrained hybrid of:

- Linear-style product order: dense, calm, strong hierarchy, 8px-radius controls, single primary action per region, hairline borders, compact panels.
- Stripe-style transaction trust: clear payment/status language, tabular numeric treatment, strong checkout summary, explicit recovery actions.

Do not copy either brand. Translate their principles into this product: professional, trustworthy, efficient, orderly.

## Responsive Strategy

Define global layout tiers in `apps/web/src/modules/guild/guild.css`, but do not create a second parallel breakpoint system on top of the existing CSS. First map the current breakpoints, then consolidate behavior into these roles:

- Small mobile: `360-480`
- Large mobile: `481-767`
- Tablet: `768-1023`
- Small desktop: `1024-1279`
- Standard desktop: `1280-1535`
- Large desktop: `1536+`

Existing CSS already uses practical cut points such as `1180`, `1100`, `1080`, `900`, `820`, `720`, `520`, `430`, and `1680`. Treat these as historical implementation breakpoints and align them to the responsive roles above:

- `>=1680`: large desktop composition.
- `1180/1100/1080`: desktop-to-tablet layout collapse.
- `900/820`: tablet and compact workbench collapse.
- `720`: mobile layout entry.
- `520/430`: narrow mobile refinements.

Do not simply append new media blocks if an existing block can be corrected or moved.

Container rules:

- Marketing/public surfaces: `--guild-container: 1240px`
- Workbench/admin surfaces: `--guild-workspace-container: 1440px`
- Checkout surfaces: `--guild-checkout-container: 1180px`
- Large desktop must expand intentionally, not by stretching every card.

Core behavior:

- Public pages use readable section widths and limited card grids.
- Checkout uses desktop two-column layout, tablet stacked layout, mobile single-task flow.
- Studio/admin/ops use queue-first workbench layouts, with tables/lists adapting into compact rows on mobile.
- All horizontal overflow must be intentional, documented, and limited to data-heavy controls only.

## React Bits Boundary

Project stack is TypeScript + plain CSS. There is no Tailwind config. If React Bits is used, use `components/ts-default`.

Allowed:

- `AnimatedContent` for subtle content entrance.
- `FadeContent` for low-cost reveal.
- `Stepper` only if it replaces custom checkout flow markup cleanly.
- `StarBorder` only for one primary hero CTA if it remains accessible and respects reduced motion.

Avoid:

- Animated backgrounds, particle effects, cursor effects, 3D, physics, heavy shader/canvas.
- Anything requiring `three`, `ogl`, `matter-js`, or broad visual dependencies.
- Motion on admin/studio tables or operational controls.

Every animation must respect `prefers-reduced-motion`.

## Phase 1: Foundation

Owner: Frontend agent

Files:

- Modify `apps/web/src/modules/guild/guild.css`
- Modify `apps/web/src/modules/guild/components/GuildComponents.tsx` only if class hooks are needed
- Avoid touching v3 files

Tasks:

1. Add layout tokens:
   - container widths
   - page gutters
   - section gaps
   - card radius
   - focus ring
   - semantic colors
   - tabular numeric font utility

2. Normalize app shells:
   - `.guild-shell`
   - `.app-page`
   - `.checkout-page`
   - `.admin-page`
   - `.studio-page`
   - `.ops-page`

3. Normalize grids:
   - card grids use `repeat(auto-fit, minmax())` only where cards can genuinely reflow.
   - fixed operational rows must use explicit tablet/mobile fallbacks.

4. Normalize text overflow:
   - all titles, ids, order numbers, links, and status rows must use `overflow-wrap: anywhere` or ellipsis where appropriate.

5. Normalize actions:
   - primary actions full width only on mobile.
   - grouped actions wrap predictably on tablet.
   - no button text clipping.

Acceptance:

- No new dependencies.
- No horizontal overflow at 390, 768, 1024, 1440, 2048 on the scoped pages.
- Existing visual identity remains recognizable.

## Phase 2: Checkout

Owner: Frontend agent

Files:

- Modify `apps/web/src/app/checkout/CheckoutDispatchClient.tsx`
- Modify `apps/web/src/app/checkout/page.tsx`
- Modify `apps/web/src/app/checkout/success/page.tsx`
- Modify `apps/web/src/modules/guild/guild.css`

Tasks:

1. Strengthen desktop two-column layout:
   - left: selected task, requirements, materials.
   - right: sticky order summary, trust, payment status, next action.

2. Tablet behavior:
   - stack summary below current step or make it non-sticky.
   - keep step/status visible above form.

3. Mobile behavior:
   - one primary action at a time.
   - form rows become single column.
   - order amount, payment status, and next action remain obvious.

4. Error/recovery:
   - errors must sit next to the action they affect.
   - retry action must be visually clear.

Acceptance:

- Checkout can be understood at a glance on 390px.
- Right summary does not cover content at any breakpoint.
- Payment/error/loading states do not shift layout unexpectedly.

## Phase 3: Public Marketplace Pages

Owner: Frontend agent

Files:

- Modify `apps/web/src/app/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/talent/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/task/[id]/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/modules/guild/guild.css`

Tasks:

1. Homepage:
   - reduce large-screen card sprawl.
   - make publish task, browse workers, and trust assurance the three dominant paths.
   - avoid more than three same-weight visual groups above the fold.

2. Talent:
   - desktop comparison view remains readable.
   - tablet switches filters/search into compact stacked control area.
   - mobile worker rows prioritize role, task scope, price, ETA, action.

3. Task detail:
   - desktop keeps task content and order/CTA summary paired.
   - mobile puts action immediately after task summary.

Acceptance:

- 2048px desktop looks intentionally composed, not merely stretched.
- 390px mobile path to submit a task is clear within the first two screens.

## Phase 4: Workbench Pages

Owner: Frontend agent

Files:

- Modify `apps/web/src/app/tasks/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/tasks/[orderId]/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/studio/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/studio/agents/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/studio/orders/[orderId]/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/admin/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/admin/audits/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/admin/refunds/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/admin/orders/[orderId]/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/ops/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/modules/guild/guild.css`

Tasks:

1. Convert dashboard emphasis into queue-first emphasis:
   - high-priority rows before generic metric cards where possible.
   - operational lists must be scannable on desktop and usable on mobile.

2. Tablet:
   - side panels move below main queues.
   - metrics use two columns max.

3. Mobile:
   - operational rows become stacked action rows.
   - filters and segmented controls wrap without clipping.
   - primary actions become full width.

4. Employer order pages:
   - `/tasks` and `/tasks/[orderId]` are part of the buyer fulfillment chain.
   - order status, acceptance, dispute, and recovery actions must be readable on mobile.
   - long order ids and requirement fields must not force horizontal scrolling.

Acceptance:

- Admin/studio pages remain operational on 390px, not just readable.
- No dense row uses a fixed desktop grid below 820px.

## Phase 4.5: Auth And Access Shells

Owner: Frontend agent

Files:

- Modify `apps/web/src/app/login/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/login/LoginForm.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/register/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/register/RegisterInterestForm.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/forbidden/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/author/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/app/agent/page.tsx` only if markup hooks are needed
- Modify `apps/web/src/modules/guild/guild.css`

Tasks:

1. Preserve existing auth responsive fixes.
2. Verify special shells such as `.auth-page-shell` and access pages do not inherit broken page gutters.
3. Treat `/author` and `/agent` as compatibility pages unless they render primary product content.

Acceptance:

- Login/register remain polished on mobile and PC.
- Forbidden, author, and agent pages do not overflow or visually drift.

## Phase 5: UI Review

Owner: UI agent

Review criteria:

1. Responsive integrity:
   - no unintended horizontal scroll.
   - no overlapping text or clipped button labels.
   - nav, forms, panels, and tables adapt across 390, 768, 1024, 1440, 2048.

2. Product hierarchy:
   - each page has one clear primary action.
   - checkout communicates money, status, and next action.
   - admin/studio communicate pending work before decorative metrics.

3. Visual restraint:
   - fewer repeated icon cards.
   - no excessive gradient/orb/blue decoration.
   - cards use consistent radius, border, and shadow.

4. Accessibility:
   - focus states visible.
   - reduced motion respected.
   - contrast acceptable on muted text and tinted backgrounds.

## Verification Commands

Run:

```bash
pnpm --dir apps/web build
```

Browser viewport checklist:

- `390x844`
- `768x1024`
- `1024x768`
- `1440x900`
- `2048x1152`

Required routes:

- `/`
- `/talent`
- `/task/product-detail-copy`
- `/checkout`
- `/checkout/success`
- `/tasks`
- `/tasks/ORD-260526-1024`
- `/studio`
- `/studio/agents`
- `/studio/orders/ORD-260526-1024`
- `/admin`
- `/admin/audits`
- `/admin/refunds`
- `/admin/orders/ORD-260526-1024`
- `/ops`
- `/author`
- `/agent`
- `/login`
- `/register`
- `/forbidden`

## Definition Of Done

- Mainline pages adapt across PC, tablet, and mobile.
- v3 and v0.1 remain untouched.
- Build passes.
- UI agent review has no P0/P1 blockers.
- Any React Bits usage is subtle, accessible, and justified.
