import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {} } }));

import { shouldDropSignIn } from "./jwtErrorHandler";
import { carryOverTabSignIn, createScopedAuthStorage } from "./tabAuthScope";
import { markDeliberateSignOut, noteSignOutReason, recordSignedOut, takePendingSignOuts } from "./signOutLog";

const ADMIN_KEY = "sb-project-auth-token";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    clear: () => map.clear(),
  };
}

describe("a sign-in is dropped only when the sign-in service refuses it", () => {
  it("keeps the sign-in on a dropped connection or a server hiccup", () => {
    expect(shouldDropSignIn({ name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" })).toBe(false);
    expect(shouldDropSignIn({ name: "AuthApiError", status: 500 })).toBe(false);
    expect(shouldDropSignIn({ name: "AuthApiError", status: 429 })).toBe(false);
    expect(shouldDropSignIn(new TypeError("Load failed"))).toBe(false);
    expect(shouldDropSignIn(null)).toBe(false);
  });

  it("drops it when the saved sign-in is refused", () => {
    expect(shouldDropSignIn({ name: "AuthApiError", status: 400, message: "Invalid Refresh Token" })).toBe(true);
    expect(shouldDropSignIn({ name: "AuthSessionMissingError" })).toBe(true);
  });
});

describe("front desk sign-in on a shared browser", () => {
  it("survives a closed window and never touches the admin sign-in", () => {
    const browser = memoryStorage();
    browser.setItem(ADMIN_KEY, "admin");

    const firstWindow = createScopedAuthStorage(browser);
    expect(firstWindow.getItem(ADMIN_KEY)).toBeNull();
    firstWindow.setItem(ADMIN_KEY, "frontdesk");

    // A new front desk window in the same browser starts with nothing of its own.
    const reopened = createScopedAuthStorage(browser);
    expect(reopened.getItem(ADMIN_KEY)).toBe("frontdesk");
    expect(browser.getItem(ADMIN_KEY)).toBe("admin");

    reopened.removeItem(ADMIN_KEY);
    reopened.clear();
    expect(browser.getItem(ADMIN_KEY)).toBe("admin");
  });

  it("carries an open window's sign-in over once, without replacing a newer one", () => {
    const browser = memoryStorage();
    const tab = memoryStorage();
    tab.setItem("fdscope::" + ADMIN_KEY, "open-window");
    carryOverTabSignIn(tab, browser);
    expect(createScopedAuthStorage(browser).getItem(ADMIN_KEY)).toBe("open-window");
    expect(tab.length).toBe(0);

    const otherTab = memoryStorage();
    otherTab.setItem("fdscope::" + ADMIN_KEY, "second-window");
    carryOverTabSignIn(otherTab, browser);
    expect(createScopedAuthStorage(browser).getItem(ADMIN_KEY)).toBe("open-window");
  });
});

describe("unexpected sign-out notes", () => {
  beforeEach(() => localStorage.clear());

  it("keeps no note when the Sign out button was pressed", () => {
    markDeliberateSignOut();
    expect(recordSignedOut("user-1")).toBeNull();
    expect(takePendingSignOuts("user-1")).toEqual([]);
  });

  it("keeps the reason for a sign-out nobody asked for, for that account only", () => {
    noteSignOutReason("Sign-in could not be renewed: Invalid Refresh Token");
    recordSignedOut("user-1");
    recordSignedOut("user-2");
    expect(takePendingSignOuts("user-1").map((e) => e.reason)).toEqual(["Sign-in could not be renewed: Invalid Refresh Token"]);
    expect(takePendingSignOuts("user-1")).toEqual([]);
    expect(takePendingSignOuts("user-2")).toHaveLength(1);
  });
});
