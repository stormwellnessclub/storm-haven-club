// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
let db: PGlite;
const shared = '00000000-0000-4000-8000-000000000001', customer = '00000000-0000-4000-8000-000000000099';
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema storage;
  create table storage.objects(id uuid, bucket_id text);alter table storage.objects enable row level security;
  create type app_role as enum('super_admin','admin','manager','front_desk','spa_staff');
  create table test_auth(user_id uuid);insert into test_auth values('${shared}');grant select on test_auth to authenticated;
  create function auth.uid() returns uuid language sql security definer as $$select user_id from public.test_auth$$;
  create table user_roles(user_id uuid,role app_role);insert into user_roles values('${shared}','front_desk');
  create function has_any_role(uuid,app_role[]) returns boolean language sql security definer as $$select exists(select 1 from public.user_roles where user_id=$1 and role=any($2))$$;
  create function operations_can_work() returns boolean language sql stable security definer set search_path=public as $$select public.has_any_role(auth.uid(),array['super_admin','admin','manager','front_desk']::public.app_role[])$$;
  grant usage on schema public, auth to authenticated, anon;`);
  await db.exec(readFileSync('drizzle/migrations/0294_phone_message_records.sql', 'utf8').replace(/ALTER PUBLICATION[^;]+;/g, ''));
}, 30000);
beforeEach(async () => { await db.exec(`reset role;truncate phone_message_updates,phone_messages;update test_auth set user_id='${shared}';`); });
afterAll(async () => { await db?.close(); });
const query = (s: string, a: any[] = []) => db.query<any>(s, a);
const record = (o: Partial<Record<string, string | null>> = {}) => {
  const v = { staff: 'Alice', caller: 'Jane Doe', callback: '313-555-0100', email: null, requested: 'Billing', reason: 'Caller requested a billing review and a return call', urgency: 'Today', routed: null, action: null, status: 'follow_up_pending', ...o };
  return query('select phone_message_record($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) id', [v.staff, v.caller, v.callback, v.email, v.requested, v.reason, v.urgency, v.routed, v.action, v.status]);
};

it('saves a phone message with its first history entry and the submitting account', async () => {
  const id = (await record()).rows[0].id;
  const m = (await query('select * from phone_messages where id=$1', [id])).rows[0];
  expect(m).toMatchObject({ staff_name: 'Alice', caller_name: 'Jane Doe', status: 'follow_up_pending', is_pending: true, submitted_by: shared });
  expect((await query('select staff_name,status from phone_message_updates where message_id=$1', [id])).rows).toEqual([{ staff_name: 'Alice', status: 'follow_up_pending' }]);
});
it('requires staff name, caller name and reason', async () => {
  await expect(record({ staff: '  ' })).rejects.toThrow(/your name/);
  await expect(record({ caller: '' })).rejects.toThrow(/caller/);
  await expect(record({ reason: null })).rejects.toThrow(/reason/);
  expect((await query('select * from phone_messages')).rows).toEqual([]);
});
it('requires a callback number unless resolved or transferred', async () => {
  await expect(record({ callback: null })).rejects.toThrow(/callback/);
  await expect(record({ callback: '', status: 'message_forwarded' })).rejects.toThrow(/callback/);
  await record({ callback: null, status: 'resolved' });
  await record({ callback: null, status: 'transferred' });
  expect((await query('select count(*)::int n from phone_messages')).rows[0].n).toBe(2);
});
it('keeps every update as history and never changes the original message', async () => {
  const id = (await record()).rows[0].id;
  const original = (await query('select call_at,staff_name,caller_name,callback_number,reason,urgency,created_at from phone_messages where id=$1', [id])).rows[0];
  await query(`select phone_message_update($1,'Bo','message_forwarded','Storm, 2:15 PM',null)`, [id]);
  await query(`select phone_message_update($1,'Cara','resolved',null,'Returned the call and reviewed billing')`, [id]);
  await expect(query(`select phone_message_update($1,'Cara','resolved',null,null)`, [id])).rejects.toThrow(/note or change/);
  await expect(query(`select phone_message_update($1,'','resolved',null,'x')`, [id])).rejects.toThrow(/your name/);
  const now = (await query('select * from phone_messages where id=$1', [id])).rows[0];
  expect(now).toMatchObject({ ...original, status: 'resolved', is_pending: false, routed_to: 'Storm, 2:15 PM', action_taken: 'Returned the call and reviewed billing' });
  expect((await query('select staff_name,status from phone_message_updates where message_id=$1 order by recorded_at,id', [id])).rows.map((r) => r.staff_name).sort()).toEqual(['Alice', 'Bo', 'Cara']);
});
it('staff cannot edit or delete messages directly', async () => {
  const id = (await record()).rows[0].id;
  await db.exec('set role authenticated');
  expect((await query('select id from phone_messages')).rows).toEqual([{ id }]);
  await expect(query(`update phone_messages set reason='changed'`)).rejects.toThrow(/permission denied/);
  await expect(query('delete from phone_messages')).rejects.toThrow(/permission denied/);
  await expect(query('delete from phone_message_updates')).rejects.toThrow(/permission denied/);
  await expect(query(`insert into phone_messages(staff_name,caller_name,reason,status) values('a','b','c','resolved')`)).rejects.toThrow(/permission denied/);
});
it('customers and signed-out visitors cannot read or add phone messages', async () => {
  await record();
  await db.exec(`update test_auth set user_id='${customer}';set role authenticated`);
  expect((await query('select * from phone_messages')).rows).toEqual([]);
  expect((await query('select * from phone_message_updates')).rows).toEqual([]);
  await expect(record()).rejects.toThrow(/Staff/);
  await db.exec('set role anon');
  await expect(query('select * from phone_messages')).rejects.toThrow(/permission denied/);
  await expect(record()).rejects.toThrow(/permission denied/);
});
