import { canAccessPage, getDefaultAdminPage, type AppRole } from "@/lib/permissions";

/** A page inside this site, or null. Never another website. */
export function safeInternalPath(target: string | null | undefined): string | null {
  return target && target.startsWith("/") && !target.startsWith("//") && !target.includes("\\") ? target : null;
}

/** Where staff go after signing in: the page they asked for when they may open it, otherwise their staff home. */
export function staffLandingPage(roles: AppRole[], requested: string | null): string {
  const home = getDefaultAdminPage(roles);
  const path = requested?.split(/[?#]/)[0];
  if (!requested || !path || path === "/" || path === "/auth" || path === "/admin") return home;
  if (path.startsWith("/admin/") && !canAccessPage(roles, path)) return home;
  return requested;
}
