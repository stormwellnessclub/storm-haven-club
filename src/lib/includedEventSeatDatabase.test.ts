// @ts-nocheck -- Runs only in an isolated in-memory database, never creates live tickets.
import { beforeAll, afterAll, test, expect } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
let db: PGlite;
const uid = "00000000-0000-0000-0000-000000000001";
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${uid}'::uuid $$;
    CREATE TABLE events(id uuid,slug text,status text,is_included boolean,member_price_cents int,eligibility text,eligible_tiers text[],general_access_starts_at timestamptz,early_access_starts_at timestamptz,capacity int);
    CREATE TABLE members(id uuid,user_id uuid,email text,status text,is_founding_member boolean,membership_type text,first_name text,last_name text,phone text);
    CREATE TABLE profiles(user_id uuid,first_name text,last_name text,email text,phone text);
    CREATE TABLE event_tickets(id uuid DEFAULT gen_random_uuid(), event_id uuid,user_id uuid,buyer_email text,buyer_first_name text,buyer_last_name text,buyer_phone text,ticket_type text,amount_cents int,status text,created_at timestamptz DEFAULT now());
    CREATE TABLE event_waitlist(event_id uuid,user_id uuid,status text,updated_at timestamptz);
    CREATE FUNCTION public.current_user_email() RETURNS text LANGUAGE sql AS $$ SELECT 'same@example.test'::text $$;
    CREATE FUNCTION public.has_staff_event_access(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.member_meets_event_eligibility(members,text,text[]) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    INSERT INTO events VALUES ('00000000-0000-0000-0000-000000000010','the-2027-blueprint','on_sale',false,7000,'public',null,null,null,24),
      ('00000000-0000-0000-0000-000000000011','included-ritual','on_sale',true,0,'all_members',null,null,null,30),
      ('00000000-0000-0000-0000-000000000012','mispriced-ritual','on_sale',true,7000,'all_members',null,null,null,30);
    INSERT INTO members VALUES ('00000000-0000-0000-0000-000000000020','${uid}','same@example.test','active',false,'basic','Test','Member',null);`);
  await db.exec(readFileSync("src/lib/fixtures/includedEventSeatBefore.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0245_included_event_seats_require_included_event_and_linked_member.sql", "utf8"));
});
afterAll(async () => { await db.close(); });
test("paid Blueprint cannot obtain a zero-dollar paid ticket through included-seat reservation", async () => {
  const r = await db.query(`SELECT reserve_event_seat('the-2027-blueprint') AS result`);
  expect(r.rows[0].result).toEqual({ ok: false, reason: "payment_required" });
  expect((await db.query(`SELECT count(*)::int AS n FROM event_tickets`)).rows[0].n).toBe(0);
});
test("an included event with a paid member price is also refused", async () => {
  expect((await db.query(`SELECT reserve_event_seat('mispriced-ritual') AS result`)).rows[0].result.reason).toBe("payment_required");
});
test("linked eligible members retain included-ritual reservations without duplicates", async () => {
  expect((await db.query(`SELECT reserve_event_seat('included-ritual') AS result`)).rows[0].result.reason).toBe("reserved");
  expect((await db.query(`SELECT reserve_event_seat('included-ritual') AS result`)).rows[0].result.reason).toBe("already_reserved");
  expect((await db.query(`SELECT count(*)::int AS n FROM event_tickets`)).rows[0].n).toBe(1);
});
test("matching email without linked user_id never grants included admission", async () => {
  await db.exec(`UPDATE members SET user_id = null`);
  expect((await db.query(`SELECT reserve_event_seat('included-ritual') AS result`)).rows[0].result).toEqual({ ok: false, reason: "not_member" });
  expect((await db.query(`SELECT count(*)::int AS n FROM event_tickets`)).rows[0].n).toBe(1);
});
