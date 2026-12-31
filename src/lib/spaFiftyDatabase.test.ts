// @vitest-environment node
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
let db:PGlite;let n=2;
const uid='00000000-0000-4000-8000-000000000001';
const sql=readFileSync('docs/spa-fifty-policy.sql','utf8');
const add=async(hours:number,paid=195,method='card')=>{
 const id=`00000000-0000-4000-8000-${String(n++).padStart(12,'0')}`;
 await db.query(`insert into spa_appointments(id,user_id,status,appointment_date,appointment_time,payment_intent_id,amount_paid,payment_method,service_name) values($1,$2,'confirmed',((now()+make_interval(hours=>$3)) at time zone 'America/Detroit')::date,((now()+make_interval(hours=>$3)) at time zone 'America/Detroit')::time,'pi_paid',$4,$5,'Massage')`,[id,uid,hours,paid,method]);return id;
};
const request=(id:string,choice:string)=>db.query<any>('select request_spa_appointment_change($1,$2,null) result',[id,choice]);
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create type app_role as enum('super_admin','admin','manager','spa_staff','front_desk');
 create function has_any_role(uuid,app_role[]) returns boolean language sql as $$select coalesce(current_setting('test.staff',true),'false')='true'$$;
 create table spa_appointments(id uuid primary key,user_id uuid,member_id uuid,status text,service_name text,appointment_date date,appointment_time time,payment_intent_id text,amount_paid numeric,payment_method text,covered_checkout jsonb,client_package_id uuid,cancelled_at timestamptz,cancellation_reason text,updated_at timestamptz,deposit_cents integer default 0,deposit_payment_intent_id text,payment_choice text default 'full',client_change_choice text,client_change_requested_at timestamptz,client_change_note text,client_change_resolved_at timestamptz);
 create table spa_cancellation_settlements(appointment_id uuid,status text);
 create table spa_policy_charges(appointment_id uuid,kind text,user_id uuid,member_id uuid,amount_cents integer,status text default 'owed',updated_at timestamptz,unique(appointment_id,kind));
 grant select,insert,update on spa_appointments to authenticated;
 set test.uid='${uid}';`);
 const exemption=sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.spa_cancellation_exempt'),sql.indexOf('CREATE OR REPLACE FUNCTION public.reserve_spa_guest_checkout'));
 const requests=sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.request_spa_appointment_change'),sql.indexOf('CREATE OR REPLACE FUNCTION public.guard_spa_client_change_fields'));
 const guards=sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.guard_spa_client_change_fields'),sql.indexOf('CREATE OR REPLACE FUNCTION public.resolve_spa_change_after_settlement'));
 const charge=sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.record_spa_policy_charge'),sql.indexOf('CREATE OR REPLACE FUNCTION public.finish_spa_cancellation_settlement'));
 await db.exec(exemption+requests+guards+charge+`create trigger client_fields before update on spa_appointments for each row execute function guard_spa_client_change_fields();create trigger policy_charge after update of status on spa_appointments for each row execute function record_spa_policy_charge();`);
},30000);
afterAll(async()=>db.close());
it('saves an under-24-hour fee cancellation for staff review and keeps only the unpaid part of $50 owed',async()=>{
 const id=await add(20,50);await request(id,'cancel_with_fee');
 expect((await db.query<any>('select status,client_change_choice,amount_paid from spa_appointments where id=$1',[id])).rows[0]).toEqual({status:'cancelled',client_change_choice:'cancel_with_fee',amount_paid:'50'});
 expect((await db.query<any>('select * from spa_policy_charges where appointment_id=$1',[id])).rows).toHaveLength(0);
 expect((await request(id,'cancel_with_fee')).rows[0].result.already_requested).toBe(true);
 const unpaid=await add(20,0);await request(unpaid,'cancel_with_fee');expect((await db.query<any>('select amount_cents from spa_policy_charges where appointment_id=$1',[unpaid])).rows[0].amount_cents).toBe(5000);
});
it('at 8 hours allows fee cancellation, inside 8 hours only reschedule, inside 2 hours neither',async()=>{
 const eight=await add(9);await request(eight,'cancel_with_fee');
 const six=await add(6);await expect(request(six,'cancel_with_fee')).rejects.toThrow('reschedule only');await request(six,'reschedule');
 expect((await db.query<any>('select status,amount_paid,payment_intent_id from spa_appointments where id=$1',[six])).rows[0]).toEqual({status:'confirmed',amount_paid:'195',payment_intent_id:'pi_paid'});
 const one=await add(1);await expect(request(one,'reschedule')).rejects.toThrow('Within 2 hours');
});
it('early choices are free and late refund or credit cannot bypass the fee',async()=>{
 const id=await add(28);await request(id,'refund');
 const late=await add(20);await expect(request(late,'refund')).rejects.toThrow('Within 24 hours');await expect(request(late,'credit')).rejects.toThrow('Within 24 hours');
 const early=await add(28);await expect(request(early,'cancel_with_fee')).rejects.toThrow('No cancellation fee');
});
it('covered bookings owe $50 only and do not refund a package purchase',async()=>{
 const id=await add(20,0,'spa_package');await request(id,'cancel_with_fee');expect((await db.query<any>('select amount_cents from spa_policy_charges where appointment_id=$1',[id])).rows[0].amount_cents).toBe(5000);
});
it('no-shows retain the fee only, keeping prepaid excess pending for staff refund',async()=>{
 const id=await add(1,195);await db.query("update spa_appointments set status='no_show' where id=$1",[id]);
 expect((await db.query<any>('select client_change_choice,client_change_resolved_at from spa_appointments where id=$1',[id])).rows[0]).toEqual({client_change_choice:'cancel_with_fee',client_change_resolved_at:null});
 expect((await db.query<any>('select * from spa_policy_charges where appointment_id=$1',[id])).rows).toHaveLength(0);
 const unpaid=await add(1,0);await db.query("update spa_appointments set status='no_show' where id=$1",[unpaid]);expect((await db.query<any>('select amount_cents from spa_policy_charges where appointment_id=$1',[unpaid])).rows[0].amount_cents).toBe(5000);
});
it('a client cannot directly cancel, move, invent a deposit, or mark a request handled',async()=>{
 const id=await add(20);await db.exec('set role authenticated');
 await expect(db.query("update spa_appointments set status='cancelled' where id=$1",[id])).rejects.toThrow('spa change request');
 await expect(db.query("update spa_appointments set appointment_date=appointment_date+1 where id=$1",[id])).rejects.toThrow('spa change request');
 await expect(db.query('update spa_appointments set deposit_cents=5000 where id=$1',[id])).rejects.toThrow('verified payment');
 await expect(db.query('update spa_appointments set client_change_resolved_at=now() where id=$1',[id])).rejects.toThrow('spa change request');
 await db.exec('reset role');
});
it('ownership, staff approval and exemptions remain enforced',async()=>{
 const id=await add(20);await db.exec("set test.uid=''");await expect(request(id,'reschedule')).rejects.toThrow('sign in');
 await db.exec(`set test.uid='${uid}'`);await request(id,'cancel_with_fee');await expect(db.query('select staff_complete_spa_change_request($1)',[id])).rejects.toThrow('Staff access');
 const red=await add(20);await db.query("update spa_appointments set service_name='Red Light Therapy' where id=$1",[red]);await expect(request(red,'cancel_with_fee')).rejects.toThrow('24 hours');
});
