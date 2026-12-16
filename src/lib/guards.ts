import { redirect } from "@tanstack/react-router";
import { getSessionUser } from "@/services/session";
import type { Role } from "@/types";

/** Page gate for routes that run only in the browser (ssr: false). The API layer checks the role again. */
export function requireRole(role: Role) {
  const user = getSessionUser();
  if (!user) throw redirect({ to: role === "admin" ? "/admin/login" : "/login" });
  if (user.role !== role) {
    throw redirect({ to: user.role === "admin" ? "/admin/dashboard" : "/student/home" });
  }
  return { user };
}
