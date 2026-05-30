import { redirect } from "next/navigation";
import { canUseAdmin } from "./rbac";
import { getCurrentUser, type CurrentUser } from "./session-service";

export async function requireEmployerPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "employer") redirect("/forbidden");
  return user;
}

export async function requireOwnerPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "owner") redirect("/forbidden?type=owner");
  return user;
}

export async function requireAdminPage(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canUseAdmin(user)) redirect("/forbidden");
  return user;
}
