# Attach guest spa bookings to the client's account

## What is wrong

Shahad Hilal booked Fire & Ice (Sat Dec 19, 12:45 PM) as a guest at 12:23 AM and created her account at 12:27 AM with the same email. Her appointment is confirmed and paid by card, but it is still saved as a guest booking, so her account shows nothing and she cannot reschedule it herself.

Confirmed from the live records:

- Her appointment has no account attached; her account exists and its email is confirmed.
- The attach step that runs when an account is created ran a moment before the email was marked confirmed, so it skipped her.
- The catch-up step that runs when a client opens her appointments is refused by a safety rule that stops clients editing their own appointment records. The refusal is hidden, so it looks like nothing happened.
- 10 guest bookings are in this state. Two are upcoming: Shahad Hilal (today) and Dorothy Ruppel (Storm Signature Massage, Dec 29). The other eight are completed visits from Nov 20 to Dec 12 (Bianca Storie, Alejandra Vazquez, Jayla Toran, Torrie Taylor, Taylor Shipp, Irma Obeso, Ronnie Collins, Nashwa Alhoussaini).

## Steps

1. Attach the 10 existing bookings to their accounts, along with the intake forms filled in during those guest bookings. Only where the booking email matches exactly one account with a confirmed email. No prices, payments, times or statuses change, and no messages are sent.
2. Fix the catch-up so it works for every future guest: a signed-in client may claim a booking only when it has no account yet and its guest email is her own confirmed email. Every other client edit stays blocked exactly as today.
3. Run the same catch-up when the client dashboard opens, not only on the appointments screen, so the booking appears as soon as she signs in.
4. Stop hiding failures: if the catch-up is refused again, it is recorded so it shows up instead of silently doing nothing.
5. Check: add a test for the claim rule (own confirmed email attaches; someone else's email does not; an already-attached booking cannot be taken), then read back all 10 bookings and confirm Shahad's and Dorothy's appear under their accounts.

## Not included

- No text or email to Shahad or anyone else. Tell me if you want her notified once it shows.
- Her reschedule itself: the front desk can do it now from Appointments.

## Technical details

- Root cause: `claim_my_spa_guest_appointments()` is SECURITY DEFINER, but `trg_guard_spa_appointments_member_update` uses `is_privileged_row_writer()`, which tests `auth.uid()` (still the client) and rejects the `user_id` change; the function's `EXCEPTION WHEN OTHERS` returns 0. `trg_link_spa_guest_appts` on `profiles` fires before `auth.users.email_confirmed_at` is set (profile 05:27:39.004, confirmed 05:27:39.020 UTC).
- Step 1: one `supabase--run_sql` update (runs with no `auth.uid()`, so the guard allows it) on `spa_appointments.user_id`, plus `spa_intake_forms` / `spa_body_wrap_intakes` rows keyed to the `spa_guest_checkouts` id, limited to emails with exactly one confirmed `auth.users` match; `member_id` set only for a non-cancelled linked member.
- Step 2: migration updating `guard_spa_appointments_member_update()` to allow the single transition `OLD.user_id IS NULL -> NEW.user_id = auth.uid()` (optionally `member_id` to the caller's own non-cancelled member) when `lower(trim(OLD.guest_email))` equals the caller's confirmed `auth.users` email and no other column changes; `guard_member_field_tamper` already passes inside the definer function. Replace the blanket exception handler in the claim function with a logged warning.
- Step 3: call the claim RPC from the shared dashboard appointment hooks (`useMySpaAppointments` already calls it; add to the upcoming-bookings path used on `/portal` and `/member`).
- Step 5: test under `src/test` beside existing spa tests; live read-back by query.
