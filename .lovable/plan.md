# Facial intake form + card reminder by text

## What changes for clients
1. **Facial intake form.** When a facial is booked (from a request or directly), the client is asked to fill out a facial intake before the visit, the same way massage clients are now. It opens from the link in their email and text, and from their bookings page.
2. **Card reminder in the text.** If the client has no card saved, the text asks them to add one to hold the appointment, with a link. Clients who already have a card saved won't get this request.
3. **Clearer text wording.** The setup text only mentions the intake when the service has one, and only mentions the card when no card is saved.

## Facial intake questions (draft, owner to review)
- Skin type (dry, oily, combination, normal, sensitive) and main concerns (acne, aging, pigmentation, redness, dehydration, other)
- Current skin care products, including retinoids/retinol, acids or prescription creams, with the date last used
- Accutane / isotretinoin in the past 12 months
- Allergies (products, fragrance, nuts, latex, other)
- Pregnant or breastfeeding
- Recent treatments: Botox/fillers, peels, laser, microneedling, waxing or threading on the face (with dates)
- Recent sunburn, open cuts, cold sores or active skin infection
- Medical conditions or medications that affect the skin
- Goals for the visit
- Consent statement and drawn signature

## What staff see
- The facial intake appears in the appointment's intake section, with "View full form / Print", like massages.
- Facial requests booked from the Requests tab show "Intake needed" until it's done, and "Card needed to reserve" until a card is saved (already shown today).

## Not changing
- No charges, prices or booking rules change. Texts still go only to people who agreed to receive them, and opt-outs still win.
- Massage, body wrap and Aella Sculpt forms stay as they are.

## Technical details
- New table `spa_facial_intakes` (per appointment, like `spa_intake_forms`): answers as columns/jsonb, signature, signed_at; RLS so clients read/write their own appointment's form, and spa staff/admin read all.
- `intakeKindFor()` returns `"facial"` for the facial category; `spaServiceNeedsIntake()` includes facials; `sendSpaNotifications` passes `intakeKind: "facial"`.
- New `FacialIntakeForm` in the portal intake flow (`?intake=<id>`), plus a summary in `IntakeFormViewDialog` / `StaffIntakePanel` and the profile Forms list; `useIntakeFormStatuses` counts facial intakes.
- Setup text in `useSpaBooking.ts`: also sent when `needsCard` is true, with the payment-methods link; wording is built from needsCard / waiverPending / needsIntake. Still goes through `send-sms` with consent checks and deduplication.
- Email: `send-email` `spa_appointment_confirmation` gets facial intake wording.
- Tests for `intakeKindFor` / `spaServiceNeedsIntake` facial cases and the text-wording builder.
