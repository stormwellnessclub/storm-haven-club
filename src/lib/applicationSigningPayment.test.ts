import { describe, expect, it } from "vitest";
import { annualFeeChargeKey, approvalAnnualFeeCents, authorizationProblem } from "./applicationApproval";
import { authorizedPaymentSummary } from "./membershipEstimate";
import { PAYMENT_AUTHORIZATION } from "./applicationSigning";
import { membershipInvitationCopy } from "../../supabase/functions/_shared/membershipInvitationCopy";

const app = (over: Record<string, unknown> = {}) => ({
  id: "a1", membership_plan: "Gold Membership", gender: "Women", founding_member: "no", card_last4: "4242", card_exp_month: 1, card_exp_year: 2030,
  application_signing: { authorized_payment_summary: authorizedPaymentSummary("Gold Membership", "Women", false)! }, ...over,
});

describe("membership payment summary", () => {
  it("shows no total before a tier is selected", () => {
    expect(authorizedPaymentSummary("", "Women", false)).toBeNull();
  });
  it("itemizes initial and recurring amounts for the chosen tier, with a 12-month commitment", () => {
    const s = authorizedPaymentSummary("Gold Membership", "Women", false)!;
    expect(s).toMatchObject({ tier: "Gold", dues: 250, annualFee: 300, recurringDuesFrequency: "monthly", commitmentMonths: 12 });
    expect(s.initialTotal).toBeCloseTo(s.dues + s.duesProcessing + s.annualFee + s.feeProcessing, 2);
    expect(s.recurringDues).toBeCloseTo(s.dues + s.duesProcessing, 2);
  });
  it("changes entirely when the tier changes", () => {
    expect(authorizedPaymentSummary("Platinum Membership", "Women", false)!.dues).toBe(350);
  });
});

describe("approval charging", () => {
  it("charges the initiation fee from the price list the applicant was shown", () => {
    expect(approvalAnnualFeeCents("Women")).toBe(30000);
    expect(approvalAnnualFeeCents("male")).toBe(17500);
  });
  it("reuses one key for repeated approvals so the fee is charged once", () => {
    expect(annualFeeChargeKey(app(), 0)).toBe(annualFeeChargeKey(app(), 0));
    expect(annualFeeChargeKey(app(), 1)).not.toBe(annualFeeChargeKey(app(), 0));
    expect(annualFeeChargeKey(app({ card_last4: "1111" }), 0)).not.toBe(annualFeeChargeKey(app(), 0));
  });
  it("allows charging when nothing changed since authorization", () => {
    expect(authorizationProblem(app())).toBeNull();
  });
  it("stops charging when the tier changed after authorization", () => {
    expect(authorizationProblem(app({ membership_plan: "Diamond Membership" }))).toMatch(/updated authorization/);
  });
  it("stops charging when the authorized amount differs from current pricing", () => {
    const saved = { ...authorizedPaymentSummary("Gold Membership", "Women", false)!, dues: 240 };
    expect(authorizationProblem(app({ application_signing: { authorized_payment_summary: saved } }))).toMatch(/updated authorization/);
  });
  it("leaves applications signed before the authorization existed on the earlier process", () => {
    expect(authorizationProblem(app({ application_signing: null }))).toBeNull();
  });
});

describe("approved wording", () => {
  it("authorizes charges only upon approval and says submission does not guarantee approval", () => {
    expect(PAYMENT_AUTHORIZATION).toContain("if my application is approved");
    expect(PAYMENT_AUTHORIZATION).toContain("does not guarantee approval");
  });
  it("invitation email no longer mentions the founder reviewing applications", () => {
    const copy = JSON.stringify(membershipInvitationCopy(false)) + JSON.stringify(membershipInvitationCopy(true));
    expect(copy).not.toMatch(/founder|Storm Durant/i);
    expect(membershipInvitationCopy(false).review).toBe("An invitation to apply does not guarantee membership approval.");
  });
});
