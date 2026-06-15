import { NextResponse } from "next/server";
import { listAdminOrders } from "../../../../services/fulfillment/admin-order-read-model";
import { getCurrentUser } from "../../../../services/auth/session-service";
import { canUseAdmin } from "../../../../services/auth/rbac";
import { withApiErrorBoundary } from "../../../../services/api/api-error";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function getHandler(request: Request) {
  const currentUser = await getCurrentUser(request);
  if (!currentUser) {
    return NextResponse.json({ ok: false, reason: "请先登录后继续" }, { status: 401 });
  }
  if (!canUseAdmin(currentUser)) {
    return NextResponse.json({ ok: false, reason: "你没有平台运营权限" }, { status: 403 });
  }

  const url = new URL(request.url);
  const pageSize = parsePageSize(url.searchParams.get("pageSize"));

  if (pageSize === undefined) {
    return NextResponse.json({ ok: false, reason: "Invalid pageSize" }, { status: 400 });
  }

  try {
    const result = await listAdminOrders({
      pageSize,
      cursor: getOptionalQueryValue(url, "cursor"),
      orderStatus: getOptionalQueryValue(url, "orderStatus"),
      paymentStatus: getOptionalQueryValue(url, "paymentStatus"),
      workOrderStatus: getOptionalQueryValue(url, "workOrderStatus"),
      ownerId: getOptionalQueryValue(url, "ownerId"),
      employerId: getOptionalQueryValue(url, "employerId")
    });

    return NextResponse.json({
      ok: true,
      ...result
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Invalid cursor") {
      return NextResponse.json({ ok: false, reason: "Invalid cursor" }, { status: 400 });
    }

    throw error;
  }
}

export const GET = withApiErrorBoundary(getHandler);

function parsePageSize(value: string | null): number | undefined {
  if (value === null || value === "") return 20;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1) return undefined;
  return Math.min(parsed, 100);
}

function getOptionalQueryValue(url: URL, key: string): string | undefined {
  const value = url.searchParams.get(key)?.trim();
  return value || undefined;
}
