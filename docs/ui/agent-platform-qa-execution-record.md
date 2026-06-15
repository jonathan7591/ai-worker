# Agent Platform QA Execution Record

Date: 2026-05-31

Scope: current mainline pages only. `/v3/**` and legacy v0.1 surfaces are excluded.

## Roles

| Role | Pages | Status | Notes |
| --- | --- | --- | --- |
| Owner | `/studio/agents` | 390/768/1024/1440/2048 browser pass | Owner page has listing submission, test status copy, capacity guards, integration doc entry, small-PC single-column fallback, owner-visible test error/run id masking, and large-screen list wrapping. Logged-in owner session showed no document-level horizontal overflow and no raw adapter fields in page text. |
| Admin | `/admin/audits` | Code, CSS, build, and sanitizer test pass; browser login blocked | Admin queue has test-dispatch status, failed reason copy, approve gating, link/button CTA styling, and adapter test summary masking. Current database operator/admin password is not the seed password, so browser role switching is blocked until a valid test credential is provided or reset. |
| Employer | `/talent`, `/checkout` | 390/768/1024/1440/2048 browser pass | `/talent` showed sellable services in local development data. Pending/failed seed workers were not visible. `/checkout?taskId=product-dw-seed-pending-n8n-001` showed unavailable copy and did not expose internal adapter fields. |
| Cross-role | `/forbidden`, `/docs/integrations` | 390 browser pass | `/forbidden` rendered without overflow; copy currently says `无权限` rather than `无权访问`. `/docs/integrations` is now restricted to owner/admin/operator sessions because it contains protocol field names. |

## Viewport Matrix

| Viewport | `/studio/agents` | `/admin/audits` | `/talent` | `/checkout` | `/forbidden` |
| --- | --- | --- | --- | --- | --- |
| 390 | Pass | Browser login blocked; CSS/code/test pass | Pass | Pass | Pass |
| 768 | Pass | Browser login blocked; CSS/code/test pass | Pass | Pass | CSS/build pass |
| 1024 | Pass | Browser login blocked; CSS/code/test pass | Pass | Pass | CSS/build pass |
| 1440 | Pass after CSS fix | Browser login blocked; CSS/code/test pass | Pass after CSS fix | Pass after CSS fix | CSS/build pass |
| 2048 | Pass after CSS fix | Browser login blocked; CSS/code/test pass | Pass after CSS fix | Pass after CSS fix | CSS/build pass |

## Checks Already Confirmed

- Employer market does not display pending n8n worker `dw-seed-pending-n8n-001`.
- Employer market does not display adapter failed worker `dw-seed-adapter-failed-001`.
- Employer market and checkout body did not expose `dispatchUrl`, `productionWebhookUrl`, `testWebhookUrl`, `secretRef`, `adapterConfig`, or `taskToken` during spot checks.
- Pending checkout service shows unavailable messaging and does not create a sellable order path from that task id.
- Checkout dispatch now binds `product-dw-*` orders to the purchased digital worker via worker resolver before creating dispatch execution.
- Owner-visible test failure copy masks URLs, credential-like field names, and long run ids.
- Admin review queue adapter test summaries now mask URLs and credential-like field names before display.
- Admin header action links now share button styling and mobile full-width behavior.
- Checkout hero facts allow wrapping so service names are not hidden by single-line ellipsis.
- Blueprint top navigation no longer uses full-viewport negative margins, preventing 1440/2048 horizontal overflow.
- Owner digital-worker table now wraps into a 3-column two-row layout on PC workbench widths, preventing fixed-column overflow.

## Blocking Criteria

The following remain release-blocking until manually checked across the full visual viewport matrix:

- Actual 390/768/1024/1440/2048 browser screenshots for `/admin/audits` after logging in as operator/admin.
- External provider real-account tests for Coze、百炼、Dify、FastGPT、龙虾、Hermes after product/provider identities and API credentials are confirmed.
- Callback public protocol copy must stay aligned with implementation before third-party onboarding.

## Next Pass

After a valid operator/admin test credential is available, rerun `/admin/audits` at 390, 768, 1024, 1440, and 2048 widths and attach pass/fail findings here.
