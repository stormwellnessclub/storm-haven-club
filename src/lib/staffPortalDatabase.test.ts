// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const id = (n: number) => `00000000-0000-0000-0000-0000000000${String(n).padStart(2, "0")}`;
const [ADMIN, SPA_STAFF, AMY_U, BEA_U, TRAINER_U, TEACHER_U, MEMBER_U, GUEST_U, STRANGER, DESK] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(id);
const [AMY, BEA, TRAINER, TEACHER, MEMBER, CLASS, CANCELLED, OTHER] = [21, 22, 23, 24, 25, 26, 27, 28].map(id);
let db: PGlite;

/** Runs a query the way the website does: as a signed-in user. */
async function as<T = any>(user: string, sql: string): Promise<T[]> {
  await db.exec(`SELECT set_config('test.uid', '${user}', false); SET ROLE authenticated;`);
  try { return (await db.query<T>(sql)).rows; } finally { await db.exec("RESET ROLE"); }
}
const week = (u: string) => as(u, "SELECT *, day::text AS d, start_time::text AS t FROM public.get_my_team_schedule('2026-12-14', '2026-12-20')");
const access = async (u: string) => (await as(u, "SELECT * FROM public.get_my_team_access()"))[0];
const login = async (u: string, t: string, on = true) => (await as(u, `SELECT public.set_spa_therapist_login('${t}', ${on}) AS r`))[0].r;
const roster = (u: string, s: string) => as(u, `SELECT name, status FROM public.get_my_class_roster('${s}')`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT current_setting('test.uid', true)::uuid $$;
    CREATE TYPE public.app_role AS ENUM ('super_admin','admin','manager','front_desk','spa_staff','class_instructor');
    CREATE TYPE public.booking_status AS ENUM ('confirmed','cancelled','no_show','completed');
    CREATE TYPE public.pt_appointment_status AS ENUM ('scheduled','completed','cancelled','late_cancel','no_show');
    CREATE TABLE public.user_roles(user_id uuid, role public.app_role);
    CREATE FUNCTION public.has_any_role(u uuid, r public.app_role[]) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = u AND role = ANY(r)) $$;
    CREATE TABLE public.instructors(id uuid PRIMARY KEY, user_id uuid, first_name text, is_active boolean DEFAULT true, is_public_pt boolean DEFAULT false);
    CREATE FUNCTION public.pt_is_pt_trainer(i uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT EXISTS (SELECT 1 FROM public.instructors x WHERE x.id = i AND x.is_active AND x.is_public_pt) $$;
    CREATE TABLE public.spa_therapists(id uuid PRIMARY KEY, full_name text, email text, is_active boolean DEFAULT true);
    CREATE TABLE public.members(id uuid PRIMARY KEY, user_id uuid, first_name text, last_name text, status text);
    CREATE TABLE public.profiles(user_id uuid, first_name text, last_name text);
    CREATE TABLE public.non_member_profiles(user_id uuid, first_name text, last_name text);
    CREATE TABLE public.pt_client_profiles(user_id uuid, full_name text);
    CREATE TABLE public.class_types(id uuid PRIMARY KEY, name text);
    CREATE TABLE public.class_sessions(id uuid PRIMARY KEY, class_type_id uuid, instructor_id uuid, session_date date, start_time time, end_time time,
      room text, max_capacity int, is_cancelled boolean DEFAULT false, is_hidden boolean DEFAULT false);
    CREATE TABLE public.class_bookings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), session_id uuid, user_id uuid, member_id uuid, walk_in_name text, is_admin_hold boolean DEFAULT false, status public.booking_status);
    CREATE TABLE public.pt_session_types(id uuid PRIMARY KEY, name text);
    CREATE TABLE public.pt_appointments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, instructor_id uuid, session_type_id uuid, starts_at timestamptz,
      duration_minutes int, status public.pt_appointment_status, checked_in_at timestamptz, is_waitlist boolean DEFAULT false);
    CREATE TABLE public.pt_passes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, pack_name text, sessions_total int, sessions_remaining int, expires_at date, status text, price_cents int);
    CREATE TABLE public.spa_rooms(id uuid PRIMARY KEY, name text);
    CREATE TABLE public.spa_appointments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), staff_id uuid, member_id uuid, user_id uuid, room_id uuid, guest_name text,
      guest_phone text, service_name text, service_price numeric, appointment_date date, appointment_time time, duration_minutes int, status text, member_notes text);
    CREATE TABLE public.spa_therapist_blocks(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), therapist_id uuid, block_date date, start_time time, end_time time, note text);
    GRANT SELECT, UPDATE ON public.spa_therapists TO authenticated;
    INSERT INTO auth.users(id,email) VALUES ('${ADMIN}','a@x.c'),('${SPA_STAFF}','s@x.c'),('${AMY_U}','Amy@x.c'),('${BEA_U}','bea@x.c'),('${MEMBER_U}','m@x.c');
    INSERT INTO public.user_roles VALUES ('${ADMIN}','admin'),('${SPA_STAFF}','spa_staff'),('${TRAINER_U}','class_instructor'),('${TEACHER_U}','class_instructor'),('${DESK}','front_desk');
    INSERT INTO public.instructors VALUES ('${TRAINER}','${TRAINER_U}','Tia',true,true),('${TEACHER}','${TEACHER_U}','Cleo',true,false);
    INSERT INTO public.spa_therapists VALUES ('${AMY}','Amy Lee','amy@x.c'),('${BEA}','Bea','bea@x.c');
    INSERT INTO public.members VALUES ('${MEMBER}','${MEMBER_U}','Mia','Member','active'),('${id(40)}','${TRAINER_U}','Tia','Trainer','frozen'),('${id(41)}','${TEACHER_U}','Cleo','T','cancelled');
    INSERT INTO public.non_member_profiles VALUES ('${GUEST_U}','Gus','Guest');
    INSERT INTO public.class_types VALUES ('${id(50)}','Reformer');
    INSERT INTO public.class_sessions VALUES
      ('${CLASS}','${id(50)}','${TEACHER}','2026-12-16','09:00','09:50','Studio A',10,false,false),
      ('${CANCELLED}','${id(50)}','${TEACHER}','2026-12-17','09:00','09:50','Studio A',10,true,false),
      ('${OTHER}','${id(50)}','${TRAINER}','2026-12-16','09:00','09:50','Studio B',10,false,false);
    INSERT INTO public.class_bookings(session_id,user_id,member_id,walk_in_name,is_admin_hold,status) VALUES
      ('${CLASS}','${MEMBER_U}','${MEMBER}',NULL,false,'confirmed'),('${CLASS}','${GUEST_U}',NULL,NULL,false,'completed'),
      ('${CLASS}',NULL,NULL,'Walk In',false,'confirmed'),('${CLASS}','${ADMIN}',NULL,NULL,false,'cancelled');
    INSERT INTO public.pt_appointments(user_id,instructor_id,starts_at,duration_minutes,status) VALUES
      ('${MEMBER_U}','${TRAINER}','2026-12-21T04:30:00Z',60,'scheduled'),
      ('${GUEST_U}','${TRAINER}','2026-12-16T15:00:00Z',60,'cancelled'),
      ('${GUEST_U}','${TRAINER}','2026-12-21T05:30:00Z',60,'scheduled');
    INSERT INTO public.pt_passes(user_id,pack_name,sessions_total,sessions_remaining,expires_at,status,price_cents) VALUES ('${MEMBER_U}','Ten',10,4,'2027-02-01','active',90000);
    INSERT INTO public.spa_appointments(staff_id,member_id,guest_name,guest_phone,service_name,service_price,appointment_date,appointment_time,duration_minutes,status) VALUES
      ('${AMY}','${MEMBER}',NULL,'555','Massage',200,'2026-12-16','10:00',60,'confirmed'),
      ('${AMY}',NULL,'Gone','555','Massage',200,'2026-12-16','12:00',60,'cancelled'),
      ('${BEA}',NULL,'Client B','555','Facial',150,'2026-12-16','10:00',60,'confirmed');
    INSERT INTO public.spa_therapist_blocks(therapist_id,block_date,start_time,end_time,note) VALUES ('${AMY}','2026-12-17','09:00','10:30','Training');
  `);
  await db.exec(readFileSync("docs/staff-portal.sql", "utf8"));
});
afterAll(() => db.close());

describe("spa therapist login", () => {
  it("only a manager or admin can turn it on", async () => {
    expect(await week(AMY_U)).toEqual([]);
    await expect(login(AMY_U, AMY)).rejects.toThrow("Only a manager or admin");
    await expect(login(SPA_STAFF, AMY)).rejects.toThrow("Only a manager or admin");
    await expect(as(SPA_STAFF, `UPDATE public.spa_therapists SET user_id = '${SPA_STAFF}' WHERE id = '${AMY}'`)).rejects.toThrow("login button");
    expect(await as(SPA_STAFF, "SELECT * FROM public.get_spa_therapist_logins()")).toEqual([]);
    expect(await login(ADMIN, AMY)).toBe("on");
  });
  it("shows only their own work, names included, without prices or contact details", async () => {
    const rows = await week(AMY_U);
    expect(rows.map((r) => r.client_name ?? r.title)).toEqual(["Mia Member", "Blocked time"]);
    expect(Object.keys(rows[0]).join()).not.toMatch(/price|phone|email|paid|tip/);
    expect(await week(BEA_U)).toEqual([]);
    expect(await access(AMY_U)).toMatchObject({ first_name: "Amy", therapist_id: AMY, instructor_id: null, is_trainer: false });
    expect((await db.query(`SELECT * FROM public.user_roles WHERE user_id = '${AMY_U}'`)).rows).toEqual([]);
  });
  it("stops when turned off or inactive", async () => {
    await db.exec(`UPDATE public.spa_therapists SET is_active = false WHERE id = '${AMY}'`);
    expect(await week(AMY_U)).toEqual([]);
    await db.exec(`UPDATE public.spa_therapists SET is_active = true WHERE id = '${AMY}'`);
    expect(await login(ADMIN, AMY, false)).toBe("off");
    expect(await week(AMY_U)).toEqual([]);
  });
});

describe("instructors and trainers", () => {
  it("shows an instructor their classes with the real booked count, cancelled ones marked", async () => {
    expect((await week(TEACHER_U)).map((r) => [r.kind, r.status, r.booked])).toEqual([["class", "scheduled", 3], ["class", "cancelled", 0]]);
  });
  it("shows sessions on the club's day, not the server's, and leaves out cancelled ones", async () => {
    const pt = (await week(TRAINER_U)).filter((r) => r.kind === "training");
    expect(pt.map((r) => [r.client_name, r.d, r.t])).toEqual([["Mia Member", "2026-12-20", "23:30:00"]]);
  });
  it("gives real names for their own class only", async () => {
    expect(await roster(TEACHER_U, CLASS)).toEqual([
      { name: "Gus Guest", status: "completed" }, { name: "Mia Member", status: "confirmed" }, { name: "Walk In", status: "confirmed" }]);
    for (const u of [TRAINER_U, MEMBER_U, STRANGER]) expect(await roster(u, CLASS)).toEqual([]);
  });
  it("gives trainers client names and sessions left, and class-only instructors nothing", async () => {
    const rows = await as(TRAINER_U, "SELECT * FROM public.pt_team_client_basics()");
    expect(rows.find((r) => r.user_id === MEMBER_U)).toMatchObject({ name: "Mia Member", sessions_remaining: 4 });
    expect(Object.keys(rows[0]).join()).not.toMatch(/price|cents|phone|email/);
    for (const u of [TEACHER_U, MEMBER_U, STRANGER]) expect(await as(u, "SELECT * FROM public.pt_team_client_basics()")).toEqual([]);
    expect((await as(DESK, "SELECT * FROM public.pt_team_client_basics()")).length).toBe(2);
  });
  it("keeps membership separate from staff access", async () => {
    expect(await access(TRAINER_U)).toMatchObject({ has_membership: true, is_trainer: true });
    expect(await access(TEACHER_U)).toMatchObject({ has_membership: false, is_trainer: false });
    expect(await access(MEMBER_U)).toMatchObject({ has_membership: true, instructor_id: null, therapist_id: null });
  });
  it("stops when the staff role is removed", async () => {
    await db.exec(`DELETE FROM public.user_roles WHERE user_id = '${TEACHER_U}'`);
    expect(await week(TEACHER_U)).toEqual([]);
    expect(await roster(TEACHER_U, CLASS)).toEqual([]);
  });
});

it("looks up existing accounts for admins only, and hides the internal name helper", async () => {
  const q = "SELECT * FROM public.staff_invite_existing_account(' M@x.c ')";
  expect(await as(ADMIN, q)).toEqual([{ user_id: MEMBER_U, name: "Mia Member", is_member: true }]);
  for (const u of [DESK, MEMBER_U]) expect(await as(u, q)).toEqual([]);
  await expect(as(MEMBER_U, `SELECT public.team_person_name('${MEMBER_U}', NULL, NULL)`)).rejects.toThrow("permission denied");
});
