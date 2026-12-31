import { INITIATION_FEE, normalizeGender } from "./membershipPricing";
import { membershipEstimate, type AuthorizedPaymentSummary } from "./membershipEstimate";

type ApprovalApplication = {
  id: string; membership_plan?: string | null; gender?: string | null; founding_member?: string | null;
  card_last4?: string | null; card_exp_month?: number | null; card_exp_year?: number | null;
  application_signing?: { authorized_payment_summary?: AuthorizedPaymentSummary } | null;
};

/** The annual fee charged at approval, from the same price list the applicant was shown. */
export const approvalAnnualFeeCents = (gender: string | null | undefined): number => INITIATION_FEE[normalizeGender(gender)] * 100;

/**
 * One key per application, card and attempt: a double press, a second staff member or a
 * repeated approval reuses it, so the payment provider charges once. Only a recorded
 * failure moves to the next attempt.
 */
export function annualFeeChargeKey(app: ApprovalApplication, attempt: number): string {
  const card = `${app.card_last4 || "x"}${app.card_exp_month || ""}${app.card_exp_year || ""}`;
  return `application-annual-fee-${app.id}-${card}-${attempt}`;
}

const attemptKey = (id: string) => `storm_application_fee_attempt_${id}`;
export function chargeAttempt(id: string): number {
  try { return Number(localStorage.getItem(attemptKey(id))) || 0; } catch { return 0; }
}
export function recordFailedCharge(id: string): void {
  try { localStorage.setItem(attemptKey(id), String(chargeAttempt(id) + 1)); } catch { /* private mode */ }
}

/**
 * Why approval must stop before charging, or null. Applications signed before the
 * authorization was recorded have no saved summary and follow the earlier process.
 */
export function authorizationProblem(app: ApprovalApplication): string | null {
  const saved = app.application_signing?.authorized_payment_summary;
  if (!saved) return null;
  const sex = normalizeGender(app.gender);
  const founding = (app.founding_member || "").toLowerCase() === "yes";
  const now = membershipEstimate(app.membership_plan || "", sex, founding);
  const tier = (app.membership_plan || "").replace(/ membership$/i, "").trim().toLowerCase();
  const changed = !now || tier !== saved.tier.toLowerCase() || sex !== saved.sex || founding !== saved.founding
    || now.dues !== saved.dues || now.annualFee !== saved.annualFee || now.initialTotal !== saved.initialTotal;
  return changed
    ? "The membership or pricing on this application no longer matches what the applicant authorized. Ask them for an updated authorization before charging."
    : null;
}
