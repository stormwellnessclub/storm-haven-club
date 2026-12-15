// @ts-nocheck -- Isolated PostgreSQL tests run with Bun, never against the live club.
import { test, expect, beforeAll, afterAll } from 'bun:test';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { buildPayroll } from '../../../src/lib/payroll';
let db;
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const q = async (sql, args = []) => (await db.query(sql, args)).rows;
const as = (role) => db.exec(`SELECT set_config('t.role','${role}',false), set_config('t.jwt','${role === 'service' ? '' : '{"role":"authenticated"}'}',false)`);
const refresh = (n) => q('SELECT (refresh_instructor_pay_period($1)).total_amount::float AS total', [id(n)]).then((r) => r[0].total);
const sources = (a, b) => q('SELECT * FROM admin_payroll_sources($1,$2)', [a, b]);
const attendance = (n, came) => q('SELECT (pt_set_past_attendance($1,$2)).*', [id(n), came]).then((r) => r[0]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT '${id(900)}'::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('t.jwt',true),'')::jsonb $$;
    CREATE TYPE public.app_role AS ENUM ('super_admin','admin','manager','front_desk','spa_staff','member');
    CREATE FUNCTION public.has_any_role(uuid,public.app_role[]) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT current_setting('t.role',true) = ANY($2::text[]) $$;
    CREATE TYPE public.booking_status AS ENUM ('confirmed','cancelled','no_show','completed');
    CREATE TYPE public.pt_appointment_status AS ENUM ('scheduled','completed','cancelled','late_cancel','no_show');
    CREATE TABLE profiles(id uuid DEFAULT gen_random_uuid(),user_id uuid,first_name text,last_name text,email text);
    CREATE TABLE members(id uuid,first_name text,last_name text,status text,stripe_subscription_id text,created_at timestamptz DEFAULT now());
    CREATE TABLE non_member_profiles(user_id uuid,first_name text,last_name text);
    CREATE TABLE payroll_pay_settings(person_key text PRIMARY KEY,per_pt_session numeric,spa_commission_pct numeric,gusto_employee_id text);
    CREATE TABLE staff_pay_rates(person_key text UNIQUE,hourly_rate numeric);
    CREATE TABLE staff_shift_clocks(id uuid DEFAULT gen_random_uuid(),staff_user_id uuid,clock_in_at timestamptz,clock_out_at timestamptz,department text DEFAULT 'cafe',auto_closed boolean DEFAULT false,admin_adjusted boolean DEFAULT false);
    CREATE TABLE spa_therapists(id uuid,full_name text,hourly_rate numeric);
    CREATE TABLE spa_appointments(id uuid DEFAULT gen_random_uuid(),staff_id uuid,user_id uuid,member_id uuid,guest_name text,appointment_date date,appointment_time time DEFAULT '10:00',service_name text DEFAULT 'Massage',duration_minutes int,cleanup_minutes int,status text,tip_amount numeric,tip_payment_method text,payment_method text,service_price numeric,amount_paid numeric);
    CREATE TABLE instructors(id uuid,first_name text,last_name text);
    CREATE TABLE pt_appointments(id uuid,user_id uuid,instructor_id uuid,starts_at timestamptz,ends_at timestamptz,status pt_appointment_status,checked_in_at timestamptz,checked_in_by uuid,started_at timestamptz,started_by uuid,completed_at timestamptz,completed_by uuid,no_show_at timestamptz,no_show_consumed boolean DEFAULT false,package_deducted boolean DEFAULT false,payment_status text DEFAULT 'pass',cancelled_at timestamptz,cancelled_by uuid,cancel_reason text,cancel_credit_outcome text,cancel_policy_outcome text,cancel_outcome_reason text,updated_at timestamptz);
    CREATE TABLE class_types(id uuid,name text);
    CREATE TABLE class_sessions(id uuid,instructor_id uuid,class_type_id uuid,session_date date,start_time time DEFAULT '09:00',is_cancelled boolean DEFAULT false);
    CREATE TABLE class_bookings(session_id uuid,status booking_status,checked_in_at timestamptz,is_admin_hold boolean DEFAULT false);
    CREATE TABLE payment_attempts(status text,amount numeric,attempt_number int,member_id uuid,created_at timestamptz DEFAULT now());
    CREATE TABLE subscription_status_history(new_status text,created_at timestamptz);
    CREATE TABLE payment_method_updates(member_id uuid,event_type text,created_at timestamptz);
    CREATE FUNCTION get_payment_metrics(p_start_date timestamptz,p_end_date timestamptz) RETURNS json LANGUAGE sql AS $$ SELECT '{}'::json $$;
    CREATE FUNCTION get_subscription_health() RETURNS json LANGUAGE sql AS $$ SELECT '{}'::json $$;
  `);
  const periods = readFileSync('drizzle/migrations/0014_instructor_pay_periods.sql', 'utf8');
  await db.exec(periods.slice(0, periods.indexOf('GRANT SELECT')).replace(/ REFERENCES public\.\w+\(id\)( ON DELETE (CASCADE|SET NULL))?/g, ''));
  await db.exec(`
    INSERT INTO instructors VALUES('${id(1)}','Kim','Lee'),('${id(2)}','Dev','Ray');
    INSERT INTO class_types VALUES('${id(3)}','Reformer');
    -- one period already paid with the old totals, one recent and unpaid
    INSERT INTO instructor_pay_periods(id,instructor_id,start_date,end_date,status,rate_per_class,total_amount) VALUES
      ('${id(10)}','${id(1)}','2026-11-02','2026-11-15','due',30,0),
      ('${id(11)}','${id(2)}','2026-11-02','2026-11-15','paid',30,30),
      ('${id(12)}','${id(1)}',current_date-10,current_date+10,'open',30,0);
    INSERT INTO class_sessions(id,instructor_id,class_type_id,session_date,is_cancelled) VALUES
      ('${id(20)}','${id(1)}','${id(3)}','2026-11-03',false),('${id(21)}','${id(1)}','${id(3)}','2026-11-04',false),
      ('${id(22)}','${id(1)}','${id(3)}','2026-11-05',false),('${id(23)}','${id(1)}','${id(3)}','2026-11-06',false),
      ('${id(24)}','${id(1)}','${id(3)}','2026-11-07',true),('${id(25)}','${id(1)}','${id(3)}','2026-11-08',false),
      ('${id(26)}','${id(1)}','${id(3)}',current_date-5,false),('${id(27)}','${id(1)}','${id(3)}',current_date+5,false);
    INSERT INTO class_bookings(session_id,status,checked_in_at,is_admin_hold) VALUES
      ('${id(20)}','no_show',NULL,false),('${id(20)}','no_show',NULL,false),
      ('${id(21)}','confirmed',NULL,true),('${id(21)}','completed',now(),true),
      ('${id(22)}','cancelled',NULL,false),('${id(22)}','cancelled',now(),false),
      ('${id(24)}','completed',now(),false),
      ('${id(25)}','completed',now(),false),('${id(25)}','no_show',NULL,false),('${id(25)}','confirmed',NULL,true),
      ('${id(26)}','no_show',NULL,false),('${id(27)}','confirmed',NULL,false);
    INSERT INTO instructor_pay_items(period_id,instructor_id,session_id,item_date,description,amount) VALUES('${id(11)}','${id(2)}','${id(28)}','2026-11-03','Reformer',30);
    INSERT INTO profiles(user_id,first_name,last_name) VALUES('${id(40)}','Ana','Diaz'),('${id(41)}','Cleo','Park');
    INSERT INTO staff_pay_rates VALUES('${id(40)}',20);
    INSERT INTO pt_appointments(id,user_id,instructor_id,starts_at,ends_at,status,completed_by,package_deducted) VALUES
      ('${id(50)}','${id(41)}','${id(2)}','2026-11-03 14:00+00','2026-11-03 15:00+00','completed',NULL,true),
      ('${id(51)}','${id(41)}','${id(2)}','2026-11-04 14:00+00','2026-11-04 15:00+00','completed','${id(2)}',true),
      ('${id(52)}','${id(41)}','${id(2)}',now()+interval '3 days',now()+interval '73 hours','scheduled',NULL,false);
    INSERT INTO spa_therapists VALUES('${id(60)}','Teresa Example',26);
    INSERT INTO spa_appointments(staff_id,guest_name,appointment_date,duration_minutes,cleanup_minutes,status,tip_amount,tip_payment_method,payment_method,service_price,amount_paid) VALUES
      ('${id(60)}','Guest A','2026-09-21',90,20,'completed',49,'card','card',777,777),
      ('${id(60)}','Guest B','2026-09-25',90,20,'completed',60,'cash','card',777,777),
      ('${id(60)}','Guest C','2026-09-30',120,15,'completed',0,NULL,'credit',777,0),
      ('${id(60)}','Guest D','2026-10-04',120,NULL,'completed',NULL,NULL,'card',777,777),
      ('${id(60)}','Guest E','2026-10-01',60,15,'confirmed',NULL,NULL,NULL,777,0),
      ('${id(60)}','Guest F','2026-10-02',60,15,'cancelled',NULL,NULL,'card',777,777),
      ('${id(60)}','Guest G','2026-10-03',60,15,'cancelled',NULL,NULL,NULL,777,0),
      ('${id(60)}','Guest H','2026-10-05',60,15,'completed',NULL,NULL,'card',777,777);
  `);
  await db.exec(readFileSync('drizzle/migrations/0248_payroll_pay_rules.sql', 'utf8'));
  await db.exec(`INSERT INTO payroll_pay_settings(person_key,spa_service_rate,spa_turnover_rate,per_pt_session) VALUES('therapist:${id(60)}',35,26,NULL),('instructor:${id(2)}',NULL,NULL,40)`);
}, 60000);
afterAll(async () => { await db.close(); });

test('going live re-figures recent unpaid class pay and never pays a class before it happens', async () => {
  const items = await q('SELECT session_id,amount::float FROM instructor_pay_items WHERE period_id=$1 ORDER BY item_date', [id(12)]);
  expect(items).toEqual([{ session_id: id(26), amount: 30 }, { session_id: id(27), amount: 0 }]);
});
test('classes: all no-shows pay, admin holds, all-cancelled, empty and cancelled classes do not', async () => {
  await as('manager');
  expect(await refresh(10)).toBe(60);
  const items = await q('SELECT session_id,amount::float,attendance_count FROM instructor_pay_items WHERE period_id=$1 ORDER BY item_date', [id(10)]);
  expect(items.map((i) => [i.session_id, i.amount, i.attendance_count])).toEqual([[id(20), 30, 0], [id(21), 0, 0], [id(22), 0, 0], [id(23), 0, 0], [id(25), 30, 1]]);
});
test('a paid period is left exactly as it was', async () => {
  await as('admin');
  expect(await refresh(11)).toBe(30);
  const line = buildPayroll(await sources('2026-11-02', '2026-11-15'), []).find((l) => l.person_key === `instructor:${id(2)}`);
  expect([line.classPay, line.classAlreadyPaid]).toEqual([0, 30]);
});
test('44-hour week that starts before the period pays 36 hours, 4 of them overtime', async () => {
  await as('admin');
  for (const [d, h] of [['02', 8], ['03', 9], ['04', 9], ['05', 9], ['06', 9]])
    await q(`INSERT INTO staff_shift_clocks(staff_user_id,clock_in_at,clock_out_at) VALUES($1,$2::timestamptz,$2::timestamptz+$3::int*interval '1 hour')`, [id(40), `2026-11-${d} 14:00+00`, h]);
  const line = buildPayroll(await sources('2026-11-03', '2026-11-15'), []).find((l) => l.person_key === `user:${id(40)}`);
  expect([line.name, line.regularHours, line.overtimeHours, line.grossPay]).toEqual(['Ana Diaz', 32, 4, 760]);
});
test('training: auto-completed sessions wait for an answer, then pay only if the client came', async () => {
  await as('admin');
  const rates = await q('SELECT * FROM payroll_pay_settings');
  const trainer = async () => buildPayroll(await sources('2026-11-02', '2026-11-15'), rates).find((l) => l.person_key === `instructor:${id(2)}`);
  let t = await trainer();
  expect([t.ptSessions, t.ptUnconfirmed, t.ptPay]).toEqual([1, 1, 40]);
  await as('manager');
  const gone = await attendance(50, false);
  expect([gone.status, gone.package_deducted, gone.no_show_consumed, gone.payment_status]).toEqual(['no_show', true, true, 'pass']);
  await as('admin'); t = await trainer();
  expect([t.ptSessions, t.ptUnconfirmed, t.ptNoShows, t.ptPay]).toEqual([1, 0, 1, 40]);
  const came = await attendance(50, true);
  expect([came.status, came.package_deducted, came.no_show_at]).toEqual(['completed', true, null]);
  t = await trainer();
  expect([t.ptSessions, t.ptNoShows, t.ptPay]).toEqual([2, 0, 80]);
});
test('attendance cannot be changed by front desk or before the session', async () => {
  await as('front_desk'); await expect(attendance(50, false)).rejects.toThrow('Only a manager or admin');
  await as('admin'); await expect(attendance(52, false)).rejects.toThrow('Only past sessions');
});
test('therapist sheet: right visits, real turnover minutes, visits to review, and nothing about club money', async () => {
  await as('admin');
  const sheet = (await q('SELECT get_therapist_payroll($1,$2,$3) s', [id(60), '2026-09-21', '2026-10-04']))[0].s;
  expect(sheet.appointments.map((a) => [a.customer_name, a.duration_minutes, a.turnover_minutes])).toEqual([['Guest A', 90, 20], ['Guest B', 90, 20], ['Guest C', 120, 15], ['Guest D', 120, 15]]);
  expect(sheet.needs_review.map((a) => [a.customer_name, a.review_reason])).toEqual([['Guest E', 'not_checked_out'], ['Guest F', 'cancelled_but_charged']]);
  expect([sheet.service_rate, sheet.turnover_rate]).toEqual([35, 26]);
  expect(JSON.stringify(sheet)).not.toMatch(/777|price|amount_paid/);
  const line = buildPayroll(await sources('2026-09-21', '2026-10-04'), await q('SELECT * FROM payroll_pay_settings'))[0];
  expect([line.grossPay, line.tipsOwed, line.cashTips]).toEqual([275.33, 49, 60]);
});
test('front desk gets the visits but not the pay rates', async () => {
  await as('front_desk');
  const sheet = (await q('SELECT get_therapist_payroll($1,$2,$3) s', [id(60), '2026-09-21', '2026-10-04']))[0].s;
  expect([sheet.service_rate, sheet.turnover_rate, sheet.appointments.length]).toEqual([null, null, 4]);
  await expect(sources('2026-09-21', '2026-10-04')).rejects.toThrow('Not authorized');
});
test('club totals are closed to members and open to managers and the server', async () => {
  const metrics = () => q('SELECT get_payment_metrics(now(),now()) m'), health = () => q('SELECT get_subscription_health() m');
  for (const role of ['member', 'front_desk']) { await as(role); await expect(metrics()).rejects.toThrow('Not allowed'); await expect(health()).rejects.toThrow('Not allowed'); }
  for (const role of ['manager', 'service']) { await as(role); expect((await metrics())[0].m.total_attempts).toBe(0); expect((await health())[0].m.total_members).toBe(0); }
  const open = await q(`SELECT has_function_privilege('anon','get_payment_metrics(timestamptz,timestamptz)','execute') a, has_function_privilege('anon','get_subscription_health()','execute') b, has_function_privilege('anon','pt_set_past_attendance(uuid,boolean)','execute') c`);
  expect(open[0]).toEqual({ a: false, b: false, c: false });
});
