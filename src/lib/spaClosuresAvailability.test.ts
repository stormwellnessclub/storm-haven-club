import { expect, it } from 'vitest';
import { generateAvailableStartTimes, findNextAvailableSlot, type SpaClosureSlot } from './spaAvailability';
const window={id:'a',service_id:'massage',therapist_id:'teresa',room_id:'room',day_of_week:4,start_time:'10:00',end_time:'19:00',is_active:true,max_bookings:1,specific_date:null,starts_on:null};
const cutoff:SpaClosureSlot={closure_date:'2026-12-24',appointment_time:'13:00',duration_minutes:660,cleanup_minutes:0,staff_id:'teresa',room_id:null};
const friday:SpaClosureSlot={closure_date:'2026-12-25',appointment_time:'00:00',duration_minutes:1440,cleanup_minutes:0,staff_id:null,room_id:null};
it('removes Teresa’s Thursday times from 1 PM including earlier overlapping sessions',()=>{
 const slots=generateAvailableStartTimes([window],'massage',new Date(2026,11,24),60,15,[cutoff]);
 expect(slots).toContain('11:45'); expect(slots).not.toContain('12:00'); expect(slots.some(t=>t>='13:00')).toBe(false);
});
it('closes every Friday resource combination and recovery without a therapist',()=>{
 for(const therapist of ['teresa','other',null]) expect(generateAvailableStartTimes([{...window,day_of_week:5,therapist_id:therapist}],'massage',new Date(2026,11,25),10,0,[friday])).toEqual([]);
});
it('does not override closures when staff use outside-hours mode',()=>{
 expect(generateAvailableStartTimes([{...window,day_of_week:5}],'massage',new Date(2026,11,25),10,0,[friday],undefined,undefined,true)).toEqual([]);
});
it('keeps other therapists and dates unchanged',()=>{
 expect(generateAvailableStartTimes([{...window,therapist_id:'other'}],'massage',new Date(2026,11,24),60,15,[cutoff])).toContain('13:00');
 expect(generateAvailableStartTimes([{...window,day_of_week:6}],'massage',new Date(2026,11,26),60,15,[])).toContain('13:00');
});
it('next-available suggestion skips the closed Friday',()=>{
 const next=findNextAvailableSlot([{...window,day_of_week:5},{...window,day_of_week:6}],'massage',new Date(2026,11,25),60,15,60,[friday]);
 expect(next?.date.getDate()).toBe(26); expect(next?.time).toBe('10:00');
});
