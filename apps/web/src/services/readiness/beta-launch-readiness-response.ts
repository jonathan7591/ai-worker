import { NextResponse } from "next/server";
import {
  checkBetaLaunchReadiness,
  type BetaLaunchReadinessResult
} from "./beta-launch-readiness";

type BetaLaunchReadinessChecker = () => Promise<BetaLaunchReadinessResult>;

export async function createBetaLaunchReadinessResponse(
  readinessChecker: BetaLaunchReadinessChecker = checkBetaLaunchReadiness
): Promise<Response> {
  try {
    const readiness = await readinessChecker();
    return NextResponse.json({
      ok: readiness.ok,
      readiness
    }, {
      status: readiness.ok ? 200 : 503
    });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      readiness: {
        ok: false,
        stage: "protected",
        checkedAt: new Date().toISOString(),
        summary: {
          blockers: 1,
          warnings: 0,
          listedWorkers: 0,
          listedTaskProducts: 0
        },
        issues: [{
          code: "ENV_PRODUCTION_GATE_FAILED",
          severity: "blocker",
          message: "Beta launch readiness check failed before completion.",
          detail: sanitizeReadinessError(error)
        }]
      }
    }, {
      status: 503
    });
  }
}

function sanitizeReadinessError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/mysql:\/\/[^\s'"]+/gi, "[redacted-mysql-url]")
    .replace(/DATABASE_URL=[^\s'"]+/gi, "DATABASE_URL=[redacted]")
    .replace(/password_hash/gi, "[redacted-password-field]")
    .slice(0, 240);
}
