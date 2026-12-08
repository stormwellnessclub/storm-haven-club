// @ts-nocheck -- Isolated permissions checks; no live votes or reservations.
import { beforeAll, afterAll, test, expect } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TYPE public.app_role AS ENUM ('admin','super_admin');
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT null::uuid $$;
    CREATE FUNCTION public.has_any_role(uuid,app_role[]) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.current_user_email_lower() RETURNS text LANGUAGE sql AS $$ SELECT ''::text $$;
    CREATE TABLE public.members(user_id uuid,email text,status text);
  `);
  const migration = readFileSync("drizzle/migrations/0240_staff_curated_event_participation.sql", "utf8");
  await db.exec(migration.split("DO $migration$")[0]);
});
afterAll(async () => { await db.close(); });
test("Diala Kawar has staff participation access", async () => {
  const r = await db.query(`SELECT has_staff_event_access('e9dbad0e-8cde-4b5a-b538-43684be5ef02') allowed`);
  expect(r.rows[0].allowed).toBe(true);
});
test("Yassmena Dabaja has staff participation access", async () => {
  const r = await db.query(`SELECT has_staff_event_access('908f2702-9f75-4f5e-8662-5fe4fe68fc9b') allowed`);
  expect(r.rows[0].allowed).toBe(true);
});
test("other accounts cannot inherit staff event access", async () => {
  const r = await db.query(`SELECT has_staff_event_access('00000000-0000-0000-0000-000000000001') allowed`);
  expect(r.rows[0].allowed).toBe(false);
});
test("a disabled grant stops staff participation access", async () => {
  await db.exec(`UPDATE staff_event_participants SET enabled=false WHERE user_id='e9dbad0e-8cde-4b5a-b538-43684be5ef02'`);
  const r = await db.query(`SELECT has_staff_event_access('e9dbad0e-8cde-4b5a-b538-43684be5ef02') allowed`);
  expect(r.rows[0].allowed).toBe(false);
});