import { z } from "zod";

/** Tiers offered on the interest form (names only; prices live on the Memberships page). */
export const INTEREST_TIERS = ["Silver Membership", "Gold Membership", "Platinum Membership", "Diamond Membership"];

export const membershipInterestSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(80),
  last_name: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Enter a valid email address").max(255),
  phone: z
    .string()
    .trim()
    .min(7, "Enter a valid phone number")
    .max(30)
    .regex(/^[0-9+()\-.\s]+$/, "Enter a valid phone number"),
  membership_tier: z.string().trim().max(80).optional(),
  referred_by_member: z.string().trim().max(100).optional(),
  note: z.string().trim().max(1000).optional(),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A private access link carries ?invite=<code>; anything else is ignored. */
export const cleanInviteToken = (raw: string | null | undefined): string | null =>
  raw && UUID.test(raw.trim()) ? raw.trim().toLowerCase() : null;

/** The application shows only when applications are open or the visitor holds a granted access link. */
export const canApply = (access: { open?: boolean; invited?: boolean } | null | undefined): boolean =>
  !!access && (access.open === true || access.invited === true);

export const inviteLink = (token: string) => `https://stormwellnessclub.com/apply?invite=${token}`;
