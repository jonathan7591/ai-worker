import { NextResponse } from "next/server";
import {
  checkDatabaseHealth,
  type DatabaseHealthResult
} from "./database-health";

type DatabaseHealthChecker = () => Promise<DatabaseHealthResult>;

export async function createDatabaseHealthResponse(
  healthChecker: DatabaseHealthChecker = checkDatabaseHealth
): Promise<Response> {
  const database = await healthChecker();
  const isHealthy = database.status === "ok";

  return NextResponse.json({
    ok: isHealthy,
    database
  }, {
    status: isHealthy ? 200 : 503
  });
}
