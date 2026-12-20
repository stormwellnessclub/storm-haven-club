// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
let db: PGlite;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const service = id(1), first = id(2), second = id(3), room1 = id(4), room2 = id(5), window1 = id(6), window2 = id(7);
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create type app_role as enum ('super_admin','admin','manager','spa_staff','front_desk');
    create function auth.role() returns text language sql as $$select 'authenticated'::text$$;
    create function auth.uid() returns uuid language sql as $$select '${id(10)}'::uuid$$;
    create function has_any_role(uuid,app_role[]) returns boolean language sql as $$select coalesce(current_setting('test.staff',true),'false')='true'$$;
    create table spa_therapists(id uuid primary key,full_name text,is_active boolean);
    create table spa_services(id uuid primary key,name text,is_active boolean,duration_minutes integer,cleanup_minutes integer);
    create table spa_therapist_services(therapist_id uuid,service_id uuid);
    create table spa_service_availability(id uuid primary key,service_id uuid,therapist_id uuid,room_id uuid,day_of_week integer,start_time time,end_time time,is_active boolean,specific_date date,starts_on date);
    create table spa_appointments(id uuid primary key,staff_id uuid,room_id uuid,appointment_date date,appointment_time time,duration_minutes integer,cleanup_minutes integer,status text);
    create table spa_therapist_blocks(id uuid primary key,therapist_id uuid,block_date date,start_time time,end_time time);
    create table spa_service_requests(id uuid primary key,service_name text,requested_date date,requested_time text,status text default 'new');
    create table test_alerts(request_id uuid,therapist_id uuid);
    create function notify_staff_instant_alert() returns trigger language plpgsql as $$begin insert into test_alerts values (new.id,new.assigned_therapist_id); return new; end$$;
    insert into spa_therapists values ('${first}','First',true),('${second}','Second',true);
    insert into spa_services values ('${service}','Facial — 60',true,60,15);`);
  const conflict = readFileSync('drizzle/migrations/0133_spa_therapist_time_blocks.sql','utf8');
  await db.exec(conflict.slice(conflict.indexOf('CREATE OR REPLACE FUNCTION public.check_spa_appointment_conflict')));
  for (const file of ['0268_spa_therapist_request_assignment','0269_spa_online_assignment_choice','0270_spa_assignment_alternate_rooms','0273_spa_requests_wait_for_staff_assignment']) await db.exec(readFileSync(`drizzle/migrations/${file}.sql`,'utf8'));
},30000);
beforeEach(async () => {
  await db.exec(`truncate spa_appointments,spa_therapist_blocks,spa_service_requests,spa_service_availability,spa_therapist_services,test_alerts;
    select set_config('test.staff','true',false);
    insert into spa_therapist_services values ('${first}','${service}'),('${second}','${service}');
    insert into spa_service_availability values
      ('${window1}','${service}','${first}','${room1}',0,'10:00','18:00',true,null,null),
      ('${window2}','${service}','${second}','${room2}',0,'10:00','18:00',true,null,null);`);
});
afterAll(async () => { await db?.close(); });
const pick = async (time='12:00') => (await db.query<{ choice:string|null }>('select spa_online_assignment($1,\'2026-12-20\',$2) choice',[service,time])).rows[0].choice;
const request = async (time:string|null='12:00') => {
  await db.query('insert into spa_service_requests(id,service_name,requested_date,requested_time,assigned_therapist_id) values ($1,\'Facial — 60\',\'2026-12-20\',$2,$3)',[id(20),time,second]);
  return (await db.query<{ assigned_therapist_id:string|null }>('select assigned_therapist_id from spa_service_requests')).rows[0].assigned_therapist_id;
};
it('keeps new requests unassigned even with an available therapist or a forged selection',async () => {
  expect(await request()).toBeNull();
  expect((await db.query('select * from test_alerts')).rows).toEqual([]);
  expect(await pick()).toBe(window1);
});
it('chooses the lighter day when both approved therapists are available',async () => {
  await db.exec(`insert into spa_appointments values ('${id(30)}','${first}','${room1}','2026-12-20','15:00',60,15,'confirmed')`);
  expect(await pick()).toBe(window2); expect(await request()).toBeNull();
});
it('never assigns an unapproved therapist',async () => {
  await db.exec(`delete from spa_therapist_services where therapist_id='${first}'`);
  expect(await pick()).toBe(window2); expect(await request()).toBeNull();
});
it('respects time-off blocks and existing bookings including cleanup',async () => {
  await db.exec(`insert into spa_therapist_blocks values ('${id(31)}','${first}','2026-12-20','11:00','14:00');
    insert into spa_appointments values ('${id(32)}','${second}','${room2}','2026-12-20','11:00',60,15,'confirmed')`);
  expect(await pick()).toBeNull(); expect(await request()).toBeNull();
  expect(await pick('12:15')).toBe(window2);
});
it('keeps requests unassigned without a valid time',async () => {
  expect(await request(null)).toBeNull();
});
it('keeps legacy online bookings working with no approvals but does not invent a request assignment',async () => {
  await db.exec('delete from spa_therapist_services');
  expect(await pick()).toBe(window1); expect(await request()).toBeNull();
});
it('uses a second free room for the same therapist when the first room is busy',async () => {
  await db.exec(`delete from spa_therapist_services where therapist_id='${second}';
    insert into spa_service_availability values ('${id(8)}','${service}','${first}','${room2}',0,'10:00','18:00',true,null,null);
    insert into spa_appointments values ('${id(33)}',null,'${room1}','2026-12-20','12:00',60,15,'confirmed')`);
  expect(await pick()).toBe(id(8));
});
it('alerts only on an assignment change and preserves request status',async () => {
  await request();
  await db.exec(`update spa_service_requests set assigned_therapist_id='${second}' where id='${id(20)}';
    update spa_service_requests set assigned_therapist_id='${second}' where id='${id(20)}'`);
  expect((await db.query('select * from test_alerts')).rows).toEqual([{request_id:id(20),therapist_id:second}]);
  expect((await db.query<{status:string}>('select status from spa_service_requests')).rows[0].status).toBe('new');
});
it('rejects an unavailable or unapproved manual assignment',async () => {
  await request();
  await db.exec(`insert into spa_therapist_blocks values ('${id(31)}','${second}','2026-12-20','11:00','14:00')`);
  await expect(db.exec(`update spa_service_requests set assigned_therapist_id='${second}'`)).rejects.toThrow('not available');
  await db.exec(`delete from spa_therapist_services where therapist_id='${second}'`);
  await expect(db.exec(`update spa_service_requests set assigned_therapist_id='${second}'`)).rejects.toThrow('not approved');
});
it('rejects client access to staff identity and qualification details',async () => {
  await db.exec("select set_config('test.staff','false',false)");
  await expect(db.query('select * from staff_spa_assignment_options($1,\'2026-12-20\',\'12:00\')',[service])).rejects.toThrow('Staff access required');
  await db.exec('set role anon');
  await expect(db.query('select * from spa_assignment_candidates($1,\'2026-12-20\',\'12:00\')',[service])).rejects.toThrow('permission denied');
  await db.exec('reset role');
});

it('requires staff before a request assignment can trigger a therapist text',async () => {
  await request();
  await db.exec("select set_config('test.staff','false',false)");
  await expect(db.exec(`update spa_service_requests set assigned_therapist_id='${second}'`)).rejects.toThrow('Staff access required');
  expect((await db.query('select * from test_alerts')).rows).toEqual([]);
});
