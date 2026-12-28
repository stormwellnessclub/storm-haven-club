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