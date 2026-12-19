// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';

// Rule: a guest spa booking attaches to the account whose own confirmed email it was booked under,
// and to nobody else; clients still cannot change anything else on an appointment.
let db: PGlite;
const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const unconfirmed = '33333333-3333-4333-8333-333333333333';
const staff = '99999999-9999-4999-8999-999999999999';
const guestAppt = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const takenAppt = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const pendingAppt = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const checkout = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const as = (uid: string) => db.exec(`select set_config('test.uid','${uid}',false)`);
const claim = async () => (await db.query<{ n: number }>('select claim_my_spa_guest_appointments() n')).rows[0].n;
const ownerOf = async (id: string) => (await db.query<{ user_id: string | null }>('select user_id from spa_appointments where id=$1', [id])).rows[0].user_id;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
    create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
    create function public.is_privileged_row_writer() returns boolean language sql stable as $$ select auth.uid() is null or auth.uid()='${staff}'::uuid $$;
    create function public.changed_columns(p_old jsonb, p_new jsonb) returns text[] language sql immutable as $$
      select coalesce(array_agg(k), array[]::text[]) from (select key as k from jsonb_each(p_new) where p_new -> key is distinct from p_old -> key) s $$;
    create table spa_appointments(id uuid primary key, user_id uuid, guest_email text, status text default 'confirmed',
      appointment_time time default '12:45', service_price numeric default 170, cancelled_at timestamptz, cancellation_reason text, member_notes text, updated_at timestamptz);
    create table spa_guest_checkouts(id uuid primary key, appointment_id uuid, guest_email text);
    create table spa_body_wrap_intakes(id serial primary key, appointment_id uuid, user_id uuid);
    create table spa_intake_forms(id serial primary key, appointment_id uuid, user_id uuid);
  `);
  await db.exec(readFileSync('drizzle/migrations/0264_spa_guest_claim_allowed_by_guard.sql', 'utf8'));
  await db.exec(`create trigger trg_guard_spa_appointments_member_update before update on spa_appointments
      for each row execute function guard_spa_appointments_member_update();
    insert into auth.users values ('${owner}','Shahad@Example.com ',now()),('${other}','someone@example.com',now()),('${unconfirmed}','pending@example.com',null);
    insert into spa_appointments(id,user_id,guest_email) values
      ('${guestAppt}',null,'shahad@example.com'),('${takenAppt}','${other}','shahad@example.com'),('${pendingAppt}',null,'pending@example.com');
    insert into spa_guest_checkouts values ('${checkout}','${guestAppt}','shahad@example.com');
    insert into spa_body_wrap_intakes(appointment_id,user_id) values ('${guestAppt}','${checkout}');`);
}, 30000);
afterAll(async () => { await db?.close(); });

describe('guest spa booking claim', () => {
  it("does not attach a booking made under someone else's email", async () => {
    await as(other);
    expect(await claim()).toBe(0);
    expect(await ownerOf(guestAppt)).toBeNull();
  });
  it('does not attach while the account email is unconfirmed', async () => {
    await as(unconfirmed);
    expect(await claim()).toBe(0);
    expect(await ownerOf(pendingAppt)).toBeNull();
  });
  it('refuses a client pointing an unclaimed booking at herself when the email is not hers', async () => {
    await as(other);
    await expect(db.exec(`update spa_appointments set user_id='${other}' where id='${guestAppt}'`)).rejects.toThrow(/Not allowed to change user_id/);
  });
  it('attaches the booking and its intake form to the account with the same confirmed email', async () => {
    await as(owner);
    expect(await claim()).toBe(1);
    expect(await ownerOf(guestAppt)).toBe(owner);
    const intake = await db.query<{ user_id: string }>('select user_id from spa_body_wrap_intakes where appointment_id=$1', [guestAppt]);
    expect(intake.rows[0].user_id).toBe(owner);
  });
  it('never takes a booking that already belongs to an account', async () => {
    await as(owner);
    await claim();
    expect(await ownerOf(takenAppt)).toBe(other);
    await expect(db.exec(`update spa_appointments set user_id='${owner}' where id='${takenAppt}'`)).rejects.toThrow(/Not allowed to change user_id/);
  });
  it('still blocks every other client edit, and still allows cancelling', async () => {
    await as(owner);
    await expect(db.exec(`update spa_appointments set service_price=1 where id='${guestAppt}'`)).rejects.toThrow(/Not allowed to change service_price/);
    await expect(db.exec(`update spa_appointments set appointment_time='15:00' where id='${guestAppt}'`)).rejects.toThrow(/Not allowed to change appointment_time/);
    await expect(db.exec(`update spa_appointments set status='completed' where id='${guestAppt}'`)).rejects.toThrow(/only cancel/);
    await db.exec(`update spa_appointments set status='cancelled', cancelled_at=now() where id='${guestAppt}'`);
    expect((await db.query<{ status: string }>('select status from spa_appointments where id=$1', [guestAppt])).rows[0].status).toBe('cancelled');
  });
});
