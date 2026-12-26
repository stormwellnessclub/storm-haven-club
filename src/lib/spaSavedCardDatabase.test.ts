// @vitest-environment node
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
let db:PGlite;
const appt='00000000-0000-4000-8000-000000000001',user='00000000-0000-4000-8000-000000000002';
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create type app_role as enum('super_admin','admin','manager','front_desk','spa_staff');
 create function auth.uid() returns uuid language sql as $$select '${user}'::uuid$$;
 create function has_any_role(uuid,app_role[]) returns boolean language sql as $$select coalesce(current_setting('test.staff',true),'false')='true'$$;
 create table spa_appointments(id uuid,user_id uuid,guest_name text,guest_phone text,guest_email text);
 create table profiles(user_id uuid,first_name text,last_name text,phone text,email text);
 create table non_member_profiles(user_id uuid,card_brand text,card_last4 text);
 create table members(user_id uuid,card_brand text,card_last4 text,created_at timestamptz);
 create table admin_action_log(action_type text,action_data jsonb,performed_by uuid,can_undo boolean);
 create function spa_setup_status(uuid[]) returns table(appointment_id uuid,setup_nudges jsonb) language sql as $$select id,null::jsonb from spa_appointments where id=any($1)$$;
 insert into spa_appointments values('${appt}',null,'Unique Hill','+13136336631','old@example.com');
 insert into profiles values('${user}','Unique','Hill','313-633-6631','new@example.com');`);
 await db.exec(readFileSync('drizzle/migrations/0302_staff_spa_saved_card_status.sql','utf8'));
},30000);
afterAll(async()=>{await db.close()});
it('requires phone and name, never email or name alone',async()=>{
 const match=async(name:string,phone:string)=>(await db.query<{ok:boolean}>(`select spa_account_matches($1,$2,'Unique','Hill','3136336631') ok`,[name,phone])).rows[0].ok;
 expect(await match('Unique Hill','+1 (313) 633-6631')).toBe(true);
 expect(await match('Unique Hill','')).toBe(false);
 expect(await match('Someone Else','3136336631')).toBe(false);
 expect(await match('Unique Hill','3130000000')).toBe(false);
});
it('rejects non-staff and mismatches, links once and records staff action',async()=>{
 await expect(db.exec(`select staff_link_spa_appointment_account('${appt}','${user}')`)).rejects.toThrow('Staff access');
 await db.exec(`set test.staff='true'; update profiles set phone='3130000000';`);
 await expect(db.exec(`select staff_link_spa_appointment_account('${appt}','${user}')`)).rejects.toThrow('Name and phone');
 await db.exec(`update profiles set phone='3136336631';select staff_link_spa_appointment_account('${appt}','${user}');`);
 expect((await db.query(`select user_id,guest_email from spa_appointments`)).rows[0]).toEqual({user_id:user,guest_email:'new@example.com'});
 expect((await db.query(`select performed_by,action_type from admin_action_log`)).rows[0]).toEqual({performed_by:user,action_type:'link_spa_account'});
 await expect(db.exec(`select staff_link_spa_appointment_account('${appt}','${user}')`)).rejects.toThrow('already linked');
});
it('anonymous callers cannot read status or link accounts',async()=>{
 await db.exec('set role anon');
 await expect(db.exec(`select staff_spa_booking_setup(array['${appt}']::uuid[])`)).rejects.toThrow('permission denied');
 await expect(db.exec(`select staff_link_spa_appointment_account('${appt}','${user}')`)).rejects.toThrow('permission denied');
 await db.exec('reset role');
});
it('shows card details to front desk but not spa-only staff',async()=>{
 await db.exec(`insert into non_member_profiles values('${user}','mastercard','4345');
 create or replace function has_any_role(uuid,app_role[]) returns boolean language sql as $$select coalesce(current_setting('test.staff',true),'false')='true' and (coalesce(current_setting('test.spa_only',true),'false')<>'true' or 'spa_staff'::app_role=any($2))$$;
 set test.staff='true';set test.spa_only='false';`);
 const read=async()=>(await db.query<{r:any}>(`select staff_spa_booking_setup(array['${appt}']::uuid[]) r`)).rows[0].r[0];
 expect((await read()).card_last4).toBe('4345');
 await db.exec(`set test.spa_only='true';`);
 expect((await read()).card_last4).toBe(null);
 await expect(db.exec(`select staff_link_spa_appointment_account('${appt}','${user}')`)).rejects.toThrow('Staff access');
 await db.exec(`set test.spa_only='false';`);
});
