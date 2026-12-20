// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, expect, it } from 'vitest';
let db: PGlite;
const noor='a0723fd4-635a-40a2-899e-2c73b4e3afa5';
const other='00000000-0000-4000-8000-000000000002';
beforeAll(async () => {
  db=new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create type app_role as enum('super_admin','admin','manager','front_desk','spa_staff','class_instructor','cafe_staff','childcare_staff');
    create function auth.uid() returns uuid language sql as $$select '${other}'::uuid$$;
    create function auth.role() returns text language sql as $$select 'authenticated'::text$$;
    create function has_any_role(uuid,app_role[]) returns boolean language sql as $$select true$$;
    create function is_email_blocked(text) returns boolean language sql as $$select false$$;
    create table members(id uuid primary key,member_id text,email text,status text,subscription_status text,billing_type text,stripe_subscription_id text,annual_fee_subscription_id text,payment_past_due boolean,records_cancelled_at timestamptz,annual_fee_paid_at timestamptz,first_name text,last_name text,membership_type text,photo_url text,updated_at timestamptz);
    create table billing_arrears(member_id uuid,status text,amount_due_cents int,amount_paid_cents int);
    create table check_ins(id uuid default gen_random_uuid(),member_id uuid,checked_in_by uuid,checked_in_at timestamptz default now(),notes text);
    create table scanner_access_logs(id uuid default gen_random_uuid(),member_id uuid,member_id_text text,scanned_by uuid,access_granted boolean,access_denied_reason text,auto_checked_in boolean,check_in_id uuid,payment_status jsonb,device_type text,override_used boolean,override_reason text,scanned_at timestamptz);
    create table subscription_status_history(member_id uuid,old_status text,new_status text,change_reason text,stripe_event_id text,changed_by text);
    insert into members(id,member_id,email,status,subscription_status,billing_type,first_name,last_name) values ('${noor}','STM-000234','noor@example.com','suspended','active','monthly','Noor','Example'),('${other}','STM-OTHER','other@example.com','suspended','active','monthly','Other','Example');`);
  const eligibility=readFileSync('drizzle/migrations/0085_migration.sql','utf8');
  await db.exec(eligibility.slice(eligibility.indexOf('CREATE OR REPLACE FUNCTION public.evaluate_member_check_in_eligibility'),eligibility.indexOf('-- Deana Boussi:')));
  const scan=readFileSync('drizzle/migrations/0196_staff_guards_scan_cafe_guestpass.sql','utf8');
  await db.exec(scan.slice(0,scan.indexOf('CREATE OR REPLACE FUNCTION public.get_member_cafe_credit_balance')));
  await db.exec(readFileSync('drizzle/migrations/0271_respect_noor_account_pause_on_scan.sql','utf8'));
  const billing=readFileSync('drizzle/migrations/0096_billing_reconciliation.sql','utf8');
  await db.exec(billing.slice(billing.indexOf('CREATE OR REPLACE FUNCTION public.apply_billing_status_change'),billing.indexOf('-- Nightly at')));
},30000);
afterAll(async()=>{await db?.close()});
it('blocks facility check-in even when staff asks for an override, with no arrival saved',async()=>{
  const {rows}=await db.query<{result:any}>(`select process_member_scan('STM-000234','${other}',true,'manual_entry',true,'test') result`);
  expect(rows[0].result).toMatchObject({access_granted:false,denial_reason:'membership_suspended',check_in_id:null});
  expect((await db.query('select * from check_ins')).rows).toHaveLength(0);
});
it('does not let billing reactivate the paused membership',async()=>{
  const {rows}=await db.query<{result:string}>(`select apply_billing_status_change('${noor}','active','subscription_active') result`);
  expect(rows[0].result).toBe('skipped:suspended');
  expect((await db.query<{status:string}>(`select status from members where id='${noor}'`)).rows[0].status).toBe('suspended');
});
it('preserves other members override behavior',async()=>{
  const {rows}=await db.query<{result:any}>(`select process_member_scan('STM-OTHER','${other}',false,'manual_entry',true,'test') result`);
  expect(rows[0].result.access_granted).toBe(true);
});
