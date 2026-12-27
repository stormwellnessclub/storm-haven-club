import { useEffect, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRoles } from "@/hooks/useUserRoles";
import {
  hasSavedSignIn, loadedAuthScope, moveMainSignInToFrontDesk, scopeForLocation, setTabScopeFlag,
} from "@/lib/tabAuthScope";

/**
 * Keeps the Front Desk sign-in and the main (Admin) sign-in apart.
 *
 * A window picks its sign-in when it loads. When someone moves between Front
 * Desk pages and Admin pages inside one window (for example a front desk
 * account signing in on the ordinary sign-in page), the window reloads once so
 * it uses the right sign-in instead of sharing the other side's.
 */
export function AuthScopeGuard({ children }: { children: ReactNode }) {
  const location = useLocation();
  const loaded = loadedAuthScope();
  const wanted = scopeForLocation(location.pathname, location.search, loaded === "frontdesk");

  if (wanted === loaded) return <>{children}</>;
  return wanted === "frontdesk" ? <EnterFrontDesk /> : <LeaveFrontDesk />;
}

function reloadInto(scope: "frontdesk" | "main") {
  setTabScopeFlag(scope);
  window.location.replace(window.location.href);
}

function Switching() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-accent" />
    </div>
  );
}

function LeaveFrontDesk() {
  useEffect(() => { reloadInto("main"); }, []);
  return <Switching />;
}

function EnterFrontDesk() {
  const { user, authReady } = useAuth();
  const { roles, resolved, error } = useUserRoles();

  useEffect(() => {
    if (!authReady) return;
    let mainSignedIn = false;
    try { mainSignedIn = !!user && hasSavedSignIn(window.localStorage, "main"); } catch { /* storage unavailable */ }
    if (!mainSignedIn) { reloadInto("frontdesk"); return; }
    if (!resolved && !error) return; // wait to learn whose sign-in this is
    // Only an account that can use nothing but Front Desk takes its sign-in
    // along. An admin or manager keeps theirs in Admin and signs in to Front
    // Desk separately.
    const frontDeskOnly = resolved && roles.length === 1 && roles[0] === "front_desk";
    if (frontDeskOnly) {
      try { moveMainSignInToFrontDesk(window.localStorage); } catch { /* storage unavailable */ }
    }
    reloadInto("frontdesk");
  }, [authReady, user, roles, resolved, error]);

  return <Switching />;
}
