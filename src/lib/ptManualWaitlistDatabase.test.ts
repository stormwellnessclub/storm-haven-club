// @vitest-environment node
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
let db: PGlite;
const trainer='00000000-0000-0000-0000-000000000001', other='00000000-0000-0000-0000-000000000002';
const at=(time='17:30',date='2026-12-23')=>`${date}T${time}:00-05:00`;
const scalar=async(sql:string)=>(await db.query<{result:any}>(`SELECT ${sql} AS result`)).rows[0].result;
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`CREATE SCHEMA auth; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
 CREATE TYPE app_role AS ENUM ('admin','super_admin','manager','front_desk');
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT '${other}'::uuid$$;
 CREATE FUNCTION has_any_role(uuid,app_role[]) RETURNS boolean LANGUAGE sql AS $$SELECT false$$;
 CREATE FUNCTION current_user_email() RETURNS text LANGUAGE sql AS $$SELECT 'isolated@example.test'$$;
 CREATE FUNCTION pt_assert_client_request_allowed(uuid) RETURNS void LANGUAGE plpgsql AS $$BEGIN RETURN; END$$;
 CREATE FUNCTION pt_effective_client_booking_mode(uuid) RETURNS text LANGUAGE sql AS $$SELECT 'request'$$;
 CREATE TABLE instructors(id uuid PRIMARY KEY,first_name text,last_name text,is_active bool);
 CREATE TABLE pt_trainer_availability(instructor_id uuid,weekday int,start_time time,end_time time,effective_start date,effective_end date,is_public bool);
 CREATE TABLE pt_trainer_overrides(instructor_id uuid,date date,end_date date,kind text,start_time time,end_time time,is_public bool);
 CREATE TABLE pt_session_types(id uuid,name text,is_active bool,client_requestable bool,duration_minutes int,default_location_id uuid,format text);
 CREATE TABLE pt_trainer_services(instructor_id uuid,session_type_id uuid);
 CREATE TABLE class_sessions(instructor_id uuid,is_cancelled bool,session_date date,start_time time,end_time time);
 CREATE TABLE pt_appointments(instructor_id uuid,status text,starts_at timestamptz,ends_at timestamptz);
 CREATE TABLE training_requests(id uuid DEFAULT gen_random_uuid(),service text,full_name text,email text,phone text,is_member bool,status text,submitted_by_user_id uuid,client_user_id uuid,requested_trainer_id uuid,confirmed_trainer_id uuid,pt_session_type_id uuid,preferred_date date,preferred_time time,flexibility_note text,client_note text,request_status text,earliest_time time,latest_time time,flexibility text,requested_slot_at timestamptz,request_kind text,origin text,alt_date date,alt_time time,alt_trainer_id uuid,alt_note text,offered_at timestamptz,offered_by uuid,updated_at timestamptz);
 CREATE TABLE profiles(user_id uuid,first_name text,last_name text,email text,phone text);
 CREATE TABLE members(user_id uuid,status text);
 CREATE TABLE pt_waitlist(id uuid DEFAULT gen_random_uuid(),client_user_id uuid,status text DEFAULT 'waiting',preferred_trainer_id uuid,session_type_id uuid,preferred_date date,preferred_time time,flexibility text,notes text,created_by uuid);
 CREATE TABLE test_core(availability text,client_conflicts jsonb);
 INSERT INTO test_core VALUES('available','[]');
 CREATE FUNCTION pt_check_slot_core(timestamptz,timestamptz,uuid,uuid,uuid,text,uuid,uuid) RETURNS jsonb LANGUAGE sql AS $$SELECT jsonb_build_object('has_conflict',false,'availability',availability,'client_conflicts',client_conflicts,'confirmed',0,'pending_requests',0,'capacity',3) FROM test_core$$;
 INSERT INTO instructors VALUES('${trainer}','Isolated','Storm',true),('${other}','Other','Trainer',true);
 INSERT INTO pt_session_types VALUES('${trainer}','Semi Private',true,true,60,NULL,'semi_private');
 INSERT INTO pt_trainer_services VALUES('${trainer}','${trainer}'),('${other}','${trainer}');
 INSERT INTO profiles VALUES('${other}','Isolated','Client','isolated@example.test','');`);
 const hidden=readFileSync('drizzle/migrations/0226_pt_client_times_respect_hidden_schedules.sql','utf8');
 const staff=hidden.slice(0,hidden.indexOf('REVOKE ALL')).split('pt_trainer_day_windows_public').join('pt_trainer_day_windows').replace('AND v.is_public = true','').replace('AND coalesce(o.is_public, true) = true','');
 await db.exec(staff);
 await db.exec(readFileSync('src/lib/test-fixtures/ptSameDayBaseline.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0219_pt_same_day_request_times.sql','utf8'));
 await db.exec(hidden);
 await db.exec(readFileSync('drizzle/migrations/0285_pt_manual_waitlist_times.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0286_pt_manual_waitlist_no_blocked_fallback.sql','utf8'));
 await db.exec(`CREATE FUNCTION pt_test_now() RETURNS timestamptz LANGUAGE sql AS $$SELECT '2026-12-22T04:00:00Z'::timestamptz$$;`);
 const defs=await db.query<{definition:string}>(`SELECT pg_get_functiondef(oid) definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('pt_manual_waitlist_slot_eligible','pt_client_slot_is_open','pt_client_slot_is_full','pt_client_request_times','pt_client_request_times_all','pt_request_create','pt_request_client_change')`);
 for(const row of defs.rows) await db.exec(row.definition.split('now()').join('public.pt_test_now()'));
},30000);
beforeEach(async()=>{
 await db.exec(`TRUNCATE pt_trainer_waitlist_slots,pt_trainer_availability,pt_trainer_overrides,class_sessions,pt_appointments,training_requests,pt_waitlist;
 UPDATE test_core SET availability='available',client_conflicts='[]';
 INSERT INTO pt_trainer_availability VALUES('${trainer}',3,'16:30','19:30',NULL,NULL,false),('${other}',3,'16:30','19:30',NULL,NULL,true);
 INSERT INTO pt_trainer_waitlist_slots(instructor_id,slot_date,start_time) VALUES('${trainer}','2026-12-23','17:30'),('${trainer}','2026-12-23','18:30');`);
});
afterAll(async()=>{await db?.close();});
it('publishes only December 23 5:30 and 6:30 as full for the existing Waitlist buttons',async()=>{
 const slots=await scalar(`pt_client_request_times_all('${trainer}','2026-12-23',1)`);
 const mine=slots.filter((s:any)=>s.trainer_id===trainer);
 expect(mine.map((s:any)=>[s.starts_at,s.status])).toEqual([['2026-12-23T22:30:00+00:00','full'],['2026-12-23T23:30:00+00:00','full']]);
 expect(slots.filter((s:any)=>s.trainer_id===other).every((s:any)=>s.status==='open')).toBe(true);
 expect(await scalar(`pt_client_request_times_all('${trainer}','2026-12-30',1)`)).not.toEqual(expect.arrayContaining([expect.objectContaining({trainer_id:trainer})]));
 expect(await scalar(`pt_client_request_times('${trainer}','${trainer}','2026-12-23',1)`)).toEqual([]);
});
it('refuses selected-slot and legacy date/time ordinary requests, including overlapping starts',async()=>{
 for(const time of ['17:30','18:30']){
  await expect(scalar(`pt_request_create('${trainer}','${trainer}',p_slot_starts_at=>'${at(time)}')`)).rejects.toThrow('SLOT_TAKEN');
  await expect(scalar(`pt_request_create('${trainer}','${trainer}','2026-12-23','${time}')`)).rejects.toThrow('waitlist-only');
 }
 await expect(scalar(`pt_request_create('${trainer}','${trainer}','2026-12-23','17:45')`)).rejects.toThrow('waitlist-only');
 expect(await scalar('(SELECT count(*)::int FROM training_requests)')).toBe(0);
});
it('joins once, reports On waitlist, rejects duplicate and creates no appointment',async()=>{
 await scalar(`pt_waitlist_join('${trainer}','${trainer}','${at()}')`);
 const slots=await scalar(`pt_client_request_times_all('${trainer}','2026-12-23',1)`);
 expect(slots.find((s:any)=>s.starts_at==='2026-12-23T22:30:00+00:00'&&s.trainer_id===trainer).status).toBe('waitlisted');
 await expect(scalar(`pt_waitlist_join('${trainer}','${trainer}','${at()}')`)).rejects.toThrow('already on the waitlist');
 expect(await scalar('(SELECT count(*)::int FROM pt_appointments)')).toBe(0);
});
it('rejects changing a pending request into a waitlist-only time and preserves its original time',async()=>{
 const id=await scalar(`pt_request_create('${trainer}','${other}',p_slot_starts_at=>'${at('16:30')}')`);
 await expect(scalar(`pt_request_client_change('${id}','${trainer}','${at()}')`)).rejects.toThrow('SLOT_TAKEN');
 expect(await scalar(`(SELECT preferred_time::text FROM training_requests WHERE id='${id}')`)).toBe('16:30:00');
});
it('time off and classes added later hide marked times and prevent joining',async()=>{
 for(const blocked of ['block','class']){
  if(blocked==='block') await db.exec(`INSERT INTO pt_trainer_overrides VALUES('${trainer}','2026-12-23',NULL,'block','17:00','19:30',true)`);
  else await db.exec(`TRUNCATE pt_trainer_overrides; INSERT INTO class_sessions VALUES('${trainer}',false,'2026-12-23','17:00','19:30')`);
  const slots=await scalar(`pt_client_request_times_all('${trainer}','2026-12-23',1)`);
  expect(slots.filter((s:any)=>s.trainer_id===trainer)).toEqual([]);
  await expect(scalar(`pt_waitlist_join('${trainer}','${trainer}','${at()}')`)).rejects.toThrow('not full');
 }
});
it('rejects marker writes outside real hours or over time off and classes',async()=>{
 await expect(db.exec(`INSERT INTO pt_trainer_waitlist_slots(instructor_id,slot_date,start_time) VALUES('${trainer}','2026-12-23','19:30')`)).rejects.toThrow('fit working hours');
 await db.exec(`INSERT INTO class_sessions VALUES('${trainer}',false,'2026-12-30','17:30','18:30')`);
 await expect(db.exec(`INSERT INTO pt_trainer_waitlist_slots(instructor_id,slot_date,start_time) VALUES('${trainer}','2026-12-30','17:30')`)).rejects.toThrow('overlap a class');
});
it('keeps elapsed and ineligible-service waitlists unavailable and honors the client own conflict',async()=>{
 expect(await scalar(`pt_client_slot_is_full('2026-12-16T22:30:00Z','${trainer}','${trainer}','${other}')`)).toBe(false);
 expect(await scalar(`pt_client_slot_is_full('${at()}','${other}','${trainer}','${other}')`)).toBe(false);
 await db.exec(`UPDATE test_core SET client_conflicts='[{"id":"isolated"}]'`);
 await expect(scalar(`pt_waitlist_join('${trainer}','${trainer}','${at()}')`)).rejects.toThrow('not full');
});
it('markers do not change staff hours or existing appointments and stay unreadable to clients',async()=>{
 await db.exec(`INSERT INTO pt_appointments VALUES('${trainer}','scheduled','${at('16:30')}','${at('17:30')}')`);
 expect((await db.query(`SELECT * FROM pt_trainer_day_windows('${trainer}','2026-12-23')`)).rows).toHaveLength(1);
 expect(await scalar('(SELECT count(*)::int FROM pt_appointments)')).toBe(1);
 await db.exec('SET ROLE authenticated');
 expect((await db.query('SELECT * FROM pt_trainer_waitlist_slots')).rows).toEqual([]);
 await expect(db.exec(`INSERT INTO pt_trainer_waitlist_slots(instructor_id,slot_date,start_time) VALUES('${trainer}','2026-12-30','17:30')`)).rejects.toThrow();
 await db.exec('RESET ROLE');
});

it('public hours cannot make a time-off-blocked marker joinable through an existing booking',async()=>{
 await db.exec(`UPDATE pt_trainer_availability SET is_public=true WHERE instructor_id='${trainer}';
 INSERT INTO pt_appointments VALUES('${trainer}','scheduled','${at()}','${at('18:30')}');
 INSERT INTO pt_trainer_overrides VALUES('${trainer}','2026-12-23',NULL,'block','17:00','19:30',true)`);
 expect(await scalar(`pt_client_slot_is_full('${at()}','${trainer}','${trainer}','${other}')`)).toBe(false);
});
