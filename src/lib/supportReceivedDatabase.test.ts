// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
let db: PGlite;
const staff='00000000-0000-4000-8000-000000000001';
beforeAll(async () => {
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create type conversation_status as enum('open','in_progress','resolved','closed');
 create table auth.users(id uuid,email text);insert into auth.users values('${staff}','test@example.com');
 create function auth.uid() returns uuid language sql as $$select '${staff}'::uuid$$;
 create table profiles(user_id uuid,first_name text,last_name text);
 create function assert_kiosk_staff() returns void language plpgsql as $$begin if current_setting('test.staff',true)='no' then raise exception 'Not authorized';end if;end$$;
 create table email_conversations(id uuid primary key default gen_random_uuid(),status conversation_status default 'open',category text default 'support',last_message_at timestamptz default now(),updated_at timestamptz default now(),acknowledged_at timestamptz,acknowledged_by uuid,acknowledged_by_name text);
 create table email_messages(id uuid primary key default gen_random_uuid(),conversation_id uuid references email_conversations,sender_type text,sender_email text,sender_name text,message_body text,is_read boolean default false,created_at timestamptz default now());`);
 const earlier=readFileSync('drizzle/migrations/0305_support_after_hours_acknowledgements.sql','utf8');
 await db.exec(earlier.slice(0,earlier.indexOf('CREATE FUNCTION public.finish_support_acknowledgement')));
 const trigger=readFileSync('supabase/migrations/20260807013412_5e263110-f445-438b-917f-663b0c598def.sql','utf8');
 await db.exec(trigger.slice(trigger.indexOf('CREATE OR REPLACE FUNCTION public.clear'),trigger.indexOf('-- Acknowledge')));
 await db.exec(readFileSync('drizzle/migrations/0306_support_received_and_reply_visibility.sql','utf8'));
},30000);
beforeEach(async()=>{await db.exec("reset role;set test.staff='yes';truncate support_acknowledgements,email_messages,email_conversations;");});
afterAll(async()=>{await db?.close();});
async function incoming(){const c=(await db.query<any>('insert into email_conversations default values returning id')).rows[0].id;const m=(await db.query<any>(`insert into email_messages(conversation_id,sender_type,message_body,created_at) values($1,'member','Test request','2026-12-28T02:00:00Z') returning id`,[c])).rows[0].id;return {c,m};}
async function state(c:string){return (await db.query<any>('select status,acknowledged_at,acknowledged_by from email_conversations where id=$1',[c])).rows[0];}
it('staff reply counts as Received but does not resolve',async()=>{const {c}=await incoming();await db.query("select kiosk_send_staff_reply($1,'Test reply')",[c]);expect(await state(c)).toMatchObject({status:'in_progress',acknowledged_by:staff});expect((await state(c)).acknowledged_at).not.toBeNull();});
it('new client message re-arms reminders after a staff reply',async()=>{const {c}=await incoming();await db.query("select kiosk_send_staff_reply($1,'Test reply')",[c]);await db.query("insert into email_messages(conversation_id,sender_type,message_body) values($1,'member','New question')",[c]);expect(await state(c)).toMatchObject({status:'in_progress',acknowledged_at:null,acknowledged_by:null});});
it('successful automatic reply stays open and unreceived and sends once per period',async()=>{const {c,m}=await incoming();const claim=(await db.query<any>("select reserve_support_acknowledgement($1,'2026-12-27:1140',false) a",[m])).rows[0].a;const finished=(await db.query<any>("select finish_support_acknowledgement($1,'mock-provider',null) resolved",[claim.id])).rows[0];expect(finished.resolved).toBe(false);expect(await state(c)).toMatchObject({status:'open',acknowledged_at:null});const duplicate=(await db.query<any>("select reserve_support_acknowledgement($1,'2026-12-27:1140',false) a",[m])).rows[0].a;expect(duplicate.skip).toBe('already_sent');expect((await db.query<any>("select count(*)::int n from email_messages where sender_type='staff'")).rows[0].n).toBe(1);const times=(await db.query<any>('select * from staff_support_reply_times(array[$1::uuid])',[c])).rows;expect(times).toHaveLength(1);expect(times[0].sent_at).not.toBeNull();});
it('automatic reply does not undo a human Received mark or in-progress status',async()=>{const {c,m}=await incoming();const claim=(await db.query<any>("select reserve_support_acknowledgement($1,'period',false) a",[m])).rows[0].a;await db.query("select kiosk_send_staff_reply($1,'Staff response')",[c]);await db.query("select finish_support_acknowledgement($1,'mock-provider',null)",[claim.id]);expect(await state(c)).toMatchObject({status:'in_progress',acknowledged_by:staff});});
it('only the explicitly requested resolution is allowed after delivery acceptance',async()=>{const {c,m}=await incoming();const a=(await db.query<any>("select reserve_support_acknowledgement($1,'period',true) a",[m])).rows[0].a;await db.query("select finish_support_acknowledgement($1,'mock-provider',null)",[a.id]);expect((await state(c)).status).toBe('resolved');});
it('newer member question prevents even a requested resolution',async()=>{const {c,m}=await incoming();const a=(await db.query<any>("select reserve_support_acknowledgement($1,'period',true) a",[m])).rows[0].a;await db.query("insert into email_messages(conversation_id,sender_type,message_body) values($1,'member','New question')",[c]);await db.query("select finish_support_acknowledgement($1,'mock-provider',null)",[a.id]);expect((await state(c)).status).toBe('open');});
it('nonstaff cannot look up reply times or send staff replies',async()=>{const {c}=await incoming();await db.exec("set test.staff='no'");await expect(db.query('select * from staff_support_reply_times(array[$1::uuid])',[c])).rejects.toThrow('Not authorized');await expect(db.query("select kiosk_send_staff_reply($1,'No')",[c])).rejects.toThrow('Not authorized');});
