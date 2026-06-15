# 2026-06 Beta Launch Runbook

This runbook is the go/no-go checklist for the June 2026 beta launch. Use it before opening external traffic, immediately after deploy, and during rollback decisions.

## Release Owner

- Operations owner: 运维 Agent
- Engineering owner: 技术总监 Agent
- Required evidence: migration confirmation, database health status, launch smoke output, and API replay checks

## Required Migrations

Confirm these migrations have run against the target production or beta database before deploy traffic is enabled:

- `0003_idempotency_keys.sql`
- `0004_dispatch_outbox_columns.sql`
- `0005_callback_receipt_hash.sql`

Go/no-go:

- GO when all three migrations are present in the migration history and the application build was produced from the matching code version.
- NO-GO when any migration is missing, partially applied, or applied against the wrong database.

## Pre-Deploy Checks

1. Confirm the deployment uses the intended `DATABASE_URL`.
2. Confirm no secret values are printed in deploy logs.
3. Run the application build:

```bash
pnpm --dir apps/web build
```

4. Start the release candidate against the target database.
5. Run the launch smoke script:

```bash
BASE_URL=https://<beta-or-production-host> pnpm --dir apps/web smoke:launch
```

## Required Health Checks

Check:

- `/api/health/database`
- `/api/health/beta-launch`

Expected:

- `200` with JSON when the database is healthy.
- `/api/health/beta-launch` returns `200` only when beta blockers are clear.
- `503` with JSON is allowed only during known database unavailability, controlled rollback validation, or before closed rehearsal evidence is complete.
- Response body must not expose SQL, credentials, tokens, adapter internals, or environment variable names.

Go/no-go:

- GO when both endpoints return `200` after deploy and `/api/health/beta-launch` reports zero blockers.
- NO-GO when either endpoint is unreachable, returns malformed JSON, leaks sensitive strings, or `/api/health/beta-launch` reports blockers.

## Required Page Smoke

Check:

- `/talent`
- `/checkout`
- `/studio/agents`
- `/admin`

Expected:

- Public pages return `200` and render controlled content.
- Auth-protected pages may return `302` to the login page.
- Any `200` response must not expose raw database errors or sensitive strings.

Run:

```bash
BASE_URL=https://<beta-or-production-host> pnpm --dir apps/web smoke:launch
```

## Required API Smoke

Before external beta traffic, engineering must confirm:

- Checkout order creation returns the same response for an idempotent replay.
- Task dispatch returns the same response for an idempotent replay.
- Agent callback replay returns the recorded result for the same callback payload.
- Same idempotency or callback key with a conflicting payload returns a conflict response.

Evidence may come from targeted tests, local smoke scripts, or beta API calls using non-production test accounts.

## Forbidden Leak Strings

Smoke output must fail if any checked response contains:

- `Failed query`
- `mysql://`
- `DATABASE_URL`
- `password_hash`
- `adapterConfig`
- `taskToken`
- `secretRef`

Treat any match as a launch blocker until the response path is contained.

## Post-Deploy Monitoring

For the first 30 minutes after deploy:

1. Check `/api/health/database` at least once per minute.
2. Check `/api/health/beta-launch` after any seed, migration, role-account, adapter, or rehearsal data change.
3. Watch application logs for raw SQL errors, unhandled exceptions, auth failures, duplicate order writes, duplicate dispatches, and callback conflicts.
4. Re-run `smoke:launch` after any config or database change.

## Rollback Rule

If `/api/health/database` returns `503` for 3 consecutive checks after deploy:

1. Stop external traffic.
2. Roll back the release to the previous stable version.
3. Keep the database available for investigation; do not run ad hoc corrective migrations during the incident.
4. Record the failing health responses, deploy version, migration state, and smoke output.

## Final Go/No-Go

GO only when all are true:

- Required migrations are confirmed.
- Build passes.
- `/api/health/database` returns `200`.
- `/api/health/beta-launch` returns `200` with zero blockers.
- `smoke:launch` passes against the target host.
- Checkout idempotent replay, dispatch idempotent replay, and callback replay have evidence.
- No forbidden leak strings appear in checked responses.

Otherwise, hold the launch.
