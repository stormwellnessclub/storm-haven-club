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
 await db.exec(`create schema cron;create schema net;
 create function cron.schedule(text,text,text) returns bigint language sql as $$select 1::bigint$$;
 create function cron.unschedule(text) returns boolean language sql as $$select true$$;
 create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds int) returns bigint language sql as $$select 1::bigint$$;
 create function public.internal_task_token() returns text language sql as $$select 'practice-only'$$;`);
 await db.exec(readFileSync('docs/class-waitlist-card-safety.sql','utf8'));
 await db.exec(readFileSync('docs/class-waitlist-card-timer.sql','utf8'));
 await db.exec(readFileSync('docs/class-waitlist-card-retries.sql','utf8'));
},30000);
beforeEach(async()=>{await db.exec(`reset role;truncate class_waitlist_card_attempts,class_bookings,class_waitlist,class_sessions,class_passes,member_credits,members,manual_charges;
 update test_auth set id='${staff}';insert into members values('${member}','${person}','active');
 insert into class_sessions(id,max_capacity) values('${session}',2);
 insert into class_passes values('${pass}','${person}','exhausted',0,now()+interval '10 days',now());
 insert into member_credits values('${credit}','${person}','${member}','class',0,now()+interval '10 days',now());
 insert into class_waitlist(id,session_id,user_id,payment_method,pass_id,member_credit_id) values('${wait}','${session}','${person}','pass','${pass}',null);
 set role authenticated;`);});
afterAll(async()=>{await db?.close();});
const promote=(method='pass',pid:string|null=pass,cid:string|null=null,pi:string|null=null)=>q('select staff_promote_class_waitlist($1,$2,$3,$4,$5) r',[wait,method,pid,cid,pi]);
const state=async()=>{await db.exec('reset role');const rows=await q(`select (select status from class_waitlist) status,(select hold_refunded from class_waitlist) refunded,(select classes_remaining from class_passes) balance,(select count(*)::int from class_bookings) bookings`);await db.exec('set role authenticated');return rows.rows[0];};

const reserve=(rate='member')=>q('select reserve_class_waitlist_card($1,$2) r',[wait,rate]);
it('non-member card promotion is priced at the approved $35 before payment',async()=>{
 await db.exec("reset role;update members set status='cancelled';set role authenticated");const r=(await reserve('nonmember')).rows[0].r;expect(r.amount_cents).toBe(3500);expect(r.state).toBe('reserved');
});
it('active member card promotion keeps the $25 member rate',async()=>{expect((await reserve()).rows[0].r.amount_cents).toBe(2500);});
it('an ineligible member-rate selection is refused before a payment attempt exists',async()=>{
 await db.exec("reset role;update members set status='cancelled';set role authenticated");await expect(reserve()).rejects.toThrow('Member rate requires');await db.exec('reset role');expect((await q('select count(*)::int n from class_waitlist_card_attempts')).rows[0].n).toBe(0);
});
it('full classes are refused before a card attempt or booking exists',async()=>{
 await db.exec('reset role;update class_sessions set current_enrollment=2;set role authenticated');await expect(reserve()).rejects.toThrow('Class is full');expect((await state()).bookings).toBe(0);
});
it('cancelled classes are refused before a card attempt exists',async()=>{
 await db.exec('reset role;update class_sessions set is_cancelled=true;set role authenticated');await expect(reserve()).rejects.toThrow('cancelled');
});
it('a repeat reservation returns the same durable attempt',async()=>{const a=(await reserve()).rows[0].r;expect((await reserve()).rows[0].r.id).toBe(a.id);});
it('the last reserved seat is protected against every booking insert',async()=>{
 await db.exec('reset role;update class_sessions set max_capacity=1;set role authenticated');await reserve();await db.exec('reset role');await expect(q(`insert into class_bookings(session_id,status) values('${session}','confirmed')`)).rejects.toThrow('reserved the remaining seat');
});
it('another waitlist attempt cannot reserve the same last seat',async()=>{
 await db.exec('reset role;update class_sessions set max_capacity=1;set role authenticated');await reserve();await db.exec(`reset role;insert into class_waitlist(id,session_id,user_id) values('00000000-0000-4000-8000-000000000009','${session}','${person}');set role authenticated`);await expect(q('select reserve_class_waitlist_card($1,$2)',['00000000-0000-4000-8000-000000000009','member'])).rejects.toThrow('Class is full');
});
it('fundraiser pricing is preserved independently of member pricing',async()=>{
 await db.exec('reset role;update class_sessions set is_fundraiser=true,override_price_cents=5000;set role authenticated');expect((await reserve()).rows[0].r.amount_cents).toBe(5000);
});
it('only the payment service can claim or finalize card attempts',async()=>{
 const a=(await reserve()).rows[0].r;await expect(q('select claim_class_waitlist_card($1,false)',[a.id])).rejects.toThrow('permission denied');await expect(q('select finish_class_waitlist_card($1,$2,$3)',[a.id,'pi_test',a.id])).rejects.toThrow('permission denied');
});
it('a processing attempt admits only one worker and fences its lease',async()=>{
 const a=(await reserve()).rows[0].r;await db.exec('reset role');const c=(await q('select claim_class_waitlist_card($1,false) r',[a.id])).rows[0].r;expect(c.acquired).toBe(true);expect(c.lease_token).toBeTruthy();expect((await q('select claim_class_waitlist_card($1,false) r',[a.id])).rows[0].r.acquired).toBe(false);
});
it('verified card finalization atomically books the seat, returns the hold and claims the waitlist',async()=>{
 const a=(await reserve()).rows[0].r;await db.exec('reset role');const c=(await q('select claim_class_waitlist_card($1,false) r',[a.id])).rows[0].r;
 await q("update class_waitlist_card_attempts set payment_intent_id='pi_safe' where id=$1",[a.id]);await q("insert into manual_charges(user_id,stripe_payment_intent_id,status,amount,metadata) values($1,'pi_safe','succeeded',2606,$2)",[person,JSON.stringify({class_card_attempt_id:a.id})]);
 const r=(await q('select finish_class_waitlist_card($1,$2,$3) r',[a.id,'pi_safe',c.lease_token])).rows[0].r;expect(r.success).toBe(true);expect(r.booking_id).toBeTruthy();expect((await q('select state from class_waitlist_card_attempts')).rows[0].state).toBe('completed');expect((await state()).status).toBe('claimed');
});
it('expired workers cannot finalize a payment after recovery has started',async()=>{
 const a=(await reserve()).rows[0].r;await db.exec('reset role');const c=(await q('select claim_class_waitlist_card($1,false) r',[a.id])).rows[0].r;await q("update class_waitlist_card_attempts set state='recovery',payment_intent_id='pi_safe' where id=$1",[a.id]);await expect(q('select finish_class_waitlist_card($1,$2,$3)',[a.id,'pi_safe',c.lease_token])).rejects.toThrow('being recovered');
});
it('legacy card promotion is refused rather than accepting payment before booking checks',async()=>{await expect(promote('dropin',null,null,'pi_old')).rejects.toThrow('updated staff page');});

