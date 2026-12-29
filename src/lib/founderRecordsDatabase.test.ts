// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CHECKS_HEALTH, DEPARTMENTS_HEALTH, LINKS_HEALTH, RECORDS } from "./founderRecords";

const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const owner = id(1), assistant = id(2), admin = id(3), client = id(5), member = id(6);
let db: PGlite, today = "";
const q = async (s: string, a: any[] = []) => (await db.query<any>(s, a)).rows;
const as = (user: string | null) => db.exec(`reset role; update test_auth set user_id=${user ? `'${user}'` : "null"}; set role authenticated;`);
const root = (s: string) => db.exec(`reset role; ${s}`);
const records = async (what: string, from?: string, to?: string) => (await q("select founder_records($1,$2,$3) r", [what, from ?? null, to ?? null]))[0].r;
const health = async () => (await q("select founder_health() h"))[0].h;
const day = (n: number) => new Date(Date.parse(`${today}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/* The tables are made from the club's own generated column list, so a query on a column that isn't there fails here first. */
const TYPES = readFileSync("src/integrations/supabase/types.ts", "utf8");
const TABLES = ["class_sessions", "class_types", "class_schedules", "class_bookings", "class_waitlist", "instructors", "profiles", "members", "spa_appointments", "pt_appointments", "pt_passes", "cafe_orders", "merch_orders", "revenue_ledger", "revenue_ledger_sync_state", "check_ins", "membership_applications", "membership_interest", "member_freezes", "payment_attempts", "amenity_usage_logs", "guest_passes", "event_tickets", "events", "private_events", "private_event_requests", "marketing_campaigns", "staff_shifts", "staff_shift_clocks", "processed_webhook_events", "email_audit_log", "sms_messages"];
function table(name: string) {
  const row = new RegExp(`\\n      ${name}: \\{\\n        Row: \\{([\\s\\S]*?)\\n        \\}`).exec(TYPES)![1];
  const cols = [...row.matchAll(/^\s+([a-z_0-9]+): ([^\n]+)/gm)].map(([, c, t]) => `"${c}" ${/number/.test(t) ? (/amount$|_paid$|price/.test(c) ? "numeric" : "bigint") : /boolean/.test(t) ? "boolean default false" : /Json/.test(t) ? "jsonb" : /_at$/.test(c) ? "timestamptz" : /_date$/.test(c) ? "date" : /^(start|end|appointment|requested|preferred)_time$/.test(c) ? "time" : c === "id" ? "uuid primary key default gen_random_uuid()" : /_id$/.test(c) && !/stripe|event_id|twilio|message|payment_intent/.test(c) ? "uuid" : c === "event_id" && name !== "processed_webhook_events" ? "uuid" : "text"}`);
  return `create table ${name}(${cols.join(",")});`;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create schema storage; create publication supabase_realtime; create table auth.users(id uuid primary key, email text, last_sign_in_at timestamptz);
    grant usage on schema auth, storage to anon, authenticated; create type app_role as enum('super_admin','admin','manager','front_desk');
    create table test_auth(user_id uuid); insert into test_auth values(null); create function auth.uid() returns uuid language sql security definer as $$select user_id from public.test_auth$$;
    create table storage.buckets(id text primary key, name text, public boolean); create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security;
    create table user_roles(user_id uuid, role app_role); create function has_any_role(uuid, app_role[]) returns boolean language sql security definer as $$select exists(select 1 from public.user_roles where user_id=$1 and role=any($2))$$;
    ${TABLES.map(table).join("\n")}
    alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  for (const f of ["0295_founder_dashboard", "0300_founder_agents", "0307_founder_ready_work", "0308_marketing_team", "0309_founders_office", "0310_founders_office_records", "0313_shared_steps", "0314_assistant_account", "0315_my_work", "0316_founder_records"]) await db.exec(readFileSync(`drizzle/migrations/${f}.sql`, "utf8"));
  today = (await q("select (now() at time zone 'America/Detroit')::date::text d"))[0].d;
}, 60000);
beforeEach(async () => {
  await root(`alter table founder_log disable trigger user; truncate founder_access, founder_log, founder_shared_items, founder_agent_runs, user_roles, ${TABLES.join(",")} cascade; alter table founder_log enable trigger user;
    insert into user_roles values('${owner}','super_admin'),('${admin}','admin');
    insert into members(id,user_id,first_name,last_name,status,updated_at) values('${member}','${client}','Mem','Ber','active',now());
    insert into profiles(user_id,first_name,last_name) values('${client}','Clea','Client');
    insert into class_types(id,name) values('${id(20)}','Reformer');`);
  await as(owner); await q("select founder_claim_owner()");
});
afterAll(() => db?.close());

describe("the records behind each number", () => {
  /** One of everything that should count and everything that should not, on every day around the edges. */
  const fill = () => root(`
    insert into class_sessions(id,class_type_id,session_date,start_time,end_time,current_enrollment,max_capacity,is_cancelled,is_hidden) select gen_random_uuid(),'${id(20)}',d::date,'09:00','09:50',7,10,x=1,x=2 from generate_series('${day(-9)}'::date,'${day(1)}','1 day') d, generate_series(0,2) x;
    insert into spa_appointments(appointment_date,appointment_time,duration_minutes,service_name,service_category,status,guest_name) select d::date,'10:00',60,'Facial','facial',s,'Guest One' from generate_series('${day(-9)}'::date,'${day(1)}','1 day') d, unnest(array['confirmed','completed','cancelled','no_show','declined']) s;
    insert into pt_appointments(user_id,starts_at,duration_minutes,status,is_waitlist) select '${client}',(d::date+t) at time zone 'America/Detroit',60,s,w from generate_series('${day(-9)}'::date,'${day(1)}','1 day') d, unnest(array['00:05','23:55']::time[]) t, unnest(array['scheduled','completed','late_cancel']) s, unnest(array[true,false]) w;
    insert into cafe_orders(created_at,status,total_amount,order_items,member_id) select (d::date+t) at time zone 'America/Detroit',s,4.5,'[{"name":"Latte","quantity":2}]','${member}' from generate_series('${day(-9)}'::date,'${day(1)}','1 day') d, unnest(array['00:05','23:55']::time[]) t, unnest(array['completed','ready','cancelled','pending']) s;
    insert into revenue_ledger(business_date,occurred_at,area,kind,tender,net_cents,label) select d::date,d,a,case when a='spa' then 'refund' else 'sale' end,'card',case when a='spa' then -500 else 1234 end,'Sale' from generate_series('${day(-9)}'::date,'${day(1)}','1 day') d, unnest(array['cafe','spa','gift_cards']) a;
    insert into check_ins(checked_in_at,member_id) select (d::date+t) at time zone 'America/Detroit','${member}' from generate_series('${day(-9)}'::date,'${day(1)}','1 day') d, unnest(array['00:05','12:00','23:55']::time[]) t;`);
  it("adds up to the figure for every figure, for a week and for each single day, at both edges of midnight", async () => {
    await fill(); await as(owner);
    const days = (await q("select founder_figures(28) f"))[0].f.days as any[];
    for (const [a, b] of [[-7, -1], ...Array.from({ length: 7 }, (_, i) => [-1 - i, -1 - i])]) {
      const l = days.filter((d) => d.day >= day(a) && d.day <= day(b)), sum = (k: string) => l.reduce((n, d) => n + Number(d[k]), 0);
      const c = await records("classes", day(a), day(b)); expect([c.n, c.places]).toEqual([sum("booked"), sum("places")]);
      expect((await records("money", day(a), day(b))).cents).toBe(sum("money_cents"));
      for (const k of ["spa", "cafe", "training", "visits"]) expect((await records(k, day(a), day(b))).n, `${k} ${a}`).toBe(sum(k));
    }
    expect((await records("spa", day(-1), day(-1))).n).toBe(2);
    expect((await records("booked", today, today)).n).toBe(7 + 2 + 4);
    expect((await records("refunds", day(-1), day(-1))).cents).toBe(-500);
  });
  it("names the person, the time in Detroit and the exact place to open", async () => {
    await fill(); await as(owner);
    const spa = (await records("spa", day(-1), day(-1))).rows[0]; expect(spa).toMatchObject({ day: day(-1), start: 600, who: "Guest One", title: "Facial" }); expect(spa.link).toBe(`/admin/appointments?date=${day(-1)}&open=${spa.id}`);
    const cafe = (await records("cafe", day(-1), day(-1))).rows; expect(cafe[0]).toMatchObject({ title: "Latte x2", who: "Mem Ber", cents: 450, start: 1435 });
    expect((await records("training", day(-1), day(-1))).rows[0]).toMatchObject({ who: "Clea Client" });
  });
  it("opens every list the dashboard names, even with nothing in it", async () => {
    for (const k of Object.keys(RECORDS)) { const r = await records(k, day(-6), today); expect(r.what).toBe(k); if (k !== "members") expect(r.rows, k).toEqual([]); }
    await expect(records("everything")).rejects.toThrow(/no list/); await expect(records("spa", day(0), day(-1))).rejects.toThrow(/year or less/); await expect(records("spa", day(-400), day(0))).rejects.toThrow(/year or less/);
  });
  it("fills in each of the other lists from real rows", async () => {
    await root(`insert into membership_applications(created_at,first_name,last_name,membership_plan,status) values(now(),'A','B','gold','pending');
      insert into payment_attempts(created_at,status,amount,member_id) values(now(),'failed',50,'${member}'); insert into payment_attempts(created_at,status,amount,resolved_at) values(now(),'failed',50,now());
      insert into member_freezes(member_id,requested_start_date,requested_end_date,status) values('${member}','${day(-20)}','${day(20)}','active'),('${member}','${day(-20)}','${day(20)}','rejected');
      insert into guest_passes(guest_name,used_at,status,price_paid) values('G',now(),'exhausted',0); insert into marketing_campaigns(name,sent_at,status,send_email) values('January',now(),'sent',true);
      insert into staff_shifts(shift_date,start_time,end_time,status,position) values('${today}','09:00','17:00','scheduled','Desk'); insert into merch_orders(created_at,total_amount,status,order_items) values(now(),20,'completed','[{"name":"Tote"}]');
      insert into events(id,title,slug) values('${id(40)}','Book club','book-club'); insert into event_tickets(event_id,created_at,status,amount_cents) values('${id(40)}',now(),'paid',0),('${id(40)}',now(),'refunded',500);
      insert into amenity_usage_logs(used_at,amenity_type,member_id) values(now(),'cold_plunge','${member}');`);
    await as(owner);
    for (const [k, n] of [["applications", 1], ["applications_waiting", 1], ["failed_payments", 1], ["freezes", 1], ["guests", 1], ["campaigns", 1], ["shifts", 1], ["retail", 1], ["tickets", 1], ["recovery", 1], ["members", 1]] as const) expect((await records(k, day(-6), today)).n, k).toBe(n);
    expect((await records("shifts", today, today)).rows[0]).toMatchObject({ who: "Nobody yet", detail: "9:00 AM to 5:00 PM" }); expect((await records("tickets", today, today)).rows[0].detail).toBe("Complimentary");
  });
  it("refuses everyone but the owner, and nobody can reach the inner lists", async () => {
    await root(`insert into founder_access(user_id,side) values('${assistant}','assistant')`);
    for (const u of [assistant, admin, client, null]) { await as(u); for (const s of ["founder_records('money')", "founder_health()", "founder_note_problem('/admin/x','page not found')"]) await expect(q(`select ${s}`), `${u} ${s}`).rejects.toThrow(/Owner access|permission denied/); await expect(q("select * from _founder_rows('money', current_date, current_date)")).rejects.toThrow(/permission denied/); }
  });
});

describe("system health", () => {
  it("covers every department and connection the page shows, and says when one has nothing", async () => {
    const h = await health(), keys = h.parts.map((p: any) => p.key);
    for (const k of [...DEPARTMENTS_HEALTH.flatMap((d) => d.keys), ...Object.keys(LINKS_HEALTH)]) expect(keys, k).toContain(k);
    expect(h.checks.map((c: any) => c.key).sort()).toEqual(Object.keys(CHECKS_HEALTH).sort());
    expect(h.parts.filter((p: any) => p.state === "error")).toEqual([]); expect(h.checks.every((c: any) => c.n === 0)).toBe(true);
    expect(h.parts.find((p: any) => p.key === "spa")).toMatchObject({ state: "empty", last: null }); expect(keys.some((k: string) => k.startsWith("agent:"))).toBe(true);
  });
  it("one broken part never hides the others, and is never shown as zero", async () => {
    await root("alter table merch_orders rename to merch_orders_gone"); await as(owner);
    const h = await health(); expect(h.parts.find((p: any) => p.key === "retail")).toMatchObject({ state: "error", n: null }); expect(h.parts.find((p: any) => p.key === "members").state).toBe("ok");
    await root("alter table merch_orders_gone rename to merch_orders");
  });
  it("points out stale sales, failed emails and records that disagree", async () => {
    await root(`insert into revenue_ledger_sync_state(key,last_success_at) values('stripe', now() - interval '2 days'); insert into email_audit_log(created_at,status) values(now(),'failed'),(now(),'sent');
      insert into class_sessions(session_date,current_enrollment,max_capacity) values('${day(-1)}',4,10); insert into spa_appointments(appointment_date,status) values('${day(-2)}','confirmed');
      insert into cafe_orders(created_at,status,payment_intent_id) values(now(),'completed','pi_1'),(now(),'completed','pi_1'); insert into check_ins(member_id,checked_in_at) values('${member}',now()-interval '1 hour'),('${member}',now()-interval '58 minutes');`);
    await as(owner); const h = await health(), part = (k: string) => h.parts.find((p: any) => p.key === k);
    expect(part("money").state).toBe("look"); expect(part("email")).toMatchObject({ state: "look", bad: 1, n: 2 }); expect(Object.fromEntries(h.checks.map((c: any) => [c.key, c.n]))).toEqual({ class_counts: 1, cafe_twice: 1, spa_open: 1, visits_twice: 1 });
  });
  it("writes down a missing page once an hour, without anything after the question mark", async () => {
    await q("select founder_note_problem('/admin/spa?name=Clea','page not found')"); await q("select founder_note_problem('/admin/spa','page not found')");
    expect((await health()).problems.map((p: any) => p.where)).toEqual(["/admin/spa"]); await expect(q("select founder_note_problem('/x','anything')")).rejects.toThrow(/Nothing to note/);
  });
});
