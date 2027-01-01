// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { canAccessPage, type AppRole } from "@/lib/permissions";

const sql = (f: string) => readFileSync(`drizzle/migrations/${f}.sql`, "utf8");
const USERS: Record<string, string> = { super_admin: "01", admin: "02", manager: "03", front_desk: "04" };
const uid = (role: string) => `00000000-0000-4000-8000-0000000000${USERS[role]}`;
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; grant usage on schema auth, public to authenticated, service_role;
    create type app_role as enum('super_admin','admin','manager','front_desk');
    create table test_auth(user_id uuid); insert into test_auth values(null);
    create function auth.uid() returns uuid language sql security definer as $$select user_id from public.test_auth$$;
    create table user_roles(user_id uuid, role app_role);
    create function has_any_role(uuid, app_role[]) returns boolean language sql security definer as $$select exists(select 1 from public.user_roles where user_id=$1 and role=any($2))$$;
    create table members(id uuid primary key);
    alter default privileges in schema public grant all on tables to authenticated, service_role;`);
  await db.exec(sql("0094_revenue_ledger"));
  await db.exec(readFileSync("docs/revenue-owner-only.sql", "utf8"));
  await db.exec(`${Object.keys(USERS).map((r) => `insert into user_roles values('${uid(r)}','${r}');`).join("")}
    insert into revenue_ledger(source,source_ref,line_no,kind,occurred_at,business_date,area,gross_cents,tender) values('offline','x',0,'sale',now(),current_date,'cafe',500,'cash');
    insert into revenue_ledger_sync_state(key) values('stripe');`);
}, 60000);
afterAll(() => db.close());

it.each([["super_admin", 1], ["admin", 0], ["manager", 0], ["front_desk", 0]])("%s reads %i sales", async (role, n) => {
  await db.exec(`reset role; update test_auth set user_id='${uid(role)}'; set role authenticated;`);
  for (const from of ["revenue_ledger", "revenue_ledger_sync_state", "get_revenue_summary(current_date, current_date)"]) {
    expect((await db.query(`select * from ${from}`)).rows).toHaveLength(n);
  }
});

it("keeps every payment report page for the owner", () => {
  for (const page of ["/admin/reports", "/admin/revenue-analytics", "/admin/payment-reports", "/admin/payment-tracking"]) {
    expect(canAccessPage(["super_admin"], page)).toBe(true);
    for (const role of ["admin", "manager", "front_desk"] as AppRole[]) expect(canAccessPage([role], page)).toBe(false);
  }
  expect(canAccessPage(["front_desk"], "/admin/payments")).toBe(true);
});