it.each(['missing card','declined card','refunded payment'])('%s allows a fresh staff attempt while preserving payment history',async reason=>{
 const old=(await reserve()).rows[0].r;
 await db.exec('reset role');
 await q('update class_waitlist_card_attempts set state=$2,payment_intent_id=$3,refund_id=$4,error=$5 where id=$1',
  [old.id,reason==='refunded payment'?'refunded':'failed',reason==='missing card'?null:'pi_old',reason==='refunded payment'?'re_old':null,reason]);
 await db.exec('set role authenticated');
 const next=(await reserve()).rows[0].r;
 expect(next.id).not.toBe(old.id);expect(next.state).toBe('reserved');expect(next.payment_intent_id).toBeNull();
 expect((await reserve()).rows[0].r.id).toBe(next.id);
 await db.exec('reset role');
 const history=(await q('select * from class_waitlist_card_attempts where id=$1',[old.id])).rows[0];
 expect(history.error).toBe(reason);expect(history.payment_intent_id).toBe(reason==='missing card'?null:'pi_old');
 expect((await q('select claim_class_waitlist_card($1,true) r',[old.id])).rows[0].r.acquired).toBe(false);
 const c=(await q('select claim_class_waitlist_card($1,false) r',[next.id])).rows[0].r;
 expect(c.acquired).toBe(true);
 await q("update class_waitlist_card_attempts set payment_intent_id='pi_new' where id=$1",[next.id]);
 await q("insert into manual_charges(user_id,stripe_payment_intent_id,status,amount,metadata) values($1,'pi_new','succeeded',2606,$2)",[person,JSON.stringify({class_card_attempt_id:next.id})]);
 expect((await q('select finish_class_waitlist_card($1,$2,$3) r',[next.id,'pi_new',c.lease_token])).rows[0].r.success).toBe(true);
 expect((await q('select count(*)::int n from class_bookings')).rows[0].n).toBe(1);
 await db.exec('set role authenticated');expect((await reserve()).rows[0].r.id).toBe(next.id);
});
it.each(['processing','recovery','completed'])('%s attempts are reused, never replaced by another payment',async status=>{
 const a=(await reserve()).rows[0].r;await db.exec('reset role');await q('update class_waitlist_card_attempts set state=$2 where id=$1',[a.id,status]);await db.exec('set role authenticated');
 expect((await reserve()).rows[0].r.id).toBe(a.id);
});
it.each(['full','cancelled','membership changed'])('a fresh retry revalidates %s before reserving or charging',async condition=>{
 const a=(await reserve()).rows[0].r;await db.exec('reset role');await q("update class_waitlist_card_attempts set state='failed' where id=$1",[a.id]);
 await db.exec(condition==='full'?'update class_sessions set current_enrollment=2':condition==='cancelled'?'update class_sessions set is_cancelled=true':"update members set status='cancelled'");
 await db.exec('set role authenticated');await expect(reserve()).rejects.toThrow(condition==='full'?'Class is full':condition==='cancelled'?'cancelled':'Member rate requires');
 await db.exec('reset role');expect((await q('select count(*)::int n from class_waitlist_card_attempts')).rows[0].n).toBe(1);
});
