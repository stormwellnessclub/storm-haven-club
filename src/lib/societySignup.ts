/** Sign-ups follow the gathering record, never a separate hard-coded deadline. */
export const societySignupsClosed = (
  gathering: { status: string; starts_at: string; rsvp_closes_at?: string | null; signup_closes_at?: string | null } | null | undefined,
  now: Date = new Date(),
) => !gathering || gathering.status !== "on_sale" || now >= new Date(gathering.starts_at)
  || (!!gathering.rsvp_closes_at && now > new Date(gathering.rsvp_closes_at))
  || (!!gathering.signup_closes_at && now > new Date(gathering.signup_closes_at));

/** Mirrors the membership statuses accepted by submit_higher_self_society_interest. */
export const canJoinSociety = (membership: { status: string } | null | undefined, staffEventAccess = false) =>
  staffEventAccess || (!!membership && ["active", "frozen", "past_due"].includes(membership.status));
