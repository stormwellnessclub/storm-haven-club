# drizzle: database changes
- Database helpers that take a member, goal or report on the whole club check the caller first (own membership, staff, or admin/manager for club totals) in a thin wrapper; the original body lives in a `_*_impl` function signed-in users cannot call. Why: any signed-in person could read or change another member's data.
