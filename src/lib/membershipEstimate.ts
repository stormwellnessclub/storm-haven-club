import { MEMBERSHIP_PRICING, INITIATION_FEE, type MembershipTier } from "./membershipPricing";
import { calculateProcessingFeeFromDollars } from "./processingFee";

/** Presentation only: billing continues through the authorized Stripe approval flow. */
export function membershipEstimate(plan: string, gender: string, founding: boolean) {
  const tier = plan.replace(/ membership$/i, "").toLowerCase() as MembershipTier;
  const sex = gender.toLowerCase();
  if (!(tier in MEMBERSHIP_PRICING) || !["women", "men"].includes(sex)) return null;
  const category = sex as "women" | "men";
  const dues = MEMBERSHIP_PRICING[tier][founding ? "annual" : "monthly"][category];
  if (dues === null) return null;
  const annualFee = INITIATION_FEE[category];
  const duesProcessing = calculateProcessingFeeFromDollars(dues);
  const feeProcessing = calculateProcessingFeeFromDollars(annualFee);
  return { dues, annualFee, duesProcessing, feeProcessing, duesTotal: dues + duesProcessing,
    annualFeeTotal: annualFee + feeProcessing, initialTotal: Math.round((dues + duesProcessing + annualFee + feeProcessing) * 100) / 100,
    founding };
}
/** What the applicant saw and authorized, saved with their application. Amounts are dollars. */
export type AuthorizedPaymentSummary = {
  tier: string; sex: "women" | "men"; founding: boolean;
  dues: number; duesProcessing: number; annualFee: number; feeProcessing: number; initialTotal: number;
  recurringDues: number; recurringDuesFrequency: "monthly" | "yearly"; recurringAnnualFee: number;
  commitmentMonths: 12;
};

export function authorizedPaymentSummary(plan: string, gender: string, founding: boolean): AuthorizedPaymentSummary | null {
  const e = membershipEstimate(plan, gender, founding);
  if (!e) return null;
  const tier = plan.replace(/ membership$/i, "").trim();
  return { tier: tier.charAt(0).toUpperCase() + tier.slice(1).toLowerCase(), sex: gender.toLowerCase() as "women" | "men", founding,
    dues: e.dues, duesProcessing: e.duesProcessing, annualFee: e.annualFee, feeProcessing: e.feeProcessing, initialTotal: e.initialTotal,
    recurringDues: Math.round(e.duesTotal * 100) / 100, recurringDuesFrequency: founding ? "yearly" : "monthly",
    recurringAnnualFee: Math.round(e.annualFeeTotal * 100) / 100, commitmentMonths: 12 };
}
