# Two massages together in Spa Room 4

## Confirmed booking details

Saturday, December 26, 2026, at 11:00 AM Michigan time. Both appointments are 60-minute Storm Signature Massages, in Spa Room 4:

| Guest | Therapist | Phone | Email |
|---|---|---|---|
| Unique Hill | Teresa Tyler | 313-633-6631 | UniqueHill127@yahoo.com |
| Janeir Hartsfield | Arleacia Parker | 313-652-5030 | JaneirH@yahoo.com |

Use the spelling **Janeir**. Keep two separate appointments, contact records, intakes and cards, even though they share the room.

## Booking steps

1. Recheck both therapists, Spa Room 4, date-specific closures and existing appointments immediately before saving. Confirm an authorized staff sending session is available; if not, state the limitation before sending, never bypass permissions.
2. Make a narrowly scoped shared-room exception for these two linked appointments only. The current conflict checker rejects any overlapping appointments in the same room; this must not be solved by omitting the room or disabling conflict protection. Preserve therapist conflicts, closures, cleanup time and the room's unavailability to any third appointment.
3. Save both appointments together, or neither if either cannot be booked. Do not alter the therapists' recurring hours or move other appointments.
4. Store their supplied contact details on the guest bookings without inventing accounts, passwords or completed waivers. They create their own accounts through the setup link.
5. Add this staff-only note to both: **“They might come early and do a guest pass, to be charged separately — $60.”** Do not issue a pass or collect its payment now. Exclude this note from all client emails and texts.
6. Leave the massages unpaid, using the existing service's menu price, not a new discount or complimentary status. Do not charge either card or create an upfront payment authorization. Saving a card is separate from paying for the massage.

## Texts and emails

- Record the owner's report that both guests verbally agreed to receive texts, with the source and staff attribution. Check existing STOP/account opt-outs; verbal consent must not silently override an existing opt-out.
- Send each guest the usual appointment-confirmation text and email after both appointments are saved.
- Send each their own setup text link, leading to account creation using their booking email, the waiver, their massage intake and card-on-file steps. Use the existing account/setup wording rather than introducing marketing copy.
- Keep each person's link and intake separate; never share one guest's private information with the other.
- Card setup must use the existing save-card flow, not checkout or a charge. The card is for the no-show policy; no payment is taken during this booking task.
- Preserve existing tracking, deduplication and approved unfinished-setup follow-up behavior. Do not add unapproved reminder wording or send production messages as tests.
- Check each actual email and text result and its recorded status. Report accepted, delivered, pending or failed accurately; a saved booking is not proof of delivery. Retry only a confirmed failed channel without duplicating successful messages.

## Checks before finishing

- Tests: the two approved appointments can share Spa Room 4; a third overlapping appointment cannot; one therapist cannot be double-booked; closures and cleanup still apply; a failed second booking leaves neither booked.
- Verify the saved guests, date, time, duration, therapists, room and private notes. Verify there are exactly two new appointments and no new charge or paid status.
- Check the staff calendar displays both bookings correctly, and account links preserve the correct guest email and appointment.
- Verify card saving uses setup-only behavior without submitting a real card as a test.
- Inspect real message records after the authorized sends. If sending is blocked by staff sign-in or an opt-out, leave that channel unsent and explain precisely what remains.

## Technical details

- Use a private staff-managed pairing record tied to the exact two appointment IDs, date, time and room. No public room-capacity increase or general double-booking switch.
- Use a staff-authorized atomic booking operation, with date/room locking and conflict checks for both therapists. Pair-aware room checks must recognize only the other approved appointment, including later edits; all unrelated overlaps stay blocked.
- Apply the exception consistently to authoritative booking guards and staff conflict checks. Public availability continues to treat the occupied room as unavailable.
- Reuse `sendSpaNotifications`, `send-email`, `send-sms`, guest contact storage and the existing card SetupIntent flow. Do not expose internal sending credentials or bypass consent.
- No new public booking screen or general couples-massage product is included.
