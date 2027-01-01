// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";

const read = (f: string) => readFileSync(`docs/${f}.sql`, "utf8");
const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
let db: PGlite;
const status = async (n: number) => (await db.query<any>(`select status from members where id='${id(n)}'`)).rows[0].status;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create schema cron;
    create type app_role as enum('super_admin','admin','manager','front_desk');
    create function auth.uid() returns uuid language sql as $$select null::uuid$$;
    create function has_any_role(uuid, app_role[]) returns boolean language sql as $$select false$$;
    create table cron.job(name text primary key, at text, command text);
    create function cron.schedule(text,text,text) returns void language sql as $$insert into cron.job values($1,$2,$3) on conflict(name) do update set command=excluded.command$$;
    create table members(id uuid primary key, user_id uuid, status text, subscription_status text, membership_start_date date,
      membership_end_date date, stripe_subscription_id text, annual_fee_subscription_id text, updated_at timestamptz);`);
  await db.exec(read("member-cancellation-records"));
  await db.exec(read("end-sponsored-memberships"));
  await db.exec(read("end-sponsored-memberships"));
  const d = "(now() at time zone 'America/Detroit')::date";
  const add = (n: number, st: string, sub: string, start: string, end: string, stripe = "null", fee = "null") =>
    db.exec(`insert into members values('${id(n)}',null,'${st}','${sub}',${start},${end},${stripe},${fee},null)`);
  await add(1, "active", "sponsored", `${d}-365`, `${d}-1`);
  await add(2, "active", "sponsored", `${d}-365`, d); // last day: still has access
  await add(3, "active", "sponsored", `${d}-365`, "null");
  await add(4, "active", "active", `${d}-365`, `${d}-1`); // paying member
  await add(5, "active", "sponsored", `${d}-365`, `${d}-1`, "'sub_x'");
  await add(6, "active", "sponsored", `${d}-365`, `${d}-1`, "null", "'sub_fee'");
  await add(7, "pending_activation", "sponsored", `${d}-365`, `${d}-1`);
  await add(8, "active", "sponsored", d, "'0002-06-01'"); // half-typed year
}, 60000);

it("ends only sponsored memberships past their end date, and marks why", async () => {
  expect((await db.query<any>("select end_sponsored_memberships() n")).rows[0].n).toBe(1);
  expect(await status(1)).toBe("cancelled");
  for (const n of [2, 3, 4, 5, 6, 8]) expect(await status(n)).toBe("active");
  expect(await status(7)).toBe("pending_activation");
  const { rows } = await db.query<any>("select * from member_cancellation_records");
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ member_id: id(1), outcome: "per_agreement", contract_balance_cents: 0 });
});
it("does nothing the second time, runs once a day, and cannot be run by members or staff accounts", async () => {
  expect((await db.query<any>("select end_sponsored_memberships() n")).rows[0].n).toBe(0);
  expect((await db.query("select * from cron.job")).rows).toHaveLength(1);
  await db.exec("set role authenticated");
  await expect(db.query("select end_sponsored_memberships()")).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
});
