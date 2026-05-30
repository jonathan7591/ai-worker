import type { OrderLifecycleSnapshot } from "@ai-worker-market/shared";
import type { AdminOrderAction } from "../fulfillment/admin-order-action-service";
import type { CurrentUser, PlatformRole } from "./session-service";

export function hasRole(user: CurrentUser | null, roles: PlatformRole[]): user is CurrentUser {
  return Boolean(user && roles.includes(user.role));
}

export function canUseEmployerFeatures(user: CurrentUser | null): user is CurrentUser {
  return hasRole(user, ["employer"]);
}

export function canReadUserOrder(user: CurrentUser | null, order: Pick<OrderLifecycleSnapshot, "employerId">): user is CurrentUser {
  return Boolean(user && user.role === "employer" && order.employerId === user.userId);
}

export function canMutateUserOrder(user: CurrentUser | null, order: Pick<OrderLifecycleSnapshot, "employerId">): user is CurrentUser {
  return canReadUserOrder(user, order);
}

export function canReadOwnerOrder(user: CurrentUser | null, order: Pick<OrderLifecycleSnapshot, "ownerId">): user is CurrentUser {
  return Boolean(user && user.role === "owner" && user.ownerId && order.ownerId === user.ownerId);
}

export function canUseAdmin(user: CurrentUser | null): user is CurrentUser {
  return hasRole(user, ["operator", "admin"]);
}

export function canPerformAdminOrderAction(user: CurrentUser | null, action: AdminOrderAction): user is CurrentUser {
  if (!user) return false;
  if (action === "mark_settled") return user.role === "admin";
  return user.role === "operator" || user.role === "admin";
}

export function getRoleLabel(role: PlatformRole): string {
  if (role === "employer") return "普通雇主";
  if (role === "owner") return "数字员工拥有者";
  if (role === "operator") return "平台运营";
  return "平台管理员";
}
