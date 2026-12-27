/**
 * Tab-scoped auth sessions for Front Desk / Kiosk windows.
 *
 * Problem: the Supabase client persists its session in localStorage, which is
 * shared by every window of the browser profile. That makes it impossible to be
 * signed into Admin in one window and Front Desk in another on the same machine.
 *
 * Fix: when a window is opened on a front-desk/kiosk route (or /auth?scope=frontdesk),
 * we mark that tab and transparently redirect ONLY the Supabase auth keys ("sb-*")
 * to their own prefixed keys, shared by this browser's front desk windows and kept
 * after the window closes. We also namespace the auth client's
 * BroadcastChannel so auth events cannot leak between Admin and Front Desk.
 * Every other localStorage key, and every unmarked tab, behaves as before.
 *
 * This module must be imported before the Supabase client module is evaluated.
 */

const SCOPE_FLAG = "tab-auth-scope";
const PREFIX = "fdscope::";
const CHANNEL_PREFIX = "frontdesk::";

export type AuthScope = "frontdesk" | "main";

/**
 * Which sign-in a window uses is decided by the page it is on:
 * Front Desk and kiosk pages (and the Front Desk sign-in page) always use the
 * Front Desk sign-in, Admin pages always use the main sign-in, and any other
 * page keeps whichever one the window was already using.
 */
export function scopeForLocation(pathname: string, search: string, flagged: boolean): AuthScope {
  const isFrontDeskPath =
    pathname === "/frontdesk" ||
    pathname.startsWith("/frontdesk/") ||
    pathname === "/front-desk" ||
    pathname === "/kiosk" ||
    pathname.startsWith("/kiosk/");
  if (isFrontDeskPath || new URLSearchParams(search).get("scope") === "frontdesk") return "frontdesk";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "main";
  return flagged ? "frontdesk" : "main";
}

function detectFrontDeskTab(): boolean {
  try {
    const flagged = sessionStorage.getItem(SCOPE_FLAG) === "frontdesk";
    const scope = scopeForLocation(window.location.pathname, window.location.search, flagged);
    // A window opening Front Desk for the first time while this browser holds
    // only a main sign-in: load on the main sign-in so AuthScopeGuard can hand
    // a front desk account's sign-in over instead of asking it to sign in again.
    if (
      scope === "frontdesk" && !flagged &&
      !hasSavedSignIn(window.localStorage, "frontdesk") && hasSavedSignIn(window.localStorage, "main")
    ) {
      return false;
    }
    setTabScopeFlag(scope);
    return scope === "frontdesk";
  } catch {
    /* storage unavailable — fall through */
  }
  return false;
}

/** Remembers which sign-in this window should use after its next page load. */
export function setTabScopeFlag(scope: AuthScope): void {
  try {
    if (scope === "frontdesk") sessionStorage.setItem(SCOPE_FLAG, "frontdesk");
    else sessionStorage.removeItem(SCOPE_FLAG);
  } catch {
    /* storage unavailable */
  }
}

export function isFrontDeskScopedTab(): boolean {
  try {
    return sessionStorage.getItem(SCOPE_FLAG) === "frontdesk";
  } catch {
    return false;
  }
}

const SIGN_IN_KEY = /^sb-.*-auth-token$/;

/** True when this browser holds a saved sign-in for that side (main = Admin and members). */
export function hasSavedSignIn(real: Storage, scope: AuthScope): boolean {
  for (let i = 0; i < real.length; i++) {
    const k = real.key(i);
    if (!k) continue;
    const name = scope === "frontdesk" ? (k.startsWith(PREFIX) ? k.slice(PREFIX.length) : null) : k;
    if (name && SIGN_IN_KEY.test(name)) return true;
  }
  return false;
}

/**
 * A front desk account that signed in on the ordinary sign-in page is holding
 * the main sign-in. Hand it over to the Front Desk side, so the main sign-in is
 * free for Admin and the two can never sign each other out.
 */
