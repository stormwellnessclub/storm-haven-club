import { describe, expect, it } from "vitest";
import { accountPauseLabel, isAccountPaused, PAUSED_ACCOUNT_MEMBER_ID } from "./accountPause";
import { getEffectiveStatus } from "@/components/admin/EffectiveStatusBadge";
describe('owner-requested account pause', () => {
  it('labels only the paused account, and removes the label when resumed', () => {
    expect(accountPauseLabel({id: PAUSED_ACCOUNT_MEMBER_ID, status:'suspended'})).toBe('Account paused');
    expect(accountPauseLabel({id: PAUSED_ACCOUNT_MEMBER_ID, status:'active'})).toBeUndefined();
    expect(accountPauseLabel({id:'another-member',status:'suspended'})).toBeUndefined();
    expect(isAccountPaused(null)).toBe(false);
  });
  it('keeps the paused account denied even with a payment issue, without relabelling others', () => {
    const issue = [{type:'error' as const,code:'subscription_past_due',shortLabel:'Past Due',message:'Unpaid'}];
    expect(getEffectiveStatus('suspended',issue,PAUSED_ACCOUNT_MEMBER_ID)).toMatchObject({label:'Account paused',canCheckIn:false});
    expect(getEffectiveStatus('suspended',[], 'another-member')).toMatchObject({label:'Suspended',canCheckIn:false});
    expect(getEffectiveStatus('active',[],PAUSED_ACCOUNT_MEMBER_ID).canCheckIn).toBe(true);
  });
});
