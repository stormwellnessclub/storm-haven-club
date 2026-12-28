import { expect, it } from 'vitest';
import { generateAvailableStartTimes, findNextAvailableSlot, type SpaClosureSlot } from './spaAvailability';
it('finishes all December 31 spa bookings and cleanup by 4 PM for every resource',()=>{
 const closure:SpaClosureSlot={closure_date:'2026-12-31',appointment_time:'16:00',duration_minutes:480,cleanup_minutes:0,staff_id:null,room_id:null};
 for(const therapist of ['teresa','other',null]) {
  const hours={id:'nye',service_id:'massage',therapist_id:therapist,room_id:null,day_of_week:4,start_time:'10:00',end_time:'19:00',is_active:true,max_bookings:1,specific_date:null,starts_on:null};
  const slots=generateAvailableStartTimes([hours],'massage',new Date(2026,11,31),60,15,[closure]);
  expect(slots).toContain('14:45');
  expect(slots).not.toContain('15:00');
  expect(slots.some(t=>t>'14:45')).toBe(false);
 }
});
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
it('does not treat an unassigned appointment as a whole-spa closure',()=>{
 const unassigned={appointment_time:'13:00',duration_minutes:60,cleanup_minutes:15,staff_id:null,room_id:null};
 expect(generateAvailableStartTimes([window],'massage',new Date(2026,11,24),60,15,[unassigned])).toContain('13:00');
});
it('still blocks assigned resources including cleanup, but keeps another resource free',()=>{
 const assigned={appointment_time:'13:00',duration_minutes:60,cleanup_minutes:15,staff_id:'teresa',room_id:'room'};
 const slots=generateAvailableStartTimes([window],'massage',new Date(2026,11,24),60,15,[assigned]);
 expect(slots).not.toContain('14:00'); expect(slots).toContain('14:15');
 expect(generateAvailableStartTimes([{...window,therapist_id:'other',room_id:'other-room'}],'massage',new Date(2026,11,24),60,15,[assigned])).toContain('13:00');
});
it('keeps a real whole-spa closure blocked when mixed with unassigned appointments',()=>{
 const unassigned={appointment_time:'13:00',duration_minutes:60,cleanup_minutes:15,staff_id:null,room_id:null};
 expect(generateAvailableStartTimes([{...window,day_of_week:5}],'massage',new Date(2026,11,25),60,15,[unassigned,friday])).toEqual([]);
});
it('does not hide unassigned recovery windows, but still blocks a matching room',()=>{
 const recovery={...window,therapist_id:null,room_id:null};
 const unassigned={appointment_time:'13:00',duration_minutes:60,cleanup_minutes:15,staff_id:null,room_id:null};
 expect(generateAvailableStartTimes([recovery],'massage',new Date(2026,11,24),10,0,[unassigned])).toContain('13:00');
 expect(generateAvailableStartTimes([window],'massage',new Date(2026,11,24),60,15,[{...unassigned,room_id:'room'}])).not.toContain('13:00');
});
it('respects staff-selected resources without making an unassigned booking global',()=>{
 const booking={appointment_time:'13:00',duration_minutes:60,cleanup_minutes:15,staff_id:'other',room_id:null};
 expect(generateAvailableStartTimes([window],'massage',new Date(2026,11,24),60,15,[booking],{therapistId:'other'})).not.toContain('13:00');
});