export function moveMainSignInToFrontDesk(real: Storage): void {
  const mainKeys: string[] = [];
  for (let i = 0; i < real.length; i++) {
    const k = real.key(i);
    if (k && isAuthKey(k)) mainKeys.push(k);
  }
  for (const k of mainKeys) {
    const value = real.getItem(k);
    if (value !== null) real.setItem(PREFIX + k, value);
    real.removeItem(k);
  }
}

/** Auth keys written by the Supabase client. */
function isAuthKey(key: string): boolean {
  return key.startsWith("sb-");
}

/**
 * Front desk sign-ins are kept in the browser's lasting storage under their own
 * prefix, so they stay separate from the Admin sign-in ("sb-*") but survive a
 * closed window or a restarted computer. They used to live in per-tab storage,
 * which made every reopened front desk window ask for the password again.
 */
export function createScopedAuthStorage(real: Storage): Storage {
  const visibleKeys = (): string[] => {
    const keys: string[] = [];
    for (let i = 0; i < real.length; i++) {
      const k = real.key(i);
      if (!k) continue;
      if (k.startsWith(PREFIX)) keys.push(k.slice(PREFIX.length));
      else if (!isAuthKey(k)) keys.push(k);
    }
    return keys;
  };

  return {
    get length() {
      return visibleKeys().length;
    },
    key(index: number): string | null {
      return visibleKeys()[index] ?? null;
    },
    getItem(key: string): string | null {
      return real.getItem(isAuthKey(key) ? PREFIX + key : key);
    },
    setItem(key: string, value: string): void {
      real.setItem(isAuthKey(key) ? PREFIX + key : key, value);
    },
    removeItem(key: string): void {
      real.removeItem(isAuthKey(key) ? PREFIX + key : key);
    },
    clear(): void {
      // Clear the front desk sign-in and other keys; never the Admin sign-in.
      const doomed: string[] = [];
      for (let i = 0; i < real.length; i++) {
        const k = real.key(i);
        if (k && !isAuthKey(k)) doomed.push(k);
      }
      doomed.forEach((k) => real.removeItem(k));
    },
  };
}

/**
 * A front desk window that is open while this update arrives still holds its
 * sign-in in per-tab storage: carry it over once so nobody is signed out.
 */
export function carryOverTabSignIn(tab: Storage, real: Storage): void {
  const tabKeys: string[] = [];
  for (let i = 0; i < tab.length; i++) {
    const k = tab.key(i);
    if (k && k.startsWith(PREFIX)) tabKeys.push(k);
  }
  for (const k of tabKeys) {
    const value = tab.getItem(k);
    if (value !== null && real.getItem(k) === null) real.setItem(k, value);
    tab.removeItem(k);
  }
}

function installTabScopedAuthStorage() {
  const real = window.localStorage;
  try {
    carryOverTabSignIn(window.sessionStorage, real);
  } catch {
    /* storage unavailable */
  }
  const shim = createScopedAuthStorage(real);

  try {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get: () => shim,
    });
  } catch (e) {
    console.warn("[tabAuthScope] Could not install tab-scoped auth storage", e);
  }
}

function installTabScopedAuthBroadcastChannel() {
  const NativeBroadcastChannel = window.BroadcastChannel;
  if (!NativeBroadcastChannel) return;

  class FrontDeskBroadcastChannel extends NativeBroadcastChannel {
    constructor(name: string) {
      super(name.startsWith("sb-") ? CHANNEL_PREFIX + name : name);
    }
  }

  try {
    Object.defineProperty(window, "BroadcastChannel", {
      configurable: true,
      value: FrontDeskBroadcastChannel,
    });
  } catch (error) {
    console.warn("[tabAuthScope] Could not isolate the auth broadcast channel", error);
  }
}

const loadedScope: AuthScope =
  typeof window !== "undefined" && detectFrontDeskTab() ? "frontdesk" : "main";

/** The sign-in this window has been using since it loaded; it only changes with a page load. */
export function loadedAuthScope(): AuthScope {
  return loadedScope;
}

if (loadedScope === "frontdesk") {
  installTabScopedAuthStorage();
  installTabScopedAuthBroadcastChannel();
}
