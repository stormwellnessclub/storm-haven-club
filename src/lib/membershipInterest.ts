import { z } from "zod";

/** Tiers offered on the interest form (names only; prices live on the Memberships page). */
export const INTEREST_TIERS = ["Silver Membership", "Gold Membership", "Platinum Membership", "Diamond Membership"];

export const membershipInterestSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(80),
  last_name: z.string().trim().min(1, "Last name is required").max(80),
  sex: z.enum(["female", "male"], { errorMap: () => ({ message: "Please choose Female or Male" }) }),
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

export const interestSexLabel = (sex: string | null | undefined) =>
  sex === "female" ? "Female" : sex === "male" ? "Male" : "Not recorded";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A private access link carries ?invite=<code>; anything else is ignored. */
export const cleanInviteToken = (raw: string | null | undefined): string | null =>
  raw && UUID.test(raw.trim()) ? raw.trim().toLowerCase() : null;

/** The application shows only when applications are open or the visitor holds a granted access link. */
export const canApply = (access: { open?: boolean; invited?: boolean } | null | undefined): boolean =>
  !!access && (access.open === true || access.invited === true);

export const inviteLink = (token: string) => `https://stormwellnessclub.com/apply?invite=${token}`;

/** Where a membership invitation request stands, as staff see it. */
export type RequestStage = "requested" | "invited" | "opened" | "applied" | "declined";
export const STAGE_LABEL: Record<RequestStage, string> = {
  requested: "Requested", invited: "Invited", opened: "Link opened", applied: "Applied", declined: "Not invited",
};
export const STAGE_ORDER: RequestStage[] = ["requested", "invited", "opened", "applied", "declined"];

export function requestStage(row: { status: string; invite_opened_at?: string | null }): RequestStage {
  if (row.status === "applied") return "applied";
  if (row.status === "declined") return "declined";
  if (row.status === "invited") return row.invite_opened_at ? "opened" : "invited";
  return "requested";
}

export const DELIVERY_LABEL: Record<string, string> = {
  sending: "Sending", sent: "Sent, delivery not confirmed yet", delivered: "Delivered", bounced: "Bounced (address rejected it)",
  marked_spam: "Marked as spam", delayed: "Delayed", failed: "Failed to send",
};
