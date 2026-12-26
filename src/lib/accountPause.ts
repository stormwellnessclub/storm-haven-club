/** Owner-requested administrative pause label; never an eligibility or role grant. */
export const PAUSED_ACCOUNT_MEMBER_ID = "a0723fd4-635a-40a2-899e-2c73b4e3afa5";
export function isAccountPaused(member?: { id?: string; status?: string } | null): boolean {
  return member?.id === PAUSED_ACCOUNT_MEMBER_ID && member.status === "suspended";
}
export function accountPauseLabel(member?: { id?: string; status?: string } | null): string | undefined {
  return isAccountPaused(member) ? "Account paused" : undefined;
}
