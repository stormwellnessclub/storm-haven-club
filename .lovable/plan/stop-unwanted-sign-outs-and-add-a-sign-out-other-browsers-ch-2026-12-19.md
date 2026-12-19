# Stop unwanted sign-outs, and add a "sign out other browsers" choice

## Answer to your question

Signing in on another browser is **not** what ends the other sign-ins. I checked the live records:

- Every Sign out button in the club system (admin, front desk, member, trainer) already signs out **only the browser it is pressed in**.
- The system is still holding **42 open sign-ins for your admin account and 33 for the front desk account**, some months old. None of them was ended when a newer one was made.

What the records do show: the front desk computers have had to sign in again every one to five days (for example Dec 2, 7, 9, 11, 12, three times on Dec 14, twice on Dec 17), and your admin account on Dec 15 and today. In every one of those cases the old sign-in was still valid on the system. The **browser itself lost its saved sign-in** without anyone pressing Sign out.

I have not yet confirmed which thing erased it. The app has several "repair" routines that erase the saved sign-in in a browser when they see a sign-in error, and they erase it in exactly the way the records show (the browser forgets, the system does not). That is the leading suspect. The other possibilities are the browser clearing its own saved data, or opening the site at the "www" address versus the plain address, which a browser treats as two separate sign-ins.

One thing that is expected and will stay: admin and front desk opened in **the same browser** share one sign-in, so signing into one there replaces the other. Different browsers or computers do not affect each other.

## What I will do

1. **Find the real cause first.** Reproduce it in the running system: leave a signed-in screen until its sign-in needs renewing, bring it back, and see which routine drops it. Check whether the "www" and plain addresses both keep people on one address.
2. **Stop the app from erasing a good sign-in.** When a sign-in error appears, the app will first try to renew the sign-in quietly. It will only ask the person to sign in again when the system itself says the sign-in is no longer valid. The manual "reset" buttons on the sign-in page stay as they are.
3. **Keep a record whenever a browser is signed out without the button being pressed**: which account, which screen, and the reason. Visible to administrators only, so the next time this happens there is an answer instead of a guess.
4. **Add the choice you asked for.** Sign out keeps working as today (this browser only). Next to it, a second option: **"Sign out of all other browsers"**, which keeps the browser you are on signed in and ends every other sign-in for that account. It asks for confirmation first. Available on the admin and front desk screens; on the front desk account, only an administrator can use it, so one front desk person cannot sign the other computers out by accident.
5. **Check it.** Two browsers signed into the same account: sign out in one, the other stays in. Use "Sign out of all other browsers" in one, the other is asked to sign in again and the first stays in. Add a small automatic test for the "renew first, never erase on a temporary error" rule.

## What does not change

- No one is signed out by this work, and none of the existing open sign-ins are ended.
- The front desk's clock-in with a personal PIN (asked again after 30 minutes without activity) is separate from signing in and stays as it is.
- No messages are sent; no member, billing or booking records are touched.

## Technical details

- Evidence: `auth.sessions` shows 42 (admin) / 33 (front desk) rows, each with one unrevoked refresh token; re-sign-ins from the same browsers while earlier sessions still hold a live token. A `signOut({scope:"local"})` would have deleted the row, so the storage was cleared without a server logout.
- Suspect code: `clearAuthStorage()` is called before `signOut` in `src/lib/jwtErrorHandler.ts` (`handleJwtError`, patterns include "jwt expired" / "token is expired"), `src/lib/secureSupabaseCall.ts`, the startup purge in `src/contexts/AuthContext.tsx`, `ErrorBoundary`, `SessionRepair`.
- Change: on a JWT error call `supabase.auth.refreshSession()` once; clear storage only if the refresh returns a definitive auth error (session not found / refresh token invalid), never on network errors or plain expiry. `SessionRepair` switches from the default (all devices) scope to `local`.
- Logging: small insert-only table for forced sign-outs (user id, route, reason, user agent, time), written just before the clear; RLS: insert own row, read admin only.
- New action: `supabase.auth.signOut({ scope: "others" })` behind a confirm, added to `AdminSidebar` and `FrontDeskShell` (admin role check for the shared front desk account).
- Tests: unit test for the renew-before-clear rule in `src/lib`; Playwright with two browser contexts for both sign-out paths.
