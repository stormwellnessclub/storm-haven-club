/** Owner-approved non-member single-class base price, before processing fees. */
export const NON_MEMBER_SINGLE_CLASS_CENTS = 3500;
export const NON_MEMBER_SINGLE_CLASS_DOLLARS = NON_MEMBER_SINGLE_CLASS_CENTS / 100;

export function singleClassChargeCents(rate: "member" | "nonmember"): number {
  return rate === "member" ? 2500 : NON_MEMBER_SINGLE_CLASS_CENTS;
}
