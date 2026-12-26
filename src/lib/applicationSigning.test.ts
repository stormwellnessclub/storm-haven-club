import { describe, expect, it } from 'vitest';
import { blankInitials, INITIAL_KEYS, signingComplete, type ApplicationSigning } from './applicationSigning';
const signed = (): ApplicationSigning => ({ independent_acknowledged: true, initials: Object.fromEntries(INITIAL_KEYS.map(k => [k, 'JD'])) as ApplicationSigning['initials'], mode: 'typed', signature: 'Jane Doe' });
describe('application initials and signatures', () => {
  it('requires initials for every acknowledgment', () => { for (const key of INITIAL_KEYS) { const s = signed(); s.initials[key] = ''; expect(signingComplete(s)).toBe(false); } });
  it('does not treat checkboxes alone as a signature', () => { expect(signingComplete(undefined)).toBe(false); expect(signingComplete({ ...signed(), signature: '' })).toBe(false); });
  it('accepts a typed signature with all initials', () => expect(signingComplete(signed())).toBe(true));
  it('accepts a drawn PNG and rejects invalid image data', () => { expect(signingComplete({ ...signed(), mode: 'drawn', signature: 'data:image/png;base64,' + 'A'.repeat(120) })).toBe(true); expect(signingComplete({ ...signed(), mode: 'drawn', signature: '<script>bad</script>' })).toBe(false); });
  it('starts new applications without manufactured initials', () => expect(Object.values(blankInitials()).every(v => v === '')).toBe(true));
});

it("requires separate independent acceptance even with all general initials and signature", () => { expect(signingComplete({ ...signed(), independent_acknowledged: false })).toBe(false); });
