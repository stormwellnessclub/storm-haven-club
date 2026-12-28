export const MEMBERSHIP_AGREEMENT_VERSION_ID =
  "2002c5e0-7239-402f-b85a-faeeb44d0ee5";
export interface AgreementVersion {
  id: string;
  label: string;
  document_url: string;
  document_sha256: string;
  introduced_at: string;
}
export interface AgreementAcceptance {
  id: string;
  version_id: string | null;
  document_url: string | null;
  document_sha256: string | null;
  signed_at: string | null;
  signature_mode: string | null;
  signature: string | null;
  initials: Record<string, string> | null;
  acknowledgment_text: string | null;
  source: string;
  term_due_on: string | null;
}
export interface MembershipAgreementState {
  current: AgreementVersion;
  member_id?: string;
  due_on?: string | null;
  signed: boolean;
  required: boolean;
  notice?: boolean;
  overdue?: boolean;
  uncertain?: boolean;
  legacy_on_file?: boolean;
  onboarding_complete?: boolean;
  history: AgreementAcceptance[];
}
export function agreementStatusLabel(state: MembershipAgreementState): string {
  if (state.signed) return "Membership Agreement signed";
  if (state.uncertain) return "Renewal date needs verification";
  if (state.overdue) return "Renewal agreement overdue";
  if (state.due_on) return "Membership Agreement required at renewal";
  if (state.legacy_on_file) return "Previous agreement on file";
  return "Membership Agreement required";
}
// Owner rule (Dec 27, 2026): a missing signature never blocks activation, access or billing,
// for new members or renewals. Staff are alerted instead.
export function agreementBlocksActivation(
  _state: MembershipAgreementState,
  _initialActivation: boolean,
): boolean {
  return false;
}
// A new member who has never signed: the front desk is alerted at every check-in until they do.
export function needsFirstAgreementSignature(state: MembershipAgreementState): boolean {
  return !!state.member_id && !state.signed && !state.onboarding_complete;
}
