// @vitest-environment node
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
let db:PGlite;
const uid='00000000-0000-4000-8000-000000000001';
let n=2;
const add=async(overrides:string='')=>{const id=`00000000-0000-4000-8000-${String(n++).padStart(12,'0')}`;await db.exec(`insert into spa_appointments(id,user_id,status,appointment_date,appointment_time,payment_intent_id,amount_paid,payment_method) values('${id}','${uid}','confirmed',(now() at time zone 'America/Detroit')::date+3,'10:00','pi_paid',195,'card');${overrides.split('$id').join(id)}`);return id;};
const request=(id:string,choice:string,note:string|null=null)=>db.query<{r:any}>(`select request_spa_appointment_change($1,$2,$3) r`,[id,choice,note]);
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create type app_role as enum('super_admin','admin','manager','spa_staff','front_desk');
 create function has_any_role(uuid,app_role[]) returns boolean language sql as $$select coalesce(current_setting('test.staff',true),'false')='true'$$;
 create table spa_appointments(id uuid primary key,user_id uuid,status text,appointment_date date,appointment_time time,payment_intent_id text,amount_paid numeric,payment_method text,covered_checkout jsonb,client_package_id uuid,cancelled_at timestamptz,cancellation_reason text,updated_at timestamptz);
 create table spa_cancellation_settlements(appointment_id uuid,status text);
 grant select,update on spa_appointments to authenticated;
 set test.uid='${uid}';`);
 await db.exec(readFileSync('docs/spa-client-change-requests.sql','utf8'));
},30000);
afterAll(async()=>db.close());
it('saves refund requests and cancels once without a payment decision',async()=>{
 const id=await add();await request(id,'refund','please refund');
 const r=(await db.query<any>(`select status,client_change_choice,client_change_note,client_change_resolved_at,amount_paid from spa_appointments where id='${id}'`)).rows[0];
 expect(r).toEqual({status:'cancelled',client_change_choice:'refund',client_change_note:'please refund',client_change_resolved_at:null,amount_paid:'195'});
 expect((await db.query<any>(`select * from spa_cancellation_settlements`)).rows).toHaveLength(0);
 expect((await request(id,'refund')).rows[0].r.already_requested).toBe(true);
 await expect(request(id,'credit')).rejects.toThrow('already awaiting');
});
it('rescheduling keeps the same appointment, payment and status until a real move',async()=>{
 const id=await add();await request(id,'reschedule','Friday afternoon');
 expect((await db.query<any>(`select status,cancelled_at,payment_intent_id,client_change_resolved_at from spa_appointments where id='${id}'`)).rows[0]).toEqual({status:'confirmed',cancelled_at:null,payment_intent_id:'pi_paid',client_change_resolved_at:null});
 await db.exec(`update spa_appointments set appointment_date=appointment_date+1 where id='${id}'`);
 expect((await db.query<any>(`select client_change_resolved_at is not null done from spa_appointments where id='${id}'`)).rows[0].done).toBe(true);
});
it('rejects another client, signed-out callers, invalid choices and settled records',async()=>{
 const id=await add();await db.exec(`set test.uid=''`);await expect(request(id,'credit')).rejects.toThrow('sign in');
 await db.exec(`set test.uid='00000000-0000-4000-8000-000000000999'`);await expect(request(id,'credit')).rejects.toThrow('not found');
 await db.exec(`set test.uid='${uid}'`);await expect(request(id,'anything')).rejects.toThrow('Choose');
 await db.exec(`insert into spa_cancellation_settlements values('${id}','done')`);await expect(request(id,'refund')).rejects.toThrow('payment decision');
});
it('rejects exactly 24 hours and shorter notice using Detroit time',async()=>{
 const id=await add();await db.exec(`update spa_appointments set appointment_date=((now()+interval '24 hours') at time zone 'America/Detroit')::date,appointment_time=((now()+interval '24 hours') at time zone 'America/Detroit')::time where id='${id}'`);
 await expect(request(id,'credit')).rejects.toThrow('more than 24 hours');
});
it('rejects refunds without card payment and keeps coverage requests pending',async()=>{
 const id=await add("update spa_appointments set payment_intent_id=null,payment_method='gift_card',amount_paid=0,covered_checkout='{\"gift_card_amount\":195}' where id='$id';");
 await expect(request(id,'refund')).rejects.toThrow('no recorded card');await request(id,'credit');
 await db.exec(`set test.staff='true'`);await expect(db.exec(`select staff_complete_spa_change_request('${id}')`)).rejects.toThrow('payment or coverage');
});
it('processing does not resolve a request; only completed settlement does',async()=>{
 const id=await add();await request(id,'credit');await db.exec(`insert into spa_cancellation_settlements values('${id}','processing')`);
 expect((await db.query<any>(`select client_change_resolved_at from spa_appointments where id='${id}'`)).rows[0].client_change_resolved_at).toBe(null);
 await db.exec(`update spa_cancellation_settlements set status='done' where appointment_id='${id}'`);
 expect((await db.query<any>(`select client_change_resolved_at is not null done from spa_appointments where id='${id}'`)).rows[0].done).toBe(true);
});
it('direct client writes cannot mark requests handled and anonymous callers cannot call request',async()=>{
 const id=await add();await db.exec('set role authenticated');await expect(db.exec(`update spa_appointments set client_change_resolved_at=now() where id='${id}'`)).rejects.toThrow('Use the spa change');await db.exec('reset role');
 await db.exec('set role anon');await expect(request(id,'credit')).rejects.toThrow('permission denied');await db.exec('reset role');
});

it('legacy coverage value is not cash even when a setup reference exists',async()=>{
 const id=await add("update spa_appointments set payment_method='credit',amount_paid=195,covered_checkout='{\"service_amount\":195}' where id='$id';");
 await expect(request(id,'refund')).rejects.toThrow('no recorded card');
});
it('non-staff cannot mark a request handled',async()=>{
 const id=await add();await request(id,'credit');await db.exec("set test.staff='false'");
 await expect(db.exec(`select staff_complete_spa_change_request('${id}')`)).rejects.toThrow('Staff access');
});
