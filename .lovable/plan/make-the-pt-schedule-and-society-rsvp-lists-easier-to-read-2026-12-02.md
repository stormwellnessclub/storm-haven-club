# Make the PT schedule and Society RSVP lists easier to read

Only the layout and wording change. Bookings, RSVPs, cancellations, payments and texts all work the same as now.

## PT schedule (admin PT Schedule page)

Today it's one long list with a row for every client. Semi-private sessions repeat the same time three times, cancelled people are mixed in, and requests are mixed in too.

New layout for the chosen day:

```text
Summary: 14 booked · 3 open spots · 1 request waiting · 2 cancelled

[Requests waiting for an answer]   (only shown if there are any)
  4:30 PM  Jane Doe · Semi-private · Klaudia   [Review]

STORM                                     6 booked
  4:30 PM  Semi-private · 60 min   3 of 3 · Full
     Gharam Nasser    Paid (package)   [Mark as…] [Cancel]
     Joelle Berry     Unpaid $55       [Mark as…] [Cancel]
     Linda Hakim      Paid (package)   [Mark as…] [Cancel]
  5:30 PM  Semi-private · 60 min   3 of 3 · Full
     ...

KLAUDIA                                   6 booked
  5:30 PM  Semi-private · 60 min   1 of 3 · 2 spots open
     Ammanee Mohammad ...

▸ Cancelled today (2)   (closed until clicked)
```

- Group by trainer, then by time. Each time slot shows the session type, length and how many spots are filled, in plain words ("Full", "2 spots open").
- Each person gets a clear payment tag: "Paid (package)", "Unpaid $X" or "Paid".
- Cancelled and late-cancelled people move to a closed "Cancelled today" section, labelled "Cancelled" or "Late cancel".
- Requests that haven't been booked get their own section at the top, so they can't be mistaken for booked clients.
- The trainer filter, session type filter, date arrows and Book Session button stay where they are.

## Higher Self Society RSVP list (the round tabs, event page, front desk)

Today it's one mixed list with small tags like "Closed reminder", "via event page" and "Also in Round 2".

New layout:

```text
Dec 3 gathering · Round 1
9 going · 1 maybe · 2 can't make it · 4 haven't answered

GOING (9)
  Aya Charafeddine     Round 1 member
  Keziah Smith         Reserved a spot on the event page (not in Round 1)
MAYBE (1)
CAN'T MAKE IT (2)
HAVEN'T ANSWERED (4)
  Elizabeth ...        Round 1 member · was emailed a reminder
```

- Split the list into four sections with headers and counts: Going, Maybe, Can't make it, Haven't answered.
- One plain line under each name says why they're on the list: "Round 1 member", "Reserved a spot on the event page (not in Round 1)", or "Also in Round 2".
- "Closed reminder" counts as "Haven't answered", with no extra wording.
- Clicking a count at the top jumps to that section. Search and Export CSV stay, and the CSV gets a "Why on list" column.
- The same list shows on the round tabs, the event page and front desk, so the names and counts match everywhere.

## Technical details

- `src/pages/admin/PersonalTrainingSchedule.tsx`: build groups (trainer → start time) from the existing `appts` and `holds`. Render requests and cancellations in separate sections. Move the current row actions into a per-person sub-row. Take spot counts from the session type's capacity field if there is one. If not, use 1 for one-on-one and 3 for semi-private; I'll check the real values before building.
- `src/components/events/SocietyRsvpList.tsx`: group rows by status, keep `ATTENDANCE_LABEL` for the CSV, and add a `sourceLabel(row)` helper that uses `rounds` and `viaEvent`. `SocietyRsvpAdmin.tsx` adds the CSV column.
- No database, function or data changes.
