# Support review: automatic replies, the Received button and the alert sound

## Answers to your questions

**Does turning the sound off on one device turn it off everywhere?**
No. Sound off is saved only in the browser where it was pressed. Other computers, tablets and phones keep ringing. Windows open in the same browser on the same computer share the setting.

**Does the automatic after-hours reply mark the message resolved?**
No. The automatic reply leaves the message open and not received, so it stays on the Front Desk list and the bell keeps reminding staff. Afifa's message was the only exception, because you asked for it to be resolved.

**Why did it keep beeping after you pressed Received?**
The bell rings every minute while *any* open message has not been marked Received. The records for tonight show:

- The 7:15 PM Membership message was marked Received at 7:17 PM.
- Afifa's 8:57 PM message was never marked Received. It stayed unreceived until it was resolved at 9:33 PM, so every station kept ringing for it during that time.

So you were not clicking it wrong. The screen never told you a second message was still waiting, and a few other gaps made it worse (below).

## What I found that needs fixing

1. Pressing Received gives a "reminder silenced" message even when another message is still unreceived, so the bell keeps going with no explanation.
2. Other open windows and devices only learn about Received at their next once-a-minute check, so they can ring one more time.
3. Replying to a message does not count as Received. Staff can answer and the bell still rings until Received or Resolved is pressed.
4. When the automatic after-hours reply goes out, staff cannot see on the message that it was sent.
5. The sound on/off button in other open windows of the same browser shows the old setting until the page is reloaded.
6. A café order reminder uses the same sound every five minutes while an order is open, and Received does not affect it. Nothing tells staff which one is ringing.

## What I will change

1. **Clear feedback on Received.** After pressing Received, the message says either "Reminder silenced" or "Received — 1 other message is still waiting", and the waiting message is highlighted at the top of the list. Same on Admin check-in, Front Desk and the Support Inbox.
2. **Bell stops everywhere straight away.** When anyone marks a message Received, replies or resolves it, every open window and device updates within a second or two, without waiting for the next check.
3. **A staff reply counts as Received.** If the client writes again, the bell starts again, as it does today. The automatic after-hours reply never counts as Received.
4. **Automatic reply shown to staff.** A small note on the message in Front Desk and the Support Inbox: "Automatic after-hours reply sent" with the time. The message stays open and waiting.
5. **Sound button stays in step** across windows of the same browser.
6. **Say what is ringing.** The alert strip at the top names the cause: support message waiting, or café order waiting.
7. **Sound off stays per device.** I will leave this as it is, so one person silencing a phone cannot silence the front desk. Tell me if you would rather have one shared switch.

## Review and checks (mobile and desktop)

Using test accounts and test messages only, never real clients, and no real emails or texts:

- Send a support message from the member and non-member Support pages on a phone-sized and a desktop screen; check layout, sending and the confirmation.
- Check the Front Desk list, Admin check-in panel and Support Inbox on both sizes.
- Confirm a message sent during open hours gets no automatic reply.
- Confirm a message sent after closing and on each holiday (Dec 24, Dec 25, Dec 31, Jan 1) gets exactly one automatic reply, stays open, stays on the Front Desk list and keeps the bell reminding.
- Confirm Received in one window stops the bell in a second window, and that a new client message starts it again.
- Fix anything else the review turns up and tell you what it was.

The live review itself has not been done yet; it is the first step once you approve.

## Technical details

- Reminder source: `AdminSupportChime` plays every 60 s while `unacknowledgedCount > 0` (all `open`/`in_progress` rows with `acknowledged_at IS NULL`), from `useAdminSupportNotifications` / `kiosk_support_notification_counts_impl`.
- Add an `UPDATE` listener on `email_conversations` (already in the realtime publication) to the existing `global-support-chime` channel to invalidate the notification and list queries.
- Migration: `kiosk_send_staff_reply` also sets `acknowledged_at/by/by_name` when unset; the existing `trg_clear_conversation_ack` trigger keeps clearing it on a new member message. `finish_support_acknowledgement` and `support-after-hours` remain unchanged regarding status and acknowledgement.
- Staff-readable automatic-reply marker: a staff-role `SELECT` policy (or a guarded read function) on `support_acknowledgements` limited to `conversation_id`, `status`, `sent_at`; shown in `CheckInSupportPanel`, `FrontDesk` `KioskSupportPanel` and `EmailManagement`.
- Received toast reads the refreshed unacknowledged count; shared helper used by the three places that call `kiosk_acknowledge_conversation`.
- `ChimeSoundControls` listens to the `storage` event for `admin-chime-muted`; mute stays in `localStorage`.
- `SupportAlertBanner` / café banner wording names the waiting item; no change to café reminder timing.
- Tests: rule test for "staff reply acknowledges, member message clears, automatic reply does not"; existing `support-after-hours` tests kept; two-window Playwright check with test sign-ins.
