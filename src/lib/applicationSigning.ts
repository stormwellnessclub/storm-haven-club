export const APPLICATION_COMMITMENT = "I accept the one year (12 months) annual commitment, monthly installments toward that obligation, and restrictions on voluntary early termination in the Membership Agreement";
/** Owner-approved December 31, 2026. Change only with her approval. */
export const PAYMENT_AUTHORIZATION = "I authorize Storm Wellness Club to charge the card I have provided the initial amount shown in my Membership & Payment Summary if my application is approved, and the recurring dues and yearly Initiation Fee shown there afterward. I understand my membership is activated after that payment is successful, and that submitting this application does not guarantee approval.";
export const INITIAL_KEYS = ['commitment', 'initiation_fee', 'membership_agreement', 'liability_waiver', 'card_on_file', 'final_readiness'] as const;
export type InitialKey = typeof INITIAL_KEYS[number];
export type ApplicationSigning = {
  initials: Record<InitialKey, string>;
  mode: 'typed' | 'drawn';
  signature: string;
  independent_acknowledged?: boolean;
  independent_acknowledgment_text?: string;
  signed_at?: string;
  version?: string;
  commitment_text?: string;
  membership_agreement?: string;
  membership_agreement_version_id?: string;
  membership_agreement_sha256?: string;
  liability_waiver?: string;
  payment_authorized?: boolean;
  payment_authorization_text?: string;
  authorized_payment_summary?: import('./membershipEstimate').AuthorizedPaymentSummary;
};
export const blankInitials = (): Record<InitialKey, string> => Object.fromEntries(INITIAL_KEYS.map(key => [key, ''])) as Record<InitialKey, string>;
export function signingComplete(signing: ApplicationSigning | null | undefined): boolean {
  if (!signing || signing.independent_acknowledged !== true || !INITIAL_KEYS.every(key => /^[A-Za-z]{1,10}$/.test(signing.initials?.[key] || ''))) return false;
  if (signing.mode === 'typed') return signing.signature.trim().length >= 2 && signing.signature.length <= 200;
  return signing.mode === 'drawn' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signing.signature) && signing.signature.length >= 100 && signing.signature.length <= 50000;
}
