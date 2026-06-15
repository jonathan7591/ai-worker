import { createBetaLaunchReadinessResponse } from "../../../../services/readiness/beta-launch-readiness-response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return createBetaLaunchReadinessResponse();
}
