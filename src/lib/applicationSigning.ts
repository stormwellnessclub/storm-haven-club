export const APPLICATION_COMMITMENT = "I understand that Storm Wellness Club membership requires a commitment of one year (12 months) upon activation. There is no early termination option.";
export const INITIAL_KEYS = ['commitment', 'initiation_fee', 'membership_agreement', 'liability_waiver', 'card_on_file', 'final_readiness'] as const;
export type InitialKey = typeof INITIAL_KEYS[number];
export type ApplicationSigning = {
  initials: Record<InitialKey, string>;
  mode: 'typed' | 'drawn';
  signature: string;
  signed_at?: string;
  version?: string;
  commitment_text?: string;
  membership_agreement?: string;
  liability_waiver?: string;
};
export const blankInitials = (): Record<InitialKey, string> => Object.fromEntries(INITIAL_KEYS.map(key => [key, ''])) as Record<InitialKey, string>;
export function signingComplete(signing: ApplicationSigning | null | undefined): boolean {
  if (!signing || !INITIAL_KEYS.every(key => /^[A-Za-z]{1,10}$/.test(signing.initials?.[key] || ''))) return false;
  if (signing.mode === 'typed') return signing.signature.trim().length >= 2 && signing.signature.length <= 200;
  return signing.mode === 'drawn' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signing.signature) && signing.signature.length >= 100 && signing.signature.length <= 50000;
}
