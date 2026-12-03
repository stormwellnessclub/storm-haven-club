// @ts-nocheck -- Local isolated database only; no client records or messages.
import { beforeAll, afterAll, test, expect } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
let db;
const event = "00000000-0000-0000-0000-000000000010";
const person = "00000000-0000-0000-0000-000000000001";
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TYPE public.app_role AS ENUM('super_admin','admin','manager','front_desk');
    CREATE TABLE test_identity(role text); INSERT INTO test_identity VALUES('front_desk');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${person}'::uuid $$;
    CREATE FUNCTION public.has_any_role(uuid,app_role[]) RETURNS boolean LANGUAGE sql AS $$ SELECT role=ANY($2::text[]) FROM test_identity $$;
    CREATE TABLE events(id uuid PRIMARY KEY,status text);
    CREATE TABLE society_meeting_rsvps(event_id uuid,user_id uuid,round_key text,response text);
    CREATE TABLE higher_self_society_interest(user_id uuid,full_name text,email text,phone text,joined_round_key text);
    CREATE TABLE event_tickets(event_id uuid,user_id uuid,status text,attendee_email text,buyer_email text);
    INSERT INTO events VALUES('${event}','closed');
    INSERT INTO society_meeting_rsvps VALUES('${event}','${person}','round-1','maybe');
    INSERT INTO higher_self_society_interest VALUES('${person}','Test Attendee','test@example.invalid',null,null);`);
  await db.exec(readFileSync("drizzle/migrations/0232_society_frontdesk_attendance.sql", "utf8"));
});
afterAll(async () => db.close());
test("front desk can check in and undo after replies close without changing the RSVP", async () => {
  const call = (yes) => db.query(`select frontdesk_society_check_in('${event}','u:${person}',${yes}) as result`);
  expect((await call(true)).rows[0].result.success).toBe(true);
  const time = (await call(true)).rows[0].result.checked_in_at;
  expect(time).toBeTruthy();
  expect((await call(true)).rows[0].result.checked_in_at).toBe(time);
  expect((await db.query('select count(*)::int as n from society_event_check_ins')).rows[0].n).toBe(1);
  expect((await call(false)).rows[0].result.checked_in_at).toBeNull();
  expect((await db.query('select response from society_meeting_rsvps')).rows[0].response).toBe('maybe');
});
test("members cannot record arrivals or read the staff roster", async () => {
  await db.exec("update test_identity set role='member'");
  expect((await db.query(`select frontdesk_society_check_in('${event}','u:${person}',true) as result`)).rows[0].result.success).toBe(false);
  await expect(db.query('select * from staff_society_roster()')).rejects.toThrow('Not authorized');
  await db.exec("update test_identity set role='front_desk'");
});
test("a person outside the event list cannot be checked in", async () => {
  expect((await db.query(`select frontdesk_society_check_in('${event}','u:00000000-0000-0000-0000-000000000099',true) as result`)).rows[0].result.success).toBe(false);
});