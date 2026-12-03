# Kids Care: fix the "pass already assigned" error and book Miriam's sessions

## What's happening
Miriam Rizk's billing is fine: both Kids Care passes are paid, and each child has 15 sessions left (good through Dec 22 and Dec 25). The booking form shows the pass choice before the child choice, and both passes look the same ("kids_care - 15 sessions remaining"). If she picks Sophia's pass and then picks Hamoody, the form keeps Sophia's pass and refuses the booking.

## Fix the booking form
- Put "Select Child" first and the pass choice second.
- When a child is picked, select that child's own pass automatically, or the only unused pass. Clear any pass that belongs to a different child.
- Show whose pass each one is, e.g. "Hamoody's pass - 15 sessions left (expires Dec 25)".
- Apply the same fix to the staff "Book for parent" form.

## Book Miriam's requested sessions (staff booking, uses each child's own pass)
- Thu Dec 3, 9:00-11:00 AM: Hamoody
- Fri Dec 4: Hamoody (time to be confirmed; 11:00-2:30 is longer than the 2-hour daily limit)
- Sat Dec 5, 11:00 AM-12:30 PM: Hamoody and Sophia
Before booking, check that each time slot is open.

## Technical details
- src/components/booking/KidsCareBookingModal.tsx: reorder the sections, add an effect that resets selectedPassId when it's not in the child's filtered passes and picks one automatically, and put the child's name from passChildMap in the pass labels.
- src/components/admin/KidsCareBookForParent.tsx: same auto-select and label.
- Bookings are made through the existing admin booking path (admin_create_kids_care_booking) with the right pass_id per child.
