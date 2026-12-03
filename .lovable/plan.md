# Kids Care: fix the "pass already assigned" error

## What's happening
Miriam Rizk's passes are fine: both are paid, and each child has 15 sessions left. The booking form asks for the pass before the child, and both passes look the same. She picked Sophia's pass and then Hamoody, so the form tried to use Sophia's pass for Hamoody and blocked it.

## Fix
- Put "Select Child" first and the pass choice second.
- When a child is picked, select that child's own pass automatically, or an unused pass. Clear any pass that belongs to a different child.
- Show whose pass each one is, e.g. "Hamoody's pass - 15 sessions left (expires Dec 25)".
- Apply the same fix to the staff "Book for parent" form.

Nothing gets booked, and nobody is contacted.

## Technical details
- src/components/booking/KidsCareBookingModal.tsx: reorder the sections; add an effect that resets selectedPassId when it isn't in the child's filtered passes and picks one automatically (assigned pass first, then unused); put the child's name from passChildMap in the pass labels.
- src/components/admin/KidsCareBookForParent.tsx: same auto-select and labels.
