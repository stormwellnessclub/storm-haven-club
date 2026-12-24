// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
let db: PGlite;
const ta='00000000-0000-4000-8000-000000000001',tb='00000000-0000-4000-8000-000000000002',tc='00000000-0000-4000-8000-000000000003';
const room='00000000-0000-4000-8000-000000000004',svc='00000000-0000-4000-8000-000000000005';
const ga=JSON.stringify({name:'Test One',email:'one@example.test',phone:'3135550101'}),gb=JSON.stringify({name:'Test Two',email:'two@example.test',phone:'3135550102'});
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create type app_role as enum('super_admin','admin','manager','front_desk','spa_staff');
 create table test_auth(staff boolean);insert into test_auth values(true);
 create function auth.uid() returns uuid language sql as $$select '${ta}'::uuid$$;
 create function auth.role() returns text language sql as $$select 'authenticated'$$;
 create function has_any_role(uuid,app_role[]) returns boolean language sql SECURITY DEFINER as $$select staff from test_auth$$;
 create function phone_tail(text) returns text language sql as $$select right(regexp_replace($1,'[^0-9]','','g'),10)$$;
 create table spa_therapists(id uuid primary key,is_active bool default true);
 create table spa_rooms(id uuid primary key,is_active bool default true);
 create table spa_services(id uuid primary key,name text,category text,price numeric,member_price numeric,duration_minutes int,cleanup_minutes int,is_active bool);
 create table spa_therapist_services(therapist_id uuid,service_id uuid);
 create table spa_appointments(id uuid primary key default gen_random_uuid(),staff_id uuid,room_id uuid,user_id uuid,member_id uuid,service_id text,service_name text,service_category text,service_price numeric,member_price numeric,appointment_date date,appointment_time time,duration_minutes integer,cleanup_minutes integer,status text,amount_paid numeric,payment_intent_id text,staff_notes text,guest_name text,guest_email text,guest_phone text,created_via text,created_by_user_id uuid);
 create table spa_therapist_blocks(id uuid,therapist_id uuid,block_date date,start_time time,end_time time);
 create table private_event_blocks(block_date date,start_time time,end_time time,spa_room_id uuid);
 insert into spa_therapists(id) values('${ta}'),('${tb}'),('${tc}');insert into spa_rooms(id) values('${room}');
 insert into spa_services values('${svc}','Storm Signature Massage — 60','Massage',155,null,60,15,true);
 insert into spa_therapist_services values('${ta}','${svc}'),('${tb}','${svc}');`);
 await db.exec(readFileSync('drizzle/migrations/0282_spa_date_specific_closures.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0284_keep_spa_closure_exception_fixed.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0289_spa_exact_room_pair.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0290_spa_room_pair_policy_cached_identity.sql','utf8'));
},30000);
beforeEach(async()=>{await db.exec('reset role;truncate spa_room_pairs,spa_appointments,spa_schedule_closures,spa_therapist_blocks;update test_auth set staff=true;');});
afterAll(async()=>{await db?.close();});
const pair=(date='2026-12-26')=>db.query<{ids:string[]}>(`select staff_book_spa_room_pair($1,$2,'11:00',$3,$4,$5,$6,$7,'Private guest pass: $60 separately.','Owner approved shared room and manual therapist assignment.') ids`,[svc,date,room,ta,tb,ga,gb]);
const count=async(table:string)=>(await db.query<{n:number}>(`select count(*)::int n from ${table}`)).rows[0].n;
const third=(staff=tc,time='11:00',duration=60)=>db.query(`insert into spa_appointments(staff_id,room_id,service_id,appointment_date,appointment_time,duration_minutes,cleanup_minutes,status) values($1,$2,$3,'2026-12-26',$4,$5,15,'confirmed')`,[staff,room,svc,time,duration]);
it('books exactly two separate unpaid guests in the same room without requiring recurring-hour changes',async()=>{
 const ids=(await pair()).rows[0].ids;expect(ids).toHaveLength(2);expect(new Set(ids).size).toBe(2);
 const rows=(await db.query<any>('select staff_id,room_id,appointment_time,duration_minutes,guest_email,amount_paid,payment_intent_id,staff_notes from spa_appointments order by guest_email')).rows;
 expect(rows).toEqual([{staff_id:ta,room_id:room,appointment_time:'11:00:00',duration_minutes:60,guest_email:'one@example.test',amount_paid:null,payment_intent_id:null,staff_notes:'Private guest pass: $60 separately.'},{staff_id:tb,room_id:room,appointment_time:'11:00:00',duration_minutes:60,guest_email:'two@example.test',amount_paid:null,payment_intent_id:null,staff_notes:'Private guest pass: $60 separately.'}]);
});
it('blocks a third room booking and preserves cleanup to 12:15',async()=>{
 await pair();await expect(third()).rejects.toThrow(/conflict: room/);await expect(third(tc,'12:00')).rejects.toThrow(/conflict: room/);await third(tc,'12:15');
});
it('keeps ordinary conflict checks closed for outsiders but allows a paired booking to be checked for edits',async()=>{
 const [id]=(await pair()).rows[0].ids;
 const check=async(exclude:string|null)=>(await db.query<any>(`select * from check_spa_appointment_conflict('2026-12-26','11:00',60,15,$1,$2,$3)`,[ta,room,exclude])).rows[0];
 expect((await check(null)).has_conflict).toBe(true);expect((await check(id)).has_conflict).toBe(false);
 await db.query(`update spa_appointments set status='checked_in' where id=$1`,[id]);
 await expect(db.query(`update spa_appointments set appointment_time='12:00' where id=$1`,[id])).rejects.toThrow(/cannot change/);
});
it('a conflict for the second therapist leaves neither booking nor approval saved',async()=>{
 await db.query(`insert into spa_appointments(staff_id,service_id,appointment_date,appointment_time,duration_minutes,cleanup_minutes,status) values($1,$2,'2026-12-26','11:00',60,15,'confirmed')`,[tb,svc]);
 await expect(pair()).rejects.toThrow(/conflict: staff/);expect(await count('spa_appointments')).toBe(1);expect(await count('spa_room_pairs')).toBe(0);
});
it('never overrides therapist blocks or date-specific spa closures',async()=>{
 await db.query(`insert into spa_therapist_blocks values(gen_random_uuid(),$1,'2026-12-26','10:00','12:00')`,[tb]);
 await expect(pair()).rejects.toThrow(/staff_block/);expect(await count('spa_room_pairs')).toBe(0);
 await db.exec('truncate spa_therapist_blocks;');
 await db.exec(`insert into spa_schedule_closures(closure_date,start_time,end_time) values('2026-12-26','00:00','24:00')`);
 await expect(pair()).rejects.toThrow(/schedule is closed|schedule_closed/);expect(await count('spa_appointments')).toBe(0);
});
it('does not let a non-staff caller approve a pair or read its private record',async()=>{
 await pair();await db.exec('update test_auth set staff=false');
 await expect(pair('2026-12-27')).rejects.toThrow(/Only staff/);
 await db.exec('set role authenticated');expect((await db.query('select * from spa_room_pairs')).rows).toEqual([]);
 await expect(db.query('insert into spa_room_pairs(id) values(gen_random_uuid())')).rejects.toThrow(/permission denied/);await db.exec('reset role');
});
it('rejects invalid second guest without a partial appointment',async()=>{
 await expect(db.query(`select staff_book_spa_room_pair($1,'2026-12-26','11:00',$2,$3,$4,$5,'{}','Notes','Approval')`,[svc,room,ta,tb,ga])).rejects.toThrow(/Each guest/);
 expect(await count('spa_appointments')).toBe(0);expect(await count('spa_room_pairs')).toBe(0);
});
it('privileged owner-request insertion saves the approval and both bookings in one statement',async()=>{
 const a='00000000-0000-4000-8000-0000000000a1',b='00000000-0000-4000-8000-0000000000b1';
 await db.query(`WITH approved AS (
 INSERT INTO spa_room_pairs(appointment_a,appointment_b,room_id,staff_a,staff_b,appointment_date,appointment_time,duration_minutes,cleanup_minutes,approval_note)
 VALUES($1,$2,$3,$4,$5,'2026-12-26','11:00',60,15,'Owner request') RETURNING *)
 INSERT INTO spa_appointments(id,staff_id,room_id,service_id,appointment_date,appointment_time,duration_minutes,cleanup_minutes,status)
 SELECT x.id,x.staff,p.room_id,$6,p.appointment_date,p.appointment_time,p.duration_minutes,p.cleanup_minutes,'confirmed'
 FROM approved p CROSS JOIN LATERAL(VALUES(p.appointment_a,p.staff_a),(p.appointment_b,p.staff_b)) x(id,staff)`,[a,b,room,ta,tb,svc]);
 expect(await count('spa_appointments')).toBe(2);expect(await count('spa_room_pairs')).toBe(1);
});
