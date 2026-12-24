// @vitest-environment node
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

let db: PGlite;
const trainer = "00000000-0000-0000-0000-000000000001", staff = "00000000-0000-0000-0000-000000000009";
const hours = "00000000-0000-0000-0000-0000000000a1", off = "00000000-0000-0000-0000-0000000000b1";
const rows = async (sql: string) => (await db.query<any>(sql)).rows;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE SCHEMA auth; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TYPE app_role AS ENUM ('admin','super_admin','manager','front_desk');
  CREATE TABLE test_session(uid uuid, is_staff bool); INSERT INTO test_session VALUES('${staff}', true);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT uid FROM test_session$$;
  CREATE FUNCTION has_any_role(uuid,app_role[]) RETURNS boolean LANGUAGE sql AS $$SELECT is_staff FROM test_session$$;
  CREATE TABLE instructors(id uuid PRIMARY KEY);
  CREATE TABLE profiles(user_id uuid, first_name text, last_name text);
  CREATE TABLE pt_trainer_availability(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), instructor_id uuid NOT NULL, weekday smallint NOT NULL, start_time time NOT NULL, end_time time NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), effective_start date, effective_end date, is_public boolean NOT NULL DEFAULT true, label text);
  CREATE TABLE pt_trainer_overrides(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), instructor_id uuid NOT NULL, date date NOT NULL, kind text NOT NULL, start_time time, end_time time, note text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), end_date date, is_public boolean NOT NULL DEFAULT true, is_public_reason boolean NOT NULL DEFAULT false);
  INSERT INTO instructors VALUES('${trainer}'); INSERT INTO profiles VALUES('${staff}','Test','Staff');`);
  await db.exec(readFileSync("drizzle/migrations/0288_pt_trainer_schedule_history.sql", "utf8"));
}, 30000);
beforeEach(async () => {
  await db.exec(`TRUNCATE pt_trainer_schedule_history, pt_trainer_availability, pt_trainer_overrides;
  UPDATE test_session SET is_staff = true;
  INSERT INTO pt_trainer_availability(id,instructor_id,weekday,start_time,end_time,effective_start,effective_end,is_public,label) VALUES('${hours}','${trainer}',6,'09:00','12:00','2027-01-02','2027-02-06',false,'Winter');
  INSERT INTO pt_trainer_overrides(id,instructor_id,date,kind,note) VALUES('${off}','${trainer}','2026-12-25','block','Holiday');`);
});
afterAll(async () => { await db?.close(); });

const removedId = async (rowId: string) => (await rows(`SELECT id FROM pt_trainer_schedule_history WHERE row_id='${rowId}' AND action='delete'`))[0].id;

it("removed weekly hours come back exactly as they were, with who removed them recorded", async () => {
  const before = (await rows(`SELECT * FROM pt_trainer_availability WHERE id='${hours}'`))[0];
  await db.exec(`DELETE FROM pt_trainer_availability WHERE id='${hours}'`);
  const h = (await rows(`SELECT action, changed_by, changed_by_name FROM pt_trainer_schedule_history WHERE row_id='${hours}'`))[0];
  expect(h).toEqual({ action: "delete", changed_by: staff, changed_by_name: "Test Staff" });
  await db.query(`SELECT pt_restore_trainer_schedule_row('${await removedId(hours)}')`);
  expect((await rows(`SELECT * FROM pt_trainer_availability WHERE id='${hours}'`))[0]).toEqual(before);
});

it("removed time off comes back exactly as it was", async () => {
  const before = (await rows(`SELECT * FROM pt_trainer_overrides WHERE id='${off}'`))[0];
  await db.exec(`DELETE FROM pt_trainer_overrides WHERE id='${off}'`);
  await db.query(`SELECT pt_restore_trainer_schedule_row('${await removedId(off)}')`);
  expect((await rows(`SELECT * FROM pt_trainer_overrides WHERE id='${off}'`))[0]).toEqual(before);
});

it("refuses to restore the same removal twice", async () => {
  await db.exec(`DELETE FROM pt_trainer_availability WHERE id='${hours}'`);
  const id = await removedId(hours);
  await db.query(`SELECT pt_restore_trainer_schedule_row('${id}')`);
  await expect(db.query(`SELECT pt_restore_trainer_schedule_row('${id}')`)).rejects.toThrow(/already restored/);
  expect((await rows(`SELECT id FROM pt_trainer_availability`)).length).toBe(1);
});

it("refuses a restore from someone who is not staff", async () => {
  await db.exec(`DELETE FROM pt_trainer_availability WHERE id='${hours}'`);
  const id = await removedId(hours);
  await db.exec(`UPDATE test_session SET is_staff = false`);
  await expect(db.query(`SELECT pt_restore_trainer_schedule_row('${id}')`)).rejects.toThrow(/Only staff/);
  expect((await rows(`SELECT id FROM pt_trainer_availability`)).length).toBe(0);
});

it("keeps the earlier times when hours are edited, and ignores saves that change nothing", async () => {
  await db.exec(`UPDATE pt_trainer_availability SET updated_at = now() WHERE id='${hours}'`);
  expect((await rows(`SELECT id FROM pt_trainer_schedule_history`)).length).toBe(0);
  await db.exec(`UPDATE pt_trainer_availability SET end_time='13:00' WHERE id='${hours}'`);
  const h = await rows(`SELECT action, row_data->>'end_time' AS old_end FROM pt_trainer_schedule_history`);
  expect(h).toEqual([{ action: "update", old_end: "12:00:00" }]);
  await expect(db.query(`SELECT pt_restore_trainer_schedule_row((SELECT id FROM pt_trainer_schedule_history LIMIT 1))`)).rejects.toThrow(/Only removed/);
});
