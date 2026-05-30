import { NextResponse } from "next/server";
import { createDefaultFulfillmentRepositories } from "../../../../../services/fulfillment/dispatch-orchestrator";
import { runDispatchOutboxOnce } from "../../../../../services/fulfillment/dispatch-outbox-service";
import {
  getRequiredInternalJobToken,
  resolvePlatformSignatureSecret
} from "../../../../../services/readiness/production-gates";

export const runtime = "nodejs";

export async function POST(request: Request) {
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

async function resolveSecret(secretRef: string): Promise<string> {
  return resolvePlatformSignatureSecret(secretRef);
}
