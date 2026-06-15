# Page Smoke Checklist

Use this checklist before beta launch and after any database, auth, or adapter change.

## URLs

- `/talent`
- `/checkout`
- `/tasks`
- `/studio`
- `/studio/agents`
- `/admin`
- `/admin/audits`
- `/admin/refunds`

## Acceptance

Each URL must return one of:

- `200` with normal page content.
- `302` or `307` to `/login` for auth-protected pages.
- A stable degraded page with a retry path.

Page HTML must not include:

- `Failed query`
- `mysql://`
- `DATABASE_URL`
- `password_hash`
- raw stack traces
- SQL statements or SQL params
- `adapterConfig`
- `taskToken`
- `secretRef`

## Browser Pass

Run visual checks in Chrome, Safari, and Edge for:

- top navigation alignment;
- login/register card layout;
- marketplace product rows;
- checkout service selector;
- studio agent listing form;
- no overlapping text at desktop and mobile widths.
