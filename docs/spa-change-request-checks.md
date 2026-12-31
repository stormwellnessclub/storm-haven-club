# Spa cancellation request coverage

Rule: more than 24 hours before a spa appointment, clients choose a refund minus payment processing fees, reschedule, or spa credit. Staff sees that choice. A request is not a completed refund, and rescheduling must preserve the original appointment.

## Read and updated
- Member and non-member Book screens use UpcomingBookingsPanel: spa Cancel and Reschedule now open SpaChangeRequestDialog, not the cancel-then-rebook path. Class and Kids Care paths are unchanged.
- Member and non-member Bookings/history screens and dashboard upcoming cards use SpaAppointmentRow: the same choice dialog and pending request status apply. Dashboard policy copy now mentions processing fees rather than promising free cancellation.
- useMySpaAppointments reads the request fields with existing appointment reads; history uses that same query. Mutation invalidation refreshes it.
- request_spa_appointment_change checks the linked user, confirmed state, existing requests/settlements, Detroit notice cutoff and recorded card-money eligibility before saving the preference. Refund/credit requests cancel; reschedule requests leave the appointment booked. No money operations or sends are performed.
- Admin Appointments, Front Desk Spa and therapist availability share SpaChangeRequests, with paginated pending requests across appointment dates. Client notes, identity, treatment, recorded payment and requested outcome are visible. Staff move the original appointment through the existing edit dialog.
- SpaCancelSettlementPanel and Appointments decision counts distinguish processing from done. Processing payments remain visible and cannot be presented as refunded or credited. Existing recovery behavior was not replaced.
- Appointment moves and completed settlements resolve matching requests; an ordinary saved preference does not. Staff completion rejects unpaid processing of actual money/coverage and refuses unresolved reschedule requests.
- useCancelSpaAppointment remains the late-cancellation path; its fee check now uses Detroit rather than device time.

## Read and retained
- update_spa_appointment_admin is reached through the existing useUpdateSpaAppointment/edit dialog, preserving appointment IDs, payment and intake associations and existing conflict checks.
- record_spa_policy_charge uses Detroit time and creates late-fee claims only inside 24 hours; early requests do not create one.
- spa-policy-charge claims an owed fee before charging. It is not invoked for early request submissions.
- send-spa-reminders selects confirmed appointments. Cancelled refund/credit requests no longer qualify; reschedule requests still qualify for their unchanged, still-booked original time.
- spa-cancel-settlement still verifies staff, previews Stripe payment, claims one settlement and finalizes it. Request saving never invokes it. Existing done rows and prior payments remain untouched.

## Checks
- Pure-rule and isolated PostgreSQL tests: Detroit cutoff including exactly 24 hours and summer offset, payment versus coverage, ownership, invalid choice, duplicate request, settled-record protection, preserved reschedule, permissions, and processing versus done.
- Actual app pages with all REST writes/function calls intercepted: portal Book, portal Bookings, mobile gift-only credit request, Admin Appointments, Front Desk Spa, therapist availability, and late-cancellation policy. Original-appointment editing opened; no real edit was submitted.
- No real appointment, payment, refund, credit, message, schedule or publication changed during checks.

## Existing separate limitation
An interrupted spa settlement cannot currently resume its saved claim automatically. This work keeps it visibly processing and blocks a second decision; it does not implement the larger recovery redesign recorded in project notes.
