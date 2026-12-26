/**
 * Keeps a record of every time a browser loses its sign-in without the
 * Sign out button being pressed, so staff can be told why it happened.
 *
 * A browser that has just been signed out can no longer write to the database,
 * so the note waits in this browser and is saved at the next sign-in.
 */
const PENDING_KEY = "storm:unexpected-signouts";
const MAX_PENDING = 10;

export interface PendingSignOut {
  happened_at: string;
  reason: string;
  route: string;
  user_id: string | null;
}

let nextReason: string | null = null;
let deliberate = false;

/** Call just before a sign-out the person asked for. */
export function markDeliberateSignOut() {
  deliberate = true;
}

/** Call just before the app itself drops a sign-in, with the reason. */
export function noteSignOutReason(reason: string) {
  nextReason = reason.slice(0, 300);
}

function readPending(): PendingSignOut[] {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Called when the app sees a sign-out happen. Returns the note it kept, if any. */
export function recordSignedOut(userId: string | null): PendingSignOut | null {
  if (deliberate) {
    deliberate = false;
    nextReason = null;
    return null;
  }
  // A sign-out with nobody signed in is not a lost sign-in.
  if (!userId) {
    nextReason = null;
    return null;
  }
  const entry: PendingSignOut = {
    happened_at: new Date().toISOString(),
    reason: nextReason ?? "Signed out without the Sign out button (sign-in ended or was refused)",
    route: typeof window !== "undefined" ? window.location.pathname.slice(0, 200) : "",
    user_id: userId,
  };
  nextReason = null;
  try {
    const all = [...readPending(), entry].slice(-MAX_PENDING);
    localStorage.setItem(PENDING_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
  return entry;
}

/** Hands back the waiting notes for this account and removes them from the browser. */
export function takePendingSignOuts(userId: string): PendingSignOut[] {
  const all = readPending();
  const mine = all.filter((e) => e.user_id === userId);
  if (mine.length === 0) return [];
  try {
    const rest = all.filter((e) => e.user_id !== userId);
    if (rest.length) localStorage.setItem(PENDING_KEY, JSON.stringify(rest));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    /* storage unavailable */
  }
  return mine;
}
