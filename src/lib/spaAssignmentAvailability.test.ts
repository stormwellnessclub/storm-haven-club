import { expect, it } from 'vitest';
import { generateAvailableStartTimes } from './spaAvailability';
const window = {id:'a',service_id:'service',therapist_id:'first',room_id:'room1',day_of_week:0,start_time:'10:00',end_time:'18:00',is_active:true,max_bookings:1,specific_date:null,starts_on:null};
it('retains a time when the first therapist is occupied but another resource combination is free', () => {
 const windows=[window,{...window,id:'b',therapist_id:'second',room_id:'room2'}];
 const busy=[{appointment_time:'12:00',duration_minutes:60,cleanup_minutes:15,staff_id:'first',room_id:'room1'}];
 expect(generateAvailableStartTimes(windows,'service',new Date(2026,11,20),60,15,busy)).toContain('12:00');
 expect(generateAvailableStartTimes(windows,'service',new Date(2026,11,20),60,15,busy,{therapistId:'first'})).not.toContain('12:00');
});
