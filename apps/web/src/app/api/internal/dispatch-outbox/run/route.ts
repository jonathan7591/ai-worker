import { NextResponse } from "next/server";
import { createDefaultFulfillmentRepositories } from "../../../../../services/fulfillment/dispatch-orchestrator";
import { runDispatchOutboxOnce } from "../../../../../services/fulfillment/dispatch-outbox-service";
import {
  getRequiredInternalJobToken,
  resolvePlatformSignatureSecret
} from "../../../../../services/readiness/production-gates";
import { withApiErrorBoundary } from "../../../../../services/api/api-error";

export const runtime = "nodejs";

async function postHandler(request: Request) {
  const auth = request.headers.get("authorization");
  const expected = getRequiredInternalJobToken();
  if (expected && auth !== `Bearer ${expected}`) {
    return NextResponse.json({ ok: false, reason: "Unauthorized" }, { status: 401 });
  }

  const result = await runDispatchOutboxOnce({
    repositories: createDefaultFulfillmentRepositories(),
    workerId: "internal-dispatch-runner",
    secretResolver: resolveSecret
  });

  return NextResponse.json({ ok: true, ...result });
}

export const POST = withApiErrorBoundary(postHandler);

async function resolveSecret(secretRef: string): Promise<string> {
  return resolvePlatformSignatureSecret(secretRef);
}
