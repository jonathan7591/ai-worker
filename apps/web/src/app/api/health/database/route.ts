import { createDatabaseHealthResponse } from "../../../../services/readiness/database-health-response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  return createDatabaseHealthResponse();
}
