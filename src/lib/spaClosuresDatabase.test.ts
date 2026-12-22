// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
let db: PGlite;
const teresa='85fae30e-efae-4a3d-86dd-5101ba4bc25c', other='00000000-0000-4000-8000-000000000002';
const kept='178a861e-6730-42c4-a4ac-2af1a4c8c0a8';
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
 create type app_role as enum ('super_admin','admin','manager','front_desk','spa_staff');
 create function auth.uid() returns uuid language sql as $$select null::uuid$$;
 create function has_any_role(uuid,app_role[]) returns boolean language sql as $$select false$$;
 create table spa_therapists(id uuid primary key);
 create table spa_appointments(id uuid primary key default gen_random_uuid(),staff_id uuid,room_id uuid,user_id uuid,member_id uuid,service_id text,appointment_date date,appointment_time time,duration_minutes integer,cleanup_minutes integer,status text,amount_paid numeric);
 create table spa_therapist_blocks(id uuid,therapist_id uuid,block_date date,start_time time,end_time time);
 create table private_event_blocks(block_date date,start_time time,end_time time,spa_room_id uuid);
 insert into spa_therapists values ('${teresa}'),('${other}');`);
 await db.exec(readFileSync('drizzle/migrations/0282_spa_date_specific_closures.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0283_public_spa_closure_calendar.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0284_keep_spa_closure_exception_fixed.sql','utf8'));
},30000);
beforeEach(async()=>{
 await db.exec(`truncate spa_schedule_closures,spa_appointments;
 insert into spa_appointments(id,staff_id,service_id,appointment_date,appointment_time,duration_minutes,cleanup_minutes,status) values ('${kept}','${teresa}','massage','2026-12-24','13:30',60,15,'confirmed');
 insert into spa_schedule_closures(closure_date,start_time,end_time,therapist_id,exempt_appointment_id) values ('2026-12-24','13:00','24:00','${teresa}','${kept}'),('2026-12-25','00:00','24:00',null,null);`);
});
afterAll(async()=>{await db?.close();});
const book=(date='2026-12-24',time='13:00',staff:string|null=teresa,duration=60,cleanup=15)=>db.query(`insert into spa_appointments(staff_id,service_id,appointment_date,appointment_time,duration_minutes,cleanup_minutes,status) values ($1,'massage',$2,$3,$4,$5,'confirmed')`,[staff,date,time,duration,cleanup]);
it('blocks every additional Teresa appointment from 1 PM Thursday',async()=>{
 for(const time of ['13:00','13:30','14:45','19:00','23:30']) await expect(book('2026-12-24',time)).rejects.toThrow('schedule is closed');
});
it('rejects an earlier treatment extending into closed time',async()=>{await expect(book('2026-12-24','12:15')).rejects.toThrow('schedule is closed');});
it('keeps before-cutoff appointments and other therapists/dates available',async()=>{
 await book('2026-12-24','11:45'); await book('2026-12-24','15:00',other); await book('2026-12-26','15:00');
});
it('keeps the existing appointment and permits attendance and checkout updates',async()=>{
 await db.exec(`update spa_appointments set status='checked_in',amount_paid=120 where id='${kept}'; update spa_appointments set status='completed' where id='${kept}';`);
 expect((await db.query<{status:string,appointment_time:string}>(`select status,appointment_time from spa_appointments where id='${kept}'`)).rows[0]).toEqual({status:'completed',appointment_time:'13:30:00'});
});
it('never allows the exception to move or extend within closed time',async()=>{
 for(const change of ["appointment_time='14:00'","duration_minutes=90","staff_id=null","service_id='another'"])
 await expect(db.exec(`update spa_appointments set ${change} where id='${kept}'`)).rejects.toThrow('schedule is closed');
});
it('closes all of Friday including both therapists and therapist-free recovery',async()=>{
 for(const staff of [teresa,other,null]) for(const time of ['00:00','08:00','13:00','23:45']) await expect(book('2026-12-25',time,staff,10,0)).rejects.toThrow('schedule is closed');
});
it('conflict RPC refuses Friday with no resources and protects only the unchanged exception',async()=>{
 const check=async(date:string,time:string,staff:string|null,exclude:string|null=null)=>(await db.query<{has_conflict:boolean}>(`select * from check_spa_appointment_conflict($1,$2,60,15,$3,null,$4)`,[date,time,staff,exclude])).rows[0].has_conflict;
 expect(await check('2026-12-25','12:00',null)).toBe(true);
 expect(await check('2026-12-24','13:30',teresa)).toBe(true);
 expect(await check('2026-12-24','13:30',teresa,kept)).toBe(false);
 expect(await check('2026-12-24','14:00',teresa,kept)).toBe(true);
});
it('requires review of conflicting appointments instead of cancelling them',async()=>{
 await book('2026-12-26','13:30');
 await expect(db.exec(`insert into spa_schedule_closures(closure_date,start_time,therapist_id) values ('2026-12-26','13:00','${teresa}')`)).rejects.toThrow('existing appointment');
 expect((await db.query<{n:number}>(`select count(*)::int n from spa_appointments where appointment_date='2026-12-26'`)).rows[0].n).toBe(1);
});
it('returns global busy slots without client or exception details',async()=>{
 const rows=(await db.query(`select * from get_spa_busy_slots('2026-12-25')`)).rows;
 expect(rows).toEqual([{appointment_time:'00:00:00',duration_minutes:1440,cleanup_minutes:0,staff_id:null,room_id:null}]);
});
it('allows public closure times but refuses customer access to closure exceptions',async()=>{
 await db.exec('set role anon');
 expect((await db.query(`select * from get_spa_closure_slots('2026-12-24','2026-12-26')`)).rows).toHaveLength(2);
 await expect(db.query('select exempt_appointment_id from spa_schedule_closures')).rejects.toThrow('permission denied');
 await db.exec('reset role;set role authenticated');
 expect((await db.query('select * from spa_schedule_closures')).rows).toEqual([]);
 await db.exec('reset role');
});
