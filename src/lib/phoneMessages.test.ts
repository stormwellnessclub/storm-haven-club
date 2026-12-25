import { describe, expect, it } from 'vitest';
import { detroitInputToIso, detroitInputValue, emptyPhoneMessageForm, validatePhoneMessage, validatePhoneMessageUpdate } from './phoneMessages';

const base = { ...emptyPhoneMessageForm, staffName: 'Alice', callerName: 'Jane Doe', callbackNumber: '313-555-0100', reason: 'Billing review', status: 'follow_up_pending' as const };

describe('phone message rules', () => {
  it('requires staff name, caller name and reason', () => {
    expect(validatePhoneMessage(base)).toBeNull();
    expect(validatePhoneMessage({ ...base, staffName: ' ' })).toBe('Enter your name');
    expect(validatePhoneMessage({ ...base, callerName: '' })).toBe("Enter the caller's name");
    expect(validatePhoneMessage({ ...base, reason: '' })).toBe('Enter the reason for the call');
  });
  it('requires a callback number unless the call was resolved or transferred', () => {
    expect(validatePhoneMessage({ ...base, callbackNumber: '' })).toBe('Enter a callback number');
    expect(validatePhoneMessage({ ...base, callbackNumber: '', status: 'message_forwarded' })).toBe('Enter a callback number');
    expect(validatePhoneMessage({ ...base, callbackNumber: '', status: 'resolved' })).toBeNull();
    expect(validatePhoneMessage({ ...base, callbackNumber: '', status: 'transferred' })).toBeNull();
  });
  it('refuses a future call time and an update that says nothing', () => {
    const now = Date.parse('2026-12-25T15:00:00Z');
    expect(validatePhoneMessage({ ...base, callAt: '2026-12-25T09:30' }, now)).toBeNull();
    expect(validatePhoneMessage({ ...base, callAt: '2026-12-25T11:00' }, now)).toBe('The call time cannot be in the future');
    expect(validatePhoneMessageUpdate('follow_up_pending', { staffName: 'Bo', status: 'follow_up_pending', routedTo: '', actionTaken: '' })).toBe('Add a note or change the status');
    expect(validatePhoneMessageUpdate('follow_up_pending', { staffName: 'Bo', status: 'resolved', routedTo: '', actionTaken: '' })).toBeNull();
    expect(validatePhoneMessageUpdate('follow_up_pending', { staffName: '', status: 'resolved', routedTo: '', actionTaken: '' })).toBe('Enter your name');
  });
  it('reads call times as Michigan time in winter and summer', () => {
    expect(detroitInputToIso('2026-12-25T09:30')).toBe('2026-12-25T14:30:00.000Z');
    expect(detroitInputToIso('2026-07-04T09:30')).toBe('2026-07-04T13:30:00.000Z');
    expect(detroitInputValue(new Date('2026-12-25T14:30:00Z'))).toBe('2026-12-25T09:30');
  });
});
