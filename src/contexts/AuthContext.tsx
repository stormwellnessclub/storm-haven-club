import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isJwtError } from "@/lib/jwtErrorHandler";
import { clearAuthStorage } from "@/lib/authStorage";
import { markDeliberateSignOut, noteSignOutReason, recordSignedOut, takePendingSignOuts } from "@/lib/signOutLog";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  authReady: boolean;
  signUp: (email: string, password: string, metadata?: { first_name?: string; last_name?: string; phone?: string }) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  /** Ends this account's sign-in on every other browser; this one stays signed in. */
  signOutOtherBrowsers: () => Promise<{ error: Error | null }>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    if (user?.email_confirmed_at) {
      void supabase.rpc('claim_verified_spa_guest_bookings');
    }
  }, [user?.id, user?.email_confirmed_at]);

  // Staff-booked spa link: /portal/bookings?intake=<appointment id> (possibly inside ?redirect=).
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const redirect = sp.get("redirect");
      const inner = redirect ? new URLSearchParams(redirect.split("?")[1] || "") : null;
      const id = sp.get("intake") || inner?.get("intake");
      if (id && /^[0-9a-f-]{36}$/i.test(id)) sessionStorage.setItem("spa_claim_appt", id);
      const pending = sessionStorage.getItem("spa_claim_appt");
      if (user && pending) {
        void (supabase.rpc as any)("claim_spa_appointment_link", { _appointment_id: pending }).then(
          ({ data }: { data: boolean }) => { if (data) sessionStorage.removeItem("spa_claim_appt"); },
        );
      }
    } catch { /* non-fatal */ }
  }, [user?.id, user?.email_confirmed_at]);

  useEffect(() => {
    let isMounted = true;
    let initialRestoreDone = false;
    let lastUserId: string | null = null;

    console.info("[AuthContext] Initializing");

    // Set up auth state listener FIRST (synchronous handlers only).
    // Do NOT mark authReady here — only the initial getSession() result is
    // authoritative for "we have finished restoring whatever session exists".
    // Later auth events (TOKEN_REFRESHED, SIGNED_IN, SIGNED_OUT) update state
    // but never flip authReady on their own.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!isMounted) return;
        console.info("[AuthContext] Auth event:", event, "hasSession:", !!nextSession);
        if (event === "SIGNED_OUT") {
          recordSignedOut(lastUserId);
          lastUserId = null;
        } else if (nextSession?.user?.id) {
          const uid = nextSession.user.id;
          const firstSight = lastUserId !== uid;
          lastUserId = uid;
          // Save any waiting "signed out unexpectedly" notes. Deferred: no
          // database calls inside the auth callback.
          if (firstSight) {
            setTimeout(() => {
              const pending = takePendingSignOuts(uid);
              if (pending.length === 0) return;
              void (supabase.from as any)("unexpected_signout_log").insert(
                pending.map((e) => ({
                  user_id: uid,
                  happened_at: e.happened_at,
                  reason: e.reason,
                  route: e.route,
                  user_agent: navigator.userAgent.slice(0, 400),
                })),
              );
            }, 0);
          }
        }
        setSession(nextSession);
        setUser(nextSession?.user ?? null);

        // Once initial restore is complete, any subsequent auth event keeps
        // us ready. Before initial restore, we wait for getSession().
        if (initialRestoreDone) {
          setLoading(false);
        }
      }
    );

    // THEN restore the existing session (single source of truth).
    // Only this path is allowed to flip authReady from false → true.
    supabase.auth.getSession()
      .then(async ({ data: { session: existingSession }, error }) => {
        if (!isMounted) return;

        // If the stored token is structurally bad (e.g. "missing sub claim"
        // from a previous corrupted state in this browser), purge it once
        // here so we don't trap the user in an infinite re-auth loop.
        if (error && isJwtError(error)) {
          console.warn("[AuthContext] Stored session has bad JWT, purging:", error);
          noteSignOutReason(`Saved sign-in was unreadable at start-up: ${error.message}`);
          try { clearAuthStorage(); } catch { /* ignore */ }
          try { await supabase.auth.signOut({ scope: "local" }); } catch { /* ignore */ }
          if (!isMounted) return;
          setSession(null);
          setUser(null);
          initialRestoreDone = true;
          setAuthReady(true);
          setLoading(false);
          return;
        }

        // Defensive check: even when getSession() didn't error, the stored
        // access token may be a malformed JWT carrying a corrupted payload.
        // If we can decode the payload and find no `sub`, treat it as bad.
        if (existingSession?.access_token && !hasValidSubClaim(existingSession.access_token)) {
          console.warn("[AuthContext] Restored session JWT missing sub claim, purging");
          lastUserId = existingSession.user?.id ?? null;
          noteSignOutReason("Saved sign-in was damaged (no account in it)");
          try { clearAuthStorage(); } catch { /* ignore */ }
          try { await supabase.auth.signOut({ scope: "local" }); } catch { /* ignore */ }
          if (!isMounted) return;
          setSession(null);
          setUser(null);
          initialRestoreDone = true;
          setAuthReady(true);
          setLoading(false);
          return;
        }

        console.info("[AuthContext] Restored session:", !!existingSession);
        if (existingSession?.user?.id && !lastUserId) lastUserId = existingSession.user.id;
        setSession(existingSession);
        setUser(existingSession?.user ?? null);
        initialRestoreDone = true;
        setAuthReady(true);
        setLoading(false);
      })
      .catch((error) => {
        // Do NOT clear storage here. Transient JWT/refresh errors during
        // startup must not wipe a valid session — they will be retried by
        // Supabase's own background refresh logic.
        console.warn("[AuthContext] getSession failed, leaving auth state alone:", error);
        if (!isMounted) return;
        initialRestoreDone = true;
        setAuthReady(true);
        setLoading(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signUp = async (
    email: string,
    password: string,
    metadata?: { first_name?: string; last_name?: string; phone?: string }
  ) => {
    const redirectUrl = `${window.location.origin}/`;

    const isNetworkError = (e: any) =>
      !!e && /load failed|failed to fetch|network|fetch/i.test(e.message || "");
    const doSignUp = () =>
      supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirectUrl, data: metadata },
      });

    // Weak mobile signal often drops the request ("Load failed" on iPhone).
    // Retry a few times; if a dropped attempt actually created the account,
    // fall back to signing in with the same password.
    let { data, error } = await doSignUp();
    for (let attempt = 0; attempt < 3 && isNetworkError(error); attempt++) {
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
      ({ data, error } = await doSignUp());
      if (error && /already registered|already exists/i.test(error.message)) {
        const res = await supabase.auth.signInWithPassword({ email, password });
        if (!res.error) return { error: null };
        error = res.error;
      }
    }
    if (isNetworkError(error)) {
      return {
        error: new Error(
          "We couldn't reach the server — your connection looks weak. Please move to a stronger signal or Wi-Fi and try again."
        ) as any,
      };
    }

    // Best-effort: persist phone directly to profiles so it's available
    // immediately, independent of any DB trigger timing.
    if (!error && metadata?.phone && data?.user?.id) {
      try {
        await supabase
          .from("profiles")
          .update({ phone: metadata.phone })
          .eq("user_id", data.user.id);
      } catch (e) {
        console.warn("[AuthContext] Failed to persist signup phone:", e);
      }
    }
    return { error };
  };


  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signOut = async () => {
    // Local scope: only revoke the session on THIS device.
    // A global sign-out would kick the same user out on every other
    // computer/browser they're logged in on.
    markDeliberateSignOut();
    await supabase.auth.signOut({ scope: "local" });
  };

  const signOutOtherBrowsers = async () => {
    // "others" keeps this browser signed in and ends every other sign-in
    // for the same account.
    const { error } = await supabase.auth.signOut({ scope: "others" });
    return { error };
  };

  const resetPassword = async (email: string) => {
    const redirectUrl = `${window.location.origin}/update-password`;
    
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    });
    return { error };
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, authReady, signUp, signIn, signOut, signOutOtherBrowsers, resetPassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

/**
 * Decode the JWT payload (no signature verification — that's the server's job)
 * and confirm a non-empty `sub` claim exists. We do this only as a defense
 * against a known corrupted-storage state that produces "missing sub claim"
 * 403s and traps the client in a half-authenticated state.
 */
function hasValidSubClaim(accessToken: string): boolean {
  try {
    const parts = accessToken.split(".");
    if (parts.length !== 3) return false;
    const payloadJson = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
    const payload = JSON.parse(payloadJson) as { sub?: unknown };
    return typeof payload.sub === "string" && payload.sub.length > 0;
  } catch {
    // If we can't decode it, assume Supabase will handle it; don't purge.
    return true;
  }
}
