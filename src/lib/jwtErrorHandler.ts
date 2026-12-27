/**
 * JWT Error Handler
 * Centralized utility for detecting and handling JWT-specific errors
 * to prevent cascading auth failures from corrupted tokens
 */

import { supabase } from "@/integrations/supabase/client";
import { clearAuthStorage } from "./authStorage";
import { noteSignOutReason } from "./signOutLog";

// Known JWT error patterns that indicate corrupted/invalid tokens
const JWT_ERROR_PATTERNS = [
  "bad_jwt",
  "missing sub claim",
  "invalid claim",
  "jwt expired",
  "jwt malformed",
  "invalid signature",
  "token is expired",
  "invalid token",
  "JWTExpired",
  "JWSInvalid",
  "JWTClaimValidationFailed",
];

/**
 * Check if an error is a JWT-specific error
 */
export function isJwtError(error: unknown): boolean {
  if (!error) return false;

  // Handle Error objects
  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return JWT_ERROR_PATTERNS.some(pattern => 
      message.includes(pattern.toLowerCase())
    );
  }

  // Handle Supabase error objects
  if (typeof error === "object" && error !== null) {
    const errorObj = error as Record<string, unknown>;
    
    // Check error_code field
    if (typeof errorObj.error_code === "string") {
      if (errorObj.error_code === "bad_jwt") return true;
    }
    
    // Check message field
    if (typeof errorObj.message === "string") {
      const message = errorObj.message.toLowerCase();
      return JWT_ERROR_PATTERNS.some(pattern => 
        message.includes(pattern.toLowerCase())
      );
    }

    // Check error field (nested error object)
    if (typeof errorObj.error === "string") {
      const message = errorObj.error.toLowerCase();
      return JWT_ERROR_PATTERNS.some(pattern => 
        message.includes(pattern.toLowerCase())
      );
    }
  }

  // Handle string errors
  if (typeof error === "string") {
    const message = error.toLowerCase();
    return JWT_ERROR_PATTERNS.some(pattern => 
      message.includes(pattern.toLowerCase())
    );
  }

  return false;
}

/**
 * Decide whether a failed renewal means the sign-in is really over.
 * Only a clear answer from the sign-in service counts (the saved sign-in was
 * refused); a dropped connection, a timeout or a server hiccup never does.
 */
export function shouldDropSignIn(refreshError: unknown): boolean {
  if (!refreshError || typeof refreshError !== "object") return false;
  const err = refreshError as { status?: unknown; name?: unknown };
  if (err.name === "AuthRetryableFetchError") return false;
  if (err.name === "AuthSessionMissingError") return true;
  return err.status === 400 || err.status === 401 || err.status === 403;
}

/**
 * Handle a sign-in token error. Renew the sign-in first; the saved sign-in is
 * erased only when the sign-in service itself refuses to renew it.
 * Returns true if the error was a token error, false otherwise.
 */
export async function handleJwtError(
  error: unknown,
  options: { silent?: boolean; redirect?: boolean } = {}
): Promise<boolean> {
  const { silent = false, redirect = true } = options;

  if (!isJwtError(error)) {
    return false;
  }

  let refreshError: unknown = null;
  try {
    const res = await supabase.auth.refreshSession();
    refreshError = res.error;
    if (!res.error && res.data?.session) {
      console.info("[JWT Error Handler] Sign-in renewed after token error");
      return true;
    }
  } catch (e) {
    refreshError = e;
  }

  if (!shouldDropSignIn(refreshError)) {
    console.warn("[JWT Error Handler] Could not renew right now; keeping the sign-in:", refreshError);
    return true;
  }

  console.warn("[JWT Error Handler] Sign-in refused by the server, clearing session:", error);
  noteSignOutReason(`Sign-in could not be renewed: ${describeError(refreshError) || describeError(error)}`);

  clearAuthStorage();

  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch (signOutError) {
    console.warn("[JWT Error Handler] Sign out error (ignored):", signOutError);
  }

  if (!silent) {
    console.info("[JWT Error Handler] Session cleared after a refused renewal");
  }

  if (redirect && typeof window !== "undefined") {
    setTimeout(() => {
      window.location.href = "/auth";
    }, 100);
  }

  return true;
}

function describeError(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error;
  const message = (error as { message?: unknown }).message;
  return typeof message === "string" ? message : "";
}

/**
 * Check if current session has a valid JWT structure
 * Returns false if the session is corrupted or missing required claims
 */
export async function validateSessionJwt(): Promise<{
  valid: boolean;
  error?: string;
}> {
  try {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();

    if (sessionError) {
      if (isJwtError(sessionError)) {
        return { valid: false, error: "Corrupted session token" };
      }
      return { valid: false, error: sessionError.message };
    }

    if (!session) {
      return { valid: true }; // No session is valid (just not authenticated)
    }

    // Validate with server
    const { error: userError } = await supabase.auth.getUser();
    
    if (userError) {
      if (isJwtError(userError)) {
        return { valid: false, error: "Invalid session token" };
      }
      return { valid: false, error: userError.message };
    }

    return { valid: true };
  } catch (error) {
    if (isJwtError(error)) {
      return { valid: false, error: "JWT validation failed" };
    }
    return { valid: false, error: "Session validation failed" };
  }
}

/**
 * Force clear and reset all auth state
 * Use this when you need a guaranteed clean slate
 */
export async function forceAuthReset(): Promise<void> {
  console.info("[JWT Error Handler] Forcing complete auth reset");
  
  // Clear storage
  clearAuthStorage();
  
  // Force sign out
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Ignore
  }
  
  // Clear any remaining auth-related items
  if (typeof window !== "undefined" && window.localStorage) {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      // Never touch the separate Front Desk sign-in kept under "fdscope::".
      if (key && !key.startsWith("fdscope::") && (key.includes("supabase") || key.includes("auth"))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach(key => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore
      }
    });
  }
}
