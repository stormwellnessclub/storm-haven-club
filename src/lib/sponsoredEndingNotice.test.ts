// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { sponsoredEndingCopy } from "../../supabase/functions/_shared/sponsoredEndingCopy";
import { mayReapply, sponsorshipStillRunning } from "./reapply";

const SQL = readFileSync("docs/sponsored-ending-notice.sql", "utf8");
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const old = "99999999-0000-4000-8000-000000000000";
let db: PGlite;
const claim = async (dry = false) => (await db.query<any>(`select * from claim_sponsored_ending_notices(${dry}) order by email`)).rows;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema cron;
    create table cron.job(name text primary key, at text, command text);
    create function cron.schedule(text,text,text) returns void language sql as $$insert into cron.job values($1,$2,$3) on conflict(name) do update set command=excluded.command$$;
    create table members(id uuid primary key, email text, first_name text, last_name text, phone text, status text, subscription_status text,
      membership_start_date date, membership_end_date date, stripe_subscription_id text, annual_fee_subscription_id text);
    create table membership_interest(id uuid primary key default gen_random_uuid(), first_name text not null, last_name text not null, email text not null, phone text,
      status text not null default 'new', invite_token uuid, invited_at timestamptz, invite_opened_at timestamptz, applied_at timestamptz, application_id uuid, staff_notes text);
    create unique index on membership_interest(lower(email));`);
  await db.exec(SQL); await db.exec(SQL);
  const d = "(now() at time zone 'America/Detroit')::date";
  const add = (n: number, email: string, end: string, sub = "sponsored", stripe = "null") =>
    db.exec(`insert into members values('${id(n)}','${email}','F','L',null,'active','${sub}',${d}-300,${end},${stripe},null)`);
  await add(1, "a@x.co", `${d}+30`);
  await add(2, "b@x.co", `${d}+31`); // not yet
  await add(3, "c@x.co", `${d}+10`, "active"); // paying member
  await add(4, "d@x.co", `${d}+10`, "sponsored", "'sub_1'");
  await add(5, "e@x.co", `${d}-1`); // already over
  await add(6, "F@x.co", `${d}+5`); // applied long ago, date saved late
  await add(7, "g@x.co", `${d}+5`); // already applied to renew
  await db.exec(`insert into membership_interest(first_name,last_name,email,status,invite_token,applied_at) values
    ('F','L','f@x.co','applied','${old}',now()-interval '300 days'),('G','L','g@x.co','applied','${id(9)}',now()-interval '2 days')`);
}, 60000);

it("a dry run lists who is due and changes nothing", async () => {
  expect((await claim(true)).map((r) => r.email).sort()).toEqual(["F@x.co", "a@x.co", "g@x.co"]);
  expect((await db.query("select * from sponsored_ending_notices")).rows).toHaveLength(0);
  expect((await db.query("select * from membership_interest")).rows).toHaveLength(2);
});
it("emails each person once, with a working private link", async () => {
  const rows = await claim();
  const by = (e: string) => rows.find((r) => r.email === e);
  expect(rows).toHaveLength(3);
  expect(by("F@x.co").invite_token).not.toBe(old);
  expect(by("g@x.co").invite_token).toBeNull();
  const a = (await db.query<any>("select * from membership_interest where email='a@x.co'")).rows[0];
  expect(a).toMatchObject({ status: "invited", invite_token: by("a@x.co").invite_token });
  expect(await claim()).toHaveLength(0);
});
it("retries an email that never went out, never one that did, and a new end date gets its own", async () => {
  await db.exec(`update sponsored_ending_notices set claimed_at=now()-interval '1 day';
    update sponsored_ending_notices set sent_at=now() where member_id<>'${id(1)}'`);
  const before = (await db.query<any>("select invite_token t from membership_interest where email='a@x.co'")).rows[0].t;
  const rows = await claim();
  expect(rows.map((r) => [r.email, r.invite_token])).toEqual([["a@x.co", before]]);
  await db.exec(`update sponsored_ending_notices set sent_at=now(); update members set membership_end_date=membership_end_date-1 where id='${id(2)}'`);
  expect((await claim()).map((r) => r.email)).toEqual(["b@x.co"]);
});
it("keeps the list and the sender away from signed-in accounts", async () => {
  await db.exec("set role authenticated");
  await expect(db.query("select * from sponsored_ending_notices")).rejects.toThrow(/permission denied/);
  await expect(claim()).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
});
it("writes the email", () => {
  const c = sponsoredEndingCopy({ first_name: "<b>Ali", end_date: "2027-04-18", invite_token: old });
  expect(c.greeting).toBe("Dear &lt;b&gt;Ali,");
  expect(c.paragraphs[0]).toContain("April 18, 2027");
  expect(c.applyUrl).toBe(`https://stormwellnessclub.com/apply?invite=${old}`);
  const none = sponsoredEndingCopy({ end_date: "2027-04-18", invite_token: null });
  expect(none.applyUrl).toBeNull();
  expect(none.paragraphs.join()).not.toContain("private link");
  expect(() => sponsoredEndingCopy({ end_date: "" })).toThrow();
});
it("lets ended and invited sponsored members apply, and holds approval until the sponsorship is over", () => {
  const s = (status: string, subscription_status: string | null, membership_end_date: string | null = "2027-04-18") => ({ status, subscription_status, membership_end_date });
  expect(mayReapply(s("cancelled", null), false)).toBe(true);
  expect(mayReapply(s("active", "sponsored"), true)).toBe(true);
  expect(mayReapply(s("active", "sponsored"), false)).toBe(false);
  expect(mayReapply(s("active", "active"), true)).toBe(false);
  expect(sponsorshipStillRunning(s("active", "sponsored"), (d) => d)).toContain("2027-04-18");
  expect(sponsorshipStillRunning(s("cancelled", "sponsored"), (d) => d)).toBeNull();
  expect(sponsorshipStillRunning(s("active", "active"), (d) => d)).toBeNull();
  expect(sponsorshipStillRunning(null, (d) => d)).toBeNull();
});
