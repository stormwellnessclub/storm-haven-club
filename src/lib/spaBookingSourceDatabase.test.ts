// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';

let db: PGlite;
const user = '11111111-1111-4111-8111-111111111111';
const admin = '22222222-2222-4222-8222-222222222222';
const capture = '33333333-3333-4333-8333-333333333333';
const appt = '44444444-4444-4444-8444-444444444444';
async function source(values: object) { const r = await db.query<{v:any}>('select spa_source_normalize($1::jsonb) v', [JSON.stringify({analytics:true,advertising:true, ...values})]); return r.rows[0].v; }
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role;
    alter default privileges in schema public grant all on tables to anon,authenticated;
    alter default privileges in schema public grant execute on functions to anon,authenticated;
    create schema auth; create type public.app_role as enum ('admin','super_admin','front_desk','manager','spa_staff');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
    create function public.has_role(uuid,app_role) returns boolean language sql stable as $$ select $1='${admin}'::uuid and $2 in ('admin','super_admin') $$;
    grant usage on schema auth to anon,authenticated,service_role; grant execute on function auth.uid() to anon,authenticated,service_role;
    create table spa_appointments(id uuid primary key,user_id uuid);
    create table spa_guest_checkouts(id uuid primary key,appointment_id uuid);
    create table spa_service_requests(id uuid primary key,appointment_id uuid);
  `);
  for (const name of ['0261_admin_only_spa_booking_sources','0262_spa_booking_source_consent_and_request_snapshots','0263_explicit_spa_source_privileges']) await db.exec(readFileSync(`drizzle/migrations/${name}.sql`, 'utf8'));
}, 30000);
afterAll(async () => { await db?.close(); });
describe('server source classification', () => {
  it.each([
    [{googleClick:true}, 'Google ad'],
    [{source:'google',medium:'cpc'}, 'Google ad'],
    [{source:'instagram',medium:'paid_social'}, 'Facebook / Instagram ad'],
    [{metaClick:true}, 'Facebook / Instagram link'],
    [{referrer:'www.google.com'}, 'Google search'],
    [{source:'storm',medium:'email'}, 'Tracked email'],
    [{source:'storm',medium:'sms'}, 'Tracked text'],
    [{referrer:'example.com'}, 'Other referring site'],
    [{}, 'Direct / unknown'],
    [{analytics:false,googleClick:true}, 'Consent declined'],
    [{advertising:false,source:'google',medium:'cpc',googleClick:true}, 'Direct / unknown'],
  ])('classifies %j as %s without assuming a Meta link is paid', async (input, expected) => {
    expect((await source(input)).label).toBe(expected);
  });
  it('rejects invalid, oversized and private source fields server-side', async () => {
    const s = await source({campaign:'customer@example.com',referrer:'example.com/private?token=secret',landing:'/portal/bookings',source:'a'.repeat(80)});
    expect(s.campaign).toBeUndefined(); expect(s.referrer).toBeUndefined(); expect(s.landing).toBeUndefined(); expect(s.source).toBeUndefined();
  });
});
describe('protected booking source associations', () => {
  it('preserves first entry and latest explicitly tagged entry, and signed-in insertion saves once', async () => {
    await db.exec(`select set_config('test.uid','${user}',false)`);
    await db.query('select capture_spa_booking_source($1,$2::jsonb)', [capture, JSON.stringify({analytics:true,advertising:true,landing:'/',googleClick:true})]);
    await db.query('select capture_spa_booking_source($1,$2::jsonb)', [capture, JSON.stringify({analytics:true,advertising:true,landing:'/spa'})]);
    await db.query('select capture_spa_booking_source($1,$2::jsonb)', [capture, JSON.stringify({analytics:true,advertising:true,landing:'/spa',source:'storm',medium:'email'})]);
    await db.exec(`insert into spa_appointments(id,user_id,booking_source_capture_id) values('${appt}','${user}','${capture}'); select spa_copy_booking_source('${appt}','${capture}');`);
    const r = await db.query<any>('select * from spa_booking_sources where appointment_id=$1',[appt]);
    expect(r.rows).toHaveLength(1); expect(r.rows[0].first_source.label).toBe('Google ad'); expect(r.rows[0].latest_source.label).toBe('Tracked email');
  });
  it('clears pending ad evidence on refusal, and all pending data on analytics refusal', async () => {
    await db.query('select capture_spa_booking_source($1,$2::jsonb)',[capture,JSON.stringify({analytics:true,advertising:false,landing:'/spa',source:'storm',medium:'email'})]);
    let r = await db.query<any>('select * from spa_booking_source_captures where id=$1',[capture]);
    expect(r.rows[0].first_source.label).not.toBe('Google ad'); expect(r.rows[0].latest_source.label).toBe('Tracked email');
    await db.query('select capture_spa_booking_source($1,$2::jsonb)',[capture,JSON.stringify({analytics:false,advertising:false})]);
    r = await db.query<any>('select * from spa_booking_source_captures where id=$1',[capture]);
    expect(r.rows[0].first_source).toEqual({label:'Consent declined',evidence:'Visit-source collection not permitted'});
  });
  it('guest checkout completion copies source once without requiring an account', async () => {
    const c='55555555-5555-4555-8555-555555555555', a='66666666-6666-4666-8666-666666666666', ch='77777777-7777-4777-8777-777777777777';
    await db.exec(`select set_config('test.uid','',false)`);
    await db.query('select capture_spa_booking_source($1,$2::jsonb)',[c,JSON.stringify({analytics:true,advertising:true,source:'storm',medium:'sms'})]);
    await db.exec(`insert into spa_guest_checkouts(id,booking_source_capture_id) values('${ch}','${c}'); insert into spa_appointments(id) values('${a}'); update spa_guest_checkouts set appointment_id='${a}' where id='${ch}'; update spa_guest_checkouts set appointment_id='${a}' where id='${ch}';`);
    const r=await db.query<any>('select * from spa_booking_sources where appointment_id=$1',[a]); expect(r.rows).toHaveLength(1); expect(r.rows[0].latest_source.label).toBe('Tracked text');
  });
  it('explicit request links retain the request-time source even after later browsing and capture expiry', async () => {
    const c='88888888-8888-4888-8888-888888888888', a='99999999-9999-4999-8999-999999999999', req='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    await db.query('select capture_spa_booking_source($1,$2::jsonb)',[c,JSON.stringify({analytics:true,advertising:true,source:'storm',medium:'email'})]);
    await db.exec(`insert into spa_service_requests(id,booking_source_capture_id) values('${req}','${c}');`);
    await db.query('select capture_spa_booking_source($1,$2::jsonb)',[c,JSON.stringify({analytics:true,advertising:true,source:'instagram',medium:'paid_social'})]);
    await db.exec(`update spa_booking_source_captures set created_at=now()-interval '2 days' where id='${c}'; insert into spa_appointments(id) values('${a}'); update spa_service_requests set appointment_id='${a}' where id='${req}';`);
    const r=await db.query<any>('select * from spa_booking_sources where appointment_id=$1',[a]); expect(r.rows[0].latest_source.label).toBe('Tracked email');
  });
  it('rejects association with a different account', async () => {
    const a='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    await db.exec(`insert into spa_appointments(id,user_id,booking_source_capture_id) values('${a}','${admin}','${capture}')`);
    expect((await db.query('select * from spa_booking_sources where appointment_id=$1',[a])).rows).toHaveLength(0);
  });
  it('does not reuse an expired visit for a new appointment', async () => {
    const c='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', a='ffffffff-ffff-4fff-8fff-ffffffffffff';
    await db.exec(`select set_config('test.uid','',false)`);
    await db.query('select capture_spa_booking_source($1,$2::jsonb)',[c,JSON.stringify({analytics:true,advertising:true,source:'google',medium:'cpc'})]);
    await db.exec(`update spa_booking_source_captures set created_at=now()-interval '2 days' where id='${c}'; insert into spa_appointments(id,booking_source_capture_id) values('${a}','${c}');`);
    expect((await db.query('select * from spa_booking_sources where appointment_id=$1',[a])).rows).toHaveLength(0);
    expect((await db.query<any>('select capture_spa_booking_source($1,$2::jsonb) ok',[c,JSON.stringify({analytics:true})])).rows[0].ok).toBe(false);
  });
});
describe('admin-only access', () => {
  it('allows administrator reads but not customer, front desk, manager or spa staff reads', async () => {
    await db.exec(`set role authenticated; select set_config('test.uid','${admin}',false)`);
    expect((await db.query('select * from spa_booking_sources')).rows.length).toBeGreaterThan(0);
    for (const id of [user,'cccccccc-cccc-4ccc-8ccc-cccccccccccc','dddddddd-dddd-4ddd-8ddd-dddddddddddd']) {
      await db.exec(`select set_config('test.uid','${id}',false)`);
      expect((await db.query('select * from spa_booking_sources')).rows).toHaveLength(0);
    }
    await expect(db.query('select * from spa_booking_source_captures')).rejects.toThrow(/permission denied/);
    await expect(db.query(`select spa_copy_booking_source('${appt}','${capture}')`)).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  });
  it('anonymous users cannot read either sources or request snapshots', async () => {
    await db.exec('set role anon');
    await expect(db.query('select * from spa_booking_sources')).rejects.toThrow(/permission denied/);
    await expect(db.query('select * from spa_request_booking_sources')).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  });
});
