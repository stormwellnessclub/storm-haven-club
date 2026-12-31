// @vitest-environment node
import { beforeAll, beforeEach, afterAll, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
let db: PGlite;
const staff = '00000000-0000-0000-0000-000000000001';
const client = '00000000-0000-0000-0000-000000000002';
const legacy = '00000000-0000-0000-0000-0000000000a1';
const big = '00000000-0000-0000-0000-0000000000a2';
const oneOnOne = '00000000-0000-0000-0000-0000000000a3';
const book = (pass: string | null, format = 'semi_private') => db.query<any>(
 `select (book_pt_appointment('${client}','${format}','2027-01-01T16:30:00Z',60,null,null,${pass ? `'${pass}'` : 'null'})).pass_id`);
beforeAll(async () => {
 db = new PGlite();
 await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$select '${staff}'::uuid$$;
 create type app_role as enum ('admin','super_admin','manager','front_desk');
 create type pt_format as enum ('one_on_one','reformer_one_on_one','semi_private');
 create table pt_passes(id uuid primary key, user_id uuid, format pt_format, status text default 'active', expires_at date, sessions_remaining int, created_at timestamptz default now());
 create table pt_appointments(id uuid primary key default gen_random_uuid(), user_id uuid, pass_id uuid, usage_id uuid, instructor_id uuid, location_id uuid, format pt_format,
  starts_at timestamptz, ends_at timestamptz, duration_minutes int, notes text, booked_by_admin_id uuid, payment_status text, amount_due_cents int,
  package_deducted bool, reservation_state text, reserved_at timestamptz, status text default 'scheduled',
  availability_override_reason text, availability_override_by uuid, availability_override_at timestamptz, availability_override_detail jsonb);
 create function has_any_role(uuid, app_role[]) returns bool language sql as $$select true$$;
 create function pt_is_client(uuid) returns bool language sql as $$select true$$;
 create function pt_effective_client_booking_mode(uuid) returns text language sql as $$select 'request'$$;
 create function pt_check_slot(timestamptz,timestamptz,uuid,uuid,uuid,pt_format,uuid,uuid) returns jsonb language sql as $$select '{"has_conflict":false}'::jsonb$$;
 create function pt_slot_hard_conflict(jsonb) returns bool language sql as $$select false$$;
 create function pt_pass_reserved_count(p uuid) returns int language sql as $$select count(*)::int from pt_appointments where pass_id=p and reservation_state='reserved' and status='scheduled'$$;
 create function pt_apply_session_delta(uuid,int,text,text,uuid,text,uuid,uuid,timestamptz) returns void language sql as $$select$$;`);
 await db.exec(readFileSync('docs/pt-booking-next-package.sql','utf8'));
}, 30000);
beforeEach(async () => {
 await db.exec(`truncate pt_appointments, pt_passes;
 insert into pt_passes values ('${legacy}','${client}','semi_private','active', current_date + 30, 1),
  ('${big}','${client}','semi_private','active', current_date + 200, 80),
  ('${oneOnOne}','${client}','one_on_one','active', current_date + 200, 5);
 insert into pt_appointments(user_id, pass_id, format, starts_at, ends_at, reservation_state, status)
  values ('${client}','${legacy}','semi_private','2027-01-05T16:30:00Z','2027-01-05T17:30:00Z','reserved','scheduled');`);
});
afterAll(async () => { await db?.close(); });
it('uses the next package of the same type when the chosen one is fully held', async () => {
 expect((await book(legacy)).rows[0].pass_id).toBe(big);
});
it('keeps the chosen package while it has a free session', async () => {
 expect((await book(big)).rows[0].pass_id).toBe(big);
});
it('never falls back to a different training type', async () => {
 await db.exec(`delete from pt_passes where id='${big}'`);
 await expect(book(legacy)).rejects.toThrow('NO_SESSIONS');
});
it('still refuses expired or used-up packages', async () => {
 await db.exec(`update pt_passes set expires_at = current_date - 1 where id='${legacy}'`);
 await expect(book(legacy)).rejects.toThrow('NO_SESSIONS');
 await db.exec(`update pt_passes set expires_at = current_date - 1`);
 await expect(book(null)).rejects.toThrow('NO_SESSIONS');
});
