# Therapist assignment for spa requests and bookings

## What I found
- Online bookings already get a therapist automatically, taken from the posted hours for that treatment. The list of treatments each therapist is approved for is not checked when that happens.
- Spa requests (facials and other request-only treatments) have nowhere to save a therapist, so no therapist can be texted about them today.
- Approved treatments on record: Teresa Tyler 13, Arleacia Parker 6. 37 of the 50 active treatments have no approved therapist recorded.
- Clients can currently see a therapist's name in the booking confirmation email, and in the review prompts and review form.
- Staff booking already has a therapist picker, but it lists every active therapist, whether or not she is approved for the treatment or free at that time.
- Arleacia has no phone number on file, so she cannot receive texts yet.

## What I will build

### 1. Automatic assignment for online bookings and requests
- When a client books or requests online, the system picks the next available therapist who is approved for that treatment and free at that date and time (posted hours, no other appointment, no time-off block).
- If more than one therapist qualifies, the one with the lighter day is chosen.
- Requests get a saved therapist for the first time. A request with no date or time, or with no qualifying therapist, stays unassigned for staff to decide.
- A treatment with no approved therapist recorded keeps working exactly as it does today, so nothing becomes unbookable. Spa Management will mark those treatments "No therapist approved yet" so you can tick them.

### 2. Nothing about the therapist shown to clients
- Remove the therapist's name from the client booking confirmation email.
- Client booking, request and dashboard screens show no therapist name and no therapist choice, so nothing suggests how many therapists there are.
- No wording is added in its place.

### 3. Staff choose the therapist
- In staff booking and on each request, the therapist picker shows who is approved for the treatment and free at that time first; the others are labelled "Not approved for this treatment" or "Not available at this time".
- Staff can change the automatically chosen therapist on a request before or while booking it.
- Real double-bookings stay blocked as they are now.

### 4. Texts to the therapist
- The assigned therapist is texted about her own requests: client name, treatment, duration, requested date and time. Nothing about waivers, cards or forms.
- If staff move a request to a different therapist, the new therapist is texted; no one is texted twice for the same assignment.
- Your own instant texts stay as they are.
- Same texting service and (248) 278-7185.

## Not changed unless you say so
- Reviews: the review prompt and review form still show therapist names. Tell me if you want those hidden too.
- Prices, appointment times, existing bookings, payroll and existing requests' status.
- No test texts or emails are sent to clients or therapists.

## Needed from you
- Arleacia's cell number, if she should receive her texts.
- Which therapists are approved for the 37 treatments with no one recorded (you can tick these in Spa Management once the marker is there).

## Technical details
- Migration: add `assigned_therapist_id` (nullable, references `spa_therapists`) to `spa_service_requests`; one server function that returns qualified therapists for a service, date and time (uses `spa_therapist_services`, `spa_service_availability`, `check_spa_appointment_conflict`, `spa_therapist_blocks`); a before-insert trigger on requests that uses it; an update trigger that calls `notify_staff_instant_alert` when the assignment changes.
- `spa-guest-checkout`: apply the approved-therapist check when the treatment has an approved list.
- `staff-instant-alert`: therapist text for `spa_request`, deduplicated per request and therapist; rules and tests in `rules.ts`.
- `AdminSpaBookingModal`, `SpaRequestsTab`, `useSpaServiceRequests`: picker labels and request reassignment, shared by admin and front desk.
- `send-email`: drop the therapist row from the client spa confirmation.
- Tests for the assignment rules (approved, available, tie-break, no approved list, no time given) and for the text routing; check in the running app with stand-in data, no live sends.
