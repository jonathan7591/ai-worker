#!/usr/bin/env node

const forbidden = [
  "Failed query",
  "mysql://",
  "DATABASE_URL",
  "password_hash",
  "SELECT ",
  "INSERT ",
  "UPDATE ",
  "DELETE ",
  "adapterConfig",
  "taskToken",
  "secretRef"
];

const pagePaths = [
  "/talent",
  "/checkout",
  "/tasks",
  "/studio",
  "/studio/agents",
  "/admin",
  "/admin/audits",
  "/admin/refunds"
];

const baseUrl = normalizeBaseUrl(process.env.BASE_URL);

if (!baseUrl) {
  fail("BASE_URL is required. Example: BASE_URL=http://localhost:3000 pnpm --dir apps/web smoke:launch");
}

const failures = [];

await checkHealth("/api/health/database");
await checkBetaLaunchReadiness("/api/health/beta-launch");

for (const path of pagePaths) {
  await checkPage(path);
}

if (failures.length > 0) {
  console.error("Launch smoke failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log(`Launch smoke passed for ${baseUrl}`);

async function checkHealth(path) {
  const response = await fetchPath(path);
  const body = await safeReadText(response);

  if (response.status !== 200 && response.status !== 503) {
    failures.push(`${path} returned ${response.status}; expected 200 or 503`);
  }

  assertNoForbidden(path, body);

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    failures.push(`${path} returned non-JSON content-type: ${contentType || "<empty>"}`);
    return;
  }

  try {
    JSON.parse(body);
  } catch (error) {
    failures.push(`${path} returned invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function checkBetaLaunchReadiness(path) {
  const response = await fetchPath(path);
  const body = await safeReadText(response);

  if (response.status !== 200 && response.status !== 503) {
    failures.push(`${path} returned ${response.status}; expected 200 or 503`);
  }

  assertNoForbidden(path, body);

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    failures.push(`${path} returned non-JSON content-type: ${contentType || "<empty>"}`);
    return;
  }

  let payload;
  try {
    payload = JSON.parse(body);
  } catch (error) {
    failures.push(`${path} returned invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
    return;
  }

  const issues = Array.isArray(payload?.readiness?.issues) ? payload.readiness.issues : [];
  const blockers = issues.filter((issue) => issue?.severity === "blocker");
  if (blockers.length > 0) {
    failures.push(`${path} has ${blockers.length} beta launch blocker(s): ${blockers.map((issue) => issue.code || issue.message).join(", ")}`);
  }
}

async function checkPage(path) {
  const response = await fetchPath(path);

  if (isAllowedLoginRedirect(response)) {
    console.log(`${path} allowed login redirect: ${response.status} ${response.headers.get("location")}`);
    return;
  }

  if (response.status !== 200) {
    failures.push(`${path} returned ${response.status}; expected 200 or login redirect`);
    await safeReadText(response);
    return;
  }

  const body = await safeReadText(response);
  assertNoForbidden(path, body);
}

async function fetchPath(path) {
  const url = new URL(path, baseUrl);

  try {
    return await fetch(url, {
      redirect: "manual",
      headers: {
        "accept": "text/html,application/json"
      }
    });
  } catch (error) {
    failures.push(`${path} request failed: ${error instanceof Error ? error.message : String(error)}`);
    return new Response("", { status: 599 });
  }
}

async function safeReadText(response) {
  try {
    return await response.text();
  } catch (error) {
    failures.push(`Could not read response body: ${error instanceof Error ? error.message : String(error)}`);
    return "";
  }
}

function assertNoForbidden(path, body) {
  for (const marker of forbidden) {
    if (body.includes(marker)) {
      failures.push(`${path} leaked forbidden marker: ${marker}`);
    }
  }
}

function isAllowedLoginRedirect(response) {
  if (response.status !== 302 && response.status !== 307) {
    return false;
  }

  const location = response.headers.get("location");
  if (!location) {
    return false;
  }

  try {
    const loginUrl = new URL(location, baseUrl);
    return loginUrl.pathname === "/login";
  } catch {
    return location.startsWith("/login");
  }
}

function normalizeBaseUrl(value) {
  if (!value) {
    return "";
  }

  try {
    const url = new URL(value);
    url.pathname = url.pathname.replace(/\/+$/, "");
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return "";
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
