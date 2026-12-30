// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
let db:PGlite;
const staff='00000000-0000-4000-8000-000000000001',person='00000000-0000-4000-8000-000000000002';
const session='00000000-0000-4000-8000-000000000003',wait='00000000-0000-4000-8000-000000000004',pass='00000000-0000-4000-8000-000000000005',credit='00000000-0000-4000-8000-000000000006',member='00000000-0000-4000-8000-000000000007';
const q=(sql:string,args:any[]=[])=>db.query<any>(sql,args);
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create type app_role as enum('super_admin','admin','manager','front_desk');create type pass_status as enum('active','exhausted','expired');
 create table test_auth(id uuid);insert into test_auth values('${staff}');
 create function auth.uid() returns uuid language sql security definer as $$select id from public.test_auth$$;
 create function auth.role() returns text language sql as $$select 'authenticated'::text$$;
 create table user_roles(user_id uuid,role app_role);insert into user_roles values('${staff}','front_desk');
 create function has_any_role(uuid,app_role[]) returns boolean language sql security definer as $$select exists(select 1 from user_roles where user_id=$1 and role=any($2))$$;
 create function is_email_blocked(text) returns boolean language sql as $$select false$$;
 create function is_member_past_due(uuid) returns boolean language sql as $$select false$$;
 create table auth.users(id uuid,email text);insert into auth.users values('${person}','practice@example.invalid');
 create table members(id uuid,user_id uuid,status text);
 create table class_sessions(id uuid primary key,is_invite_only boolean default false,is_fundraiser boolean default false,is_cancelled boolean default false,current_enrollment int default 0,max_capacity int,override_price_cents int);
 create table class_waitlist(id uuid primary key,session_id uuid,user_id uuid,status text default 'waiting',payment_method text,pass_id uuid,member_credit_id uuid,credits_used int default 1,hold_refunded boolean default false,claimed_at timestamptz,refunded_at timestamptz,claim_expires_at timestamptz,updated_at timestamptz);
 create table class_bookings(id uuid primary key default gen_random_uuid(),session_id uuid,user_id uuid,member_id uuid,status text,payment_method text,member_credit_id uuid,pass_id uuid,credits_used int,amount_paid numeric,booked_at timestamptz);
 create table class_passes(id uuid primary key,user_id uuid,status pass_status,classes_remaining int,expires_at timestamptz,updated_at timestamptz);
 create table member_credits(id uuid primary key,user_id uuid,member_id uuid,credit_type text,credits_remaining int,expires_at timestamptz,updated_at timestamptz);
 create table manual_charges(id uuid primary key default gen_random_uuid(),user_id uuid,stripe_payment_intent_id text,status text,amount int,metadata jsonb);
 grant usage on schema public,auth to authenticated;grant select on class_bookings,class_waitlist,class_passes,member_credits to authenticated;
 alter table class_bookings enable row level security;create policy read_bookings on class_bookings for select to authenticated using(true);
 `);
 await db.exec(readFileSync('drizzle/migrations/0195_class_booking_owner_check.sql','utf8'));
 const refund=readFileSync('supabase/migrations/20260502224130_1e545dc8-bc44-41e0-bd33-9b31f5707587.sql','utf8');
 await db.exec(refund.slice(refund.indexOf('CREATE OR REPLACE FUNCTION public.refund_waitlist_hold')).split('GRANT EXECUTE')[0]);
 await db.exec(readFileSync('docs/class-waitlist-promotion.sql','utf8'));
},30000);
beforeEach(async()=>{await db.exec(`reset role;truncate class_bookings,class_waitlist,class_sessions,class_passes,member_credits,members,manual_charges;
 update test_auth set id='${staff}';insert into members values('${member}','${person}','active');
 insert into class_sessions(id,max_capacity) values('${session}',2);
 insert into class_passes values('${pass}','${person}','exhausted',0,now()+interval '10 days',now());
 insert into member_credits values('${credit}','${person}','${member}','class',0,now()+interval '10 days',now());
 insert into class_waitlist(id,session_id,user_id,payment_method,pass_id,member_credit_id) values('${wait}','${session}','${person}','pass','${pass}',null);
 set role authenticated;`);});
afterAll(async()=>{await db?.close();});
const promote=(method='pass',pid:string|null=pass,cid:string|null=null,pi:string|null=null)=>q('select staff_promote_class_waitlist($1,$2,$3,$4,$5) r',[wait,method,pid,cid,pi]);
const state=async()=>{await db.exec('reset role');const rows=await q(`select (select status from class_waitlist) status,(select hold_refunded from class_waitlist) refunded,(select classes_remaining from class_passes) balance,(select count(*)::int from class_bookings) bookings`);await db.exec('set role authenticated');return rows.rows[0];};
it('front desk can promote through the checked function but cannot insert directly',async()=>{await expect(q(`insert into class_bookings(session_id) values('${session}')`)).rejects.toThrow(/permission denied/);const r=(await promote()).rows[0].r;expect(r.success).toBe(true);expect(r.booking_id).toBeTruthy();expect(await state()).toEqual({status:'claimed',refunded:true,balance:0,bookings:1});});
it('held member credit is transferred once with booking and claimed status',async()=>{await db.exec(`reset role;update class_waitlist set payment_method='credits',pass_id=null,member_credit_id='${credit}';set role authenticated`);await promote('credits',null,credit);await db.exec('reset role');expect((await q('select credits_remaining from member_credits')).rows[0].credits_remaining).toBe(0);expect((await q('select credits_used,member_credit_id from class_bookings')).rows[0]).toEqual({credits_used:1,member_credit_id:credit});});
it('retry returns the same booking without another deduction',async()=>{const first=(await promote()).rows[0].r;const retry=(await promote()).rows[0].r;expect(retry).toEqual({...first,already_existed:true});expect((await state()).bookings).toBe(1);expect((await state()).balance).toBe(0);});
it('full class preserves the waiting entry and held payment',async()=>{await db.exec('reset role;update class_sessions set current_enrollment=2;set role authenticated');await expect(promote()).rejects.toThrow('Class is full');expect(await state()).toEqual({status:'waiting',refunded:false,balance:0,bookings:0});});
it('booking validation failure rolls back the hold refund',async()=>{await db.exec('reset role;update class_sessions set is_invite_only=true;set role authenticated');await expect(promote()).rejects.toThrow(/invite only/);expect(await state()).toEqual({status:'waiting',refunded:false,balance:0,bookings:0});});
it('expired pass cannot create a booking or lose its hold',async()=>{await db.exec("reset role;update class_passes set expires_at=now()-interval '1 day';set role authenticated");await expect(promote()).rejects.toThrow(/expired/);expect((await state()).refunded).toBe(false);});
it('previously refunded hold consumes an available class exactly once',async()=>{await db.exec('reset role;update class_passes set classes_remaining=1,status=\'active\';update class_waitlist set hold_refunded=true;set role authenticated');await promote();expect((await state()).balance).toBe(0);});
it('a cancelled class is refused without changing the waitlist',async()=>{await db.exec('reset role;update class_sessions set is_cancelled=true;set role authenticated');await expect(promote()).rejects.toThrow(/cancelled/);expect((await state()).status).toBe('waiting');});
it('a non-staff account cannot promote or remove someone',async()=>{await db.exec(`reset role;update test_auth set id='${person}';set role authenticated`);await expect(promote()).rejects.toThrow(/Staff access/);await expect(q('select staff_remove_class_waitlist($1)',[wait])).rejects.toThrow(/Staff access/);});
it('removing a waiter returns the hold only once',async()=>{await q('select staff_remove_class_waitlist($1)',[wait]);await q('select staff_remove_class_waitlist($1)',[wait]);expect(await state()).toEqual({status:'expired',refunded:true,balance:1,bookings:0});});
it('complimentary promotion refunds the old hold and saves the booking',async()=>{await promote('comp',null);expect(await state()).toEqual({status:'claimed',refunded:true,balance:1,bookings:1});});
it('a declined or missing card payment never creates a booking',async()=>{await expect(promote('dropin',null,null,'pi_missing')).rejects.toThrow(/successful card payment/);expect((await state()).refunded).toBe(false);});
it('successful card payment is linked to the saved booking',async()=>{await db.exec(`reset role;insert into manual_charges(user_id,stripe_payment_intent_id,status,amount) values('${person}','pi_practice','succeeded',2606);set role authenticated`);const result=(await promote('dropin',null,null,'pi_practice')).rows[0].r;await db.exec('reset role');expect((await q('select metadata from manual_charges')).rows[0].metadata.class_booking_id).toBe(result.booking_id);});

it('a successful payment already assigned to another waitlist entry is refused',async()=>{
 await db.exec(`reset role;insert into manual_charges(user_id,stripe_payment_intent_id,status,amount,metadata) values('${person}','pi_used','succeeded',2606,'{"class_waitlist_id":"different"}');set role authenticated`);
 await expect(promote('dropin',null,null,'pi_used')).rejects.toThrow(/already used/);
 expect(await state()).toEqual({status:'waiting',refunded:false,balance:0,bookings:0});
});
it('a failure during booking insertion restores the original hold and balance',async()=>{
 await db.exec(`reset role;create function practice_refuse_booking() returns trigger language plpgsql as $$begin raise exception 'Practice booking save failed';end$$;create trigger practice_refusal before insert on class_bookings for each row execute function practice_refuse_booking();set role authenticated`);
 try {
  await expect(promote()).rejects.toThrow('Practice booking save failed');
  expect(await state()).toEqual({status:'waiting',refunded:false,balance:0,bookings:0});
 } finally {await db.exec('reset role;drop trigger practice_refusal on class_bookings;drop function practice_refuse_booking();set role authenticated');}
});
