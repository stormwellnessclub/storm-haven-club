// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const owner = id(1), assistant = id(2), member = id(5), hash = (c: string) => c.repeat(64);
let db: PGlite;
const q = async (s: string, a: any[] = []) => (await db.query<any>(s, a)).rows;
const root = (s: string) => db.exec(`reset role; ${s}`);
const as = (user: string | null, view = false) => db.exec(`reset role; update test_auth set user_id=${user ? `'${user}'` : "null"}; select set_config('request.headers', '${view ? '{"x-founder-view":"assistant"}' : "{}"}', false); set role authenticated;`);
const service = () => db.exec("reset role; update test_auth set user_id=null; set role service_role;");
const day = (n: number) => new Date(Date.parse(`${today}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
let today = "";
const invite = (h = hash("a"), email = "New.Person@Example.com") => q("select founder_invite_create('New Person',$1,$2) id", [email, h]);
const join = async () => { await as(owner); await invite(); await service(); await q("select founder_invite_accept($1,$2)", [hash("a"), assistant]); };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create schema storage; create publication supabase_realtime;
    grant usage on schema auth, storage, public to anon, authenticated, service_role;
    create type app_role as enum('super_admin','admin','manager','front_desk');
    create table auth.users(id uuid primary key, email text, last_sign_in_at timestamptz);
    create table test_auth(user_id uuid); insert into test_auth values(null);
    create function auth.uid() returns uuid language sql security definer as $$select user_id from public.test_auth$$;
    create table storage.buckets(id text primary key, name text, public boolean);
    create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security; grant select, insert on storage.objects to authenticated;
    create policy other_uploads on storage.objects for insert to authenticated with check (bucket_id = 'avatars');
    create table user_roles(user_id uuid, role app_role); create table profiles(user_id uuid, first_name text, last_name text, merged_into_user_id uuid);
    create function has_any_role(uuid, app_role[]) returns boolean language sql security definer as $$select exists(select 1 from public.user_roles where user_id=$1 and role=any($2))$$;
    create table instructors(id uuid primary key, user_id uuid, first_name text, last_name text, is_active boolean default true);
    create table class_types(id uuid primary key, name text); create table class_schedules(id uuid primary key, is_active boolean default true, effective_until date);
    create table class_sessions(id uuid primary key default gen_random_uuid(), class_type_id uuid, schedule_id uuid, instructor_id uuid, session_date date, start_time time, end_time time, current_enrollment int default 0, max_capacity int default 12, room text, is_cancelled boolean default false, is_hidden boolean default false, is_invite_only boolean default false);
    create table class_bookings(id uuid, session_id uuid, user_id uuid, status text); create table class_waitlist(id uuid, session_id uuid, user_id uuid, status text);
    create table pt_appointments(id uuid, user_id uuid, instructor_id uuid, starts_at timestamptz, duration_minutes int, format text, status text, is_waitlist boolean);
    create table spa_appointments(id uuid, user_id uuid, service_name text, service_category text, appointment_date date, appointment_time time, duration_minutes int, status text, completed_at timestamptz);
    create table staff_shifts(id uuid, user_id uuid, person_name text, person_ref text, department text, position text, shift_date date, start_time time, end_time time, status text, published_at timestamptz);
    create table staff_shift_clocks(id uuid primary key, staff_user_id uuid, clock_in_at timestamptz, clock_out_at timestamptz, auto_closed boolean, admin_adjusted boolean);
    create table cafe_orders(id uuid, created_at timestamptz, status text); create table revenue_ledger(business_date date, area text, net_cents int); create table revenue_ledger_sync_state(last_success_at timestamptz); create table check_ins(id uuid, checked_in_at timestamptz);
    create table events(id uuid, title text, starts_at timestamptz, capacity int, members_only boolean, status text, slug text, duration_minutes int, venue text, round_key text);
    create table private_events(id uuid, title text, event_date date, start_time time, stage text, guest_count int);
    create table marketing_campaigns(id uuid primary key default gen_random_uuid(), name text, event_tag text, send_email boolean, send_sms boolean, status text default 'draft', subject text, blocks jsonb, sms_body text, scheduled_at timestamptz, created_by uuid);
    alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  for (const f of ["0295_founder_dashboard", "0300_founder_agents", "0307_founder_ready_work", "0308_marketing_team", "0309_founders_office", "0310_founders_office_records", "0313_shared_steps", "0314_assistant_account", "0315_my_work", "0316_founder_records", "0317_calendar_privacy"]) await db.exec(readFileSync(`drizzle/migrations/${f}.sql`, "utf8"));
  today = (await q("select (now() at time zone 'America/Detroit')::date::text d"))[0].d;
  await root("grant usage on schema auth to service_role; grant select on auth.users, test_auth to service_role;");
}, 60000);
beforeEach(async () => {
  await root(`alter table founder_log disable trigger user;
    truncate founder_series, founder_open_times, founder_proposals, founder_schedule_tries, founder_access, founder_invites, founder_private_items, founder_shared_items, founder_shared_messages, founder_shared_files, founder_log, founder_thoughts, founder_thought_parts, founder_agent_runs, campaign_plans, campaign_pieces, campaign_piece_versions, user_roles, profiles, events, private_events, storage.objects, auth.users;
    alter table founder_log enable trigger user; update founder_permissions set level='work'; update founder_calendar_rules set level='private', hidden=false; truncate class_sessions, pt_appointments, spa_appointments, staff_shifts, class_types, instructors;
    insert into auth.users values('${owner}','owner@example.com',null),('${assistant}','new.person@example.com',null),('${member}','member@example.com',null);
    insert into user_roles values('${owner}','super_admin');`);
  await as(owner); await q("select founder_claim_owner()"); await join(); await as(owner);
});
afterAll(() => db?.close());

const SECRET = "Zebra clinic";
const add = async (o: Record<string, unknown> = {}) => { await as(owner); const r = { title: SECRET, note: "Fourth floor, Zebra", item_date: day(3), start_time: "14:15", minutes: 40, life: "personal", ...o }, k = Object.keys(r); return (await q(`insert into founder_private_items(${k.join(",")}) values(${k.map((_, i) => `$${i + 1}`).join(",")}) returning id`, Object.values(r)))[0].id as string; };
const seen = async (view = false) => { await as(view ? owner : assistant, view); return (await q("select founder_calendar($1,$2) c", [today, day(14)]))[0].c; };
const ask = async (d: string, at: string, minutes = 30, item: string | null = null) => { await as(assistant); return (await q("select founder_propose('Florist','About Friday',$1,$2,$3,$4) r", [d, at, minutes, item]))[0].r; };
const set = async (item: string, o: Record<string, unknown>) => { await as(owner); await q(`update founder_private_items set ${Object.keys(o).map((k, i) => `${k}=$${i + 2}`).join(",")} where id=$1`, [item, ...Object.values(o)]); };

describe("what the assistant sees of each appointment", () => {
  it("starts with nothing, for every kind of time", async () => {
    for (const life of ["office", "content", "training", "protected", "personal"]) await add({ life });
    expect(await seen()).toEqual({ open: true, entries: [], times: [], proposals: [] });
    await as(assistant); expect(await q("select * from founder_private_items")).toEqual([]);
  });
  it("follows each level exactly", async () => {
    const i = await add({ visibility: "busy" });
    expect((await seen()).entries).toEqual([{ level: "busy", day: day(3), start: 855, end: 895, id: null, title: "Unavailable", note: null }]);
    await set(i, { visibility: "limited", share_show: [] }); expect((await seen()).entries[0]).toMatchObject({ title: "Appointment", note: null });
    await set(i, { share_show: ["kind"] }); expect((await seen()).entries[0]).toMatchObject({ title: "Personal", note: null });
    await set(i, { share_show: ["note"], share_words: "Out of the club" }); expect((await seen()).entries[0]).toMatchObject({ title: "Out of the club", note: "Fourth floor, Zebra" });
    await set(i, { visibility: "shared" }); expect((await seen()).entries[0]).toMatchObject({ id: i, title: SECRET });
    await set(i, { visibility: "private" }); expect((await seen()).entries).toEqual([]);
  });
  it("lets a kind of time set the start, an entry differ, and a hidden kind beat both", async () => {
    await add({ life: "office", title: "Budget", note: null }); const b = await add({ life: "office", title: "Surprise", note: null, visibility: "private" }); const c = await add({ life: "office", title: "Open", note: null, visibility: "collab" });
    await q("update founder_calendar_rules set level='busy' where life='office'"); expect((await seen()).entries.map((e: any) => e.title).sort()).toEqual(["Open", "Unavailable"]);
    await as(owner); await q("update founder_calendar_rules set hidden=true where life='office'"); expect((await seen()).entries).toEqual([]);
    await as(assistant); for (const x of [b, c]) await expect(q("select founder_calendar_change($1,'Mine',null,$2,'09:00',30)", [x, day(4)])).rejects.toThrow(/isn't open for you/);
    await as(owner); await expect(q("update founder_calendar_rules set level='shared' where life='personal'")).rejects.toThrow(/check/); await expect(q("update founder_calendar_rules set level='shared' where life='client'")).rejects.toThrow(/check/);
  });
  it("gives a repeating appointment one choice, with exceptions", async () => {
    await as(owner); const s = (await q("insert into founder_series(visibility) values('shared') returning id"))[0].id;
    const l = []; for (const n of [1, 8]) l.push(await add({ item_date: day(n), series_id: s })); await set(l[1], { visibility: "private" });
    expect((await seen()).entries.map((e: any) => e.day)).toEqual([day(1)]);
    await as(owner); await q("update founder_series set visibility='busy' where id=$1", [s]); expect((await seen()).entries.map((e: any) => [e.day, e.level])).toEqual([[day(1), "busy"]]);
    await set(l[1], { visibility: null }); expect((await seen()).entries).toHaveLength(2);
  });
  it("shows the owner the very same thing in the preview and in View as Assistant", async () => {
    await add({ visibility: "limited", share_show: ["kind"] }); await add({ life: "office" }); const a = await seen(); await as(owner); const own = (await q("select founder_calendar($1,$2) c", [today, day(14)]))[0].c;
    expect(own).toEqual(a); expect(await seen(true)).toEqual(a);
    await as(owner); await q("select founder_set_permission('calendar','none')"); expect((await seen()).open).toBe(false); await as(assistant); expect(await q("select * from founder_proposals")).toEqual([]);
  });
  it("never says who a client is, or what the owner attends", async () => {
    await root(`insert into instructors(id,user_id,is_active) values('${id(30)}','${owner}',true); insert into profiles(user_id,first_name,last_name) values('${member}','Zebra','Client'); insert into class_types values('${id(20)}','Reformer');
      insert into pt_appointments values('${id(41)}','${member}','${id(30)}',('${day(2)}'::date+time '10:00') at time zone 'America/Detroit',60,'private','scheduled',false);
      insert into spa_appointments(id,user_id,service_name,appointment_date,appointment_time,duration_minutes,status) values('${id(42)}','${owner}','Zebra facial','${day(2)}','15:00',60,'confirmed');
      insert into class_sessions(id,class_type_id,instructor_id,session_date,start_time,end_time) values('${id(43)}','${id(20)}','${id(30)}','${day(2)}','08:00','08:50');`);
    expect((await seen()).entries).toEqual([]); await as(owner); await q("update founder_calendar_rules set level='limited' where life in ('client','teaching')"); await q("update founder_calendar_rules set level='busy' where life='attending'");
    expect((await seen()).entries.map((e: any) => e.title)).toEqual(["Reformer", "With a client", "Unavailable"]);
    for (const at of ["08:30", "10:30", "15:30"]) expect(await ask(day(2), at)).toEqual({ ok: false, why: "taken" });
  });
});

describe("asking for a time", () => {
  it("refuses hidden time in the same words as busy time, and never at its real edges", async () => {
    await add(); // 2:15 to 2:55
    expect(await ask(day(3), "14:20")).toEqual({ ok: false, why: "taken" });
    expect(await ask(day(3), "13:45", 20)).toEqual({ ok: false, why: "taken" }); // free in truth, but it would show where the appointment starts
    expect((await ask(day(3), "13:30")).ok).toBe(true); expect((await seen()).entries).toEqual([]);
    await add({ item_date: day(4), visibility: "busy" }); expect(await ask(day(4), "14:20")).toEqual({ ok: false, why: "taken" }); expect((await ask(day(4), "14:55")).ok).toBe(true);
  });
  it("sees past midnight", async () => { await add({ start_time: "23:30", minutes: 90 }); expect(await ask(day(4), "00:30")).toEqual({ ok: false, why: "taken" }); expect((await ask(day(4), "01:00")).ok).toBe(true); });
  it("stops answering after a few tries, whether the day is full or empty", async () => {
    await add(); const full = [], empty = []; for (const at of ["14:00", "14:15", "14:30", "14:45", "08:00", "14:15"]) { full.push((await ask(day(3), at)).why ?? "yes"); empty.push((await ask(day(5), at)).why ?? "yes"); }
    expect(full.slice(4)).toEqual(["limit", "limit"]); expect(empty.slice(4)).toEqual(["limit", "limit"]);
    await root("update founder_schedule_tries set at = at - interval '2 days'"); for (let n = 0; n < 6; n++) { await ask(day(3), "09:00"); await root("update founder_schedule_tries set at = at - interval '2 days'"); } expect((await ask(day(3), "09:00")).why).toBe("limit");
  });
  it("puts nothing on the calendar until the owner says yes, and tells only the owner about a clash", async () => {
    const r = await ask(day(3), "14:00"); expect(r.ok).toBe(true); await as(owner); expect(await q("select * from founder_private_items")).toEqual([]);
    await add(); expect((await q("select founder_proposal_answer($1,true) r", [r.id]))[0].r).toEqual({ ok: false, with: [SECRET] }); await q("insert into founder_shared_items(title,assigned,item_date,start_time) values('Handed over','owner',$1,'14:00')", [day(3)]); expect((await q("select founder_proposal_answer($1,true) r", [r.id]))[0].r.with).toEqual(["Handed over", SECRET]);
    expect((await q("select founder_proposal_answer($1,true,'See you then','office','shared',true) r", [r.id]))[0].r.ok).toBe(true);
    const c = await seen(); expect(c.entries.map((e: any) => e.title)).toEqual(["Florist"]); expect(c.proposals[0]).toMatchObject({ status: "accepted", answer: "See you then" }); expect(JSON.stringify(c)).not.toMatch(/Zebra/);
    await as(owner); await expect(q("select founder_proposal_answer($1,false)", [r.id])).rejects.toThrow(/already answered/);
  });
  it("can be declined or withdrawn, and only the owner answers", async () => {
    const a = await ask(day(3), "10:00"), b = await ask(day(3), "11:00"); await expect(q("select founder_proposal_answer($1,true)", [a.id])).rejects.toThrow(/Owner access/); await q("select founder_proposal_withdraw($1)", [a.id]);
    await as(owner); await expect(q("select founder_proposal_answer($1,true)", [a.id])).rejects.toThrow(/withdrawn/); await q("select founder_proposal_answer($1,false,'Next week instead')", [b.id]); expect((await seen()).proposals.map((p: any) => p.status).sort()).toEqual(["declined", "withdrawn"]);
  });
  it("can ask to move something shared, but not something hidden, which looks the same as nothing", async () => {
    const h = await add(), s = await add({ visibility: "shared", item_date: day(5), title: "Printer visit" }); const no = await ask(day(4), "09:00", 30, h).catch((e) => e.message), none = await ask(day(4), "09:00", 30, id(77)).catch((e) => e.message); expect(no).toBe(none); expect(no).toMatch(/isn't shared/);
    const r = await ask(day(5), "14:30", 40, s); expect(r.ok).toBe(true); await as(owner); await q("select founder_proposal_answer($1,true) r", [r.id]); expect((await seen()).entries[0]).toMatchObject({ title: "Printer visit", start: 870 });
  });
  it("changes only a collaborative entry, checks the new time and keeps what it was", async () => {
    await add(); const c = await add({ visibility: "collab", item_date: day(5), title: "Shoot", note: null }), change = (at: string, d = day(5)) => q("select founder_calendar_change($1,'Shoot day','Bring props',$2,$3,40) r", [c, d, at]).then((r) => r[0].r);
    await as(assistant); expect((await change("09:00")).ok).toBe(true); expect(await change("14:20", day(3))).toEqual({ ok: false, why: "taken" }); expect((await seen()).entries[0]).toMatchObject({ title: "Shoot day", start: 540, day: day(5) });
    await as(owner); expect((await q("select detail from founder_log where about='calendar'"))[0].detail).toMatchObject({ title: "Shoot", start: "14:15:00" });
    await set(c, { visibility: "shared" }); await as(assistant); await expect(change("10:00")).rejects.toThrow(/isn't open for you/);
  });
  it("has no way round through the shared list", async () => {
    await as(assistant); await expect(q("insert into founder_shared_items(title,assigned,item_date,start_time) values('Meet','owner',$1,'14:20')", [day(3)])).rejects.toThrow(/from the Calendar/);
    await q("insert into founder_shared_items(title,assigned,item_date) values('Read this','owner',$1)", [day(3)]); await expect(q("update founder_shared_items set start_time='14:20' where title='Read this'")).rejects.toThrow(/from the Calendar/);
    await q("insert into founder_shared_items(title,assigned,item_date,start_time) values('Mine','assistant',$1,'14:20')", [day(3)]); await q("update founder_shared_items set assigned='owner' where title='Mine'"); expect((await q("select start_time,item_date::text from founder_shared_items where title='Mine'"))[0]).toEqual({ start_time: null, item_date: day(3) });
    await as(owner); await q("insert into founder_shared_items(title,assigned,item_date,start_time) values('From me','owner',$1,'09:00')", [day(3)]); expect(await ask(day(3), "09:10")).toEqual({ ok: false, why: "taken" });
  });
  it("shares chosen times without the calendar", async () => {
    await add(); await as(owner); await q("insert into founder_open_times(day,start_time,end_time,note) values($1,'13:00','16:00','Calls are best')", [day(3)]); const c = await seen(); expect(c.times).toMatchObject([{ day: day(3), start: 780, end: 960, note: "Calls are best" }]); expect(c.entries).toEqual([]);
    expect(await q("select * from founder_open_times")).toEqual([]); expect(await ask(day(3), "14:20")).toEqual({ ok: false, why: "taken" });
  });
});

describe("nothing private gets out", () => {
  it("in any table or any function the assistant can reach, in either sign-in", async () => {
    const i = await add(); await as(owner); await q("insert into founder_thoughts(words) values('Zebra worries')"); await ask(day(3), "14:20");
    await root("select 1"); const tables = await q("select tablename t from pg_tables where schemaname='public' and tablename like any(array['founder%','campaign%'])"), fns = await q(`select p.oid::regprocedure::text s, p.proname n, coalesce((select array_agg(format_type(t,null) order by o) from unnest(p.proargtypes) with ordinality u(t,o)),'{}') a from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.proname ~ '^_?(founder|campaign)' and p.prorettype <> 'trigger'::regtype and has_function_privilege('authenticated', p.oid, 'execute')`);
    expect(tables.length).toBeGreaterThan(20); expect(fns.length).toBeGreaterThan(25);
    const VALUE: Record<string, string[]> = { date: [`'${day(3)}'`], "time without time zone": ["'14:15'"], integer: ["30"], uuid: [`'${i}'`], text: ["'schedule'", "'chief'", "'calendar'"], boolean: ["true"], jsonb: ["'{}'"], "text[]": ["'{}'"] };
    let tried = 0;
    for (const view of [false, true]) for (const t of tables) { await as(view ? owner : assistant, view); const r = await q(`select * from ${t.t}`).catch((e) => e.message); if (view && t.t !== "founder_private_items" && t.t !== "founder_thoughts") continue; expect(JSON.stringify(r), t.t).not.toMatch(/Zebra|14:15|855/); }
    for (const f of fns) for (let v = 0; v < 3; v++) {
      await as(assistant); await db.exec("begin"); tried++;
      const r = await q(`select * from ${f.n}(${f.a.map((t: string) => (VALUE[t] ?? ["null"])[Math.min(v, (VALUE[t] ?? [""]).length - 1)] + "::" + t).join(",")})`).catch((e) => e.message); await db.exec("rollback");
      expect(JSON.stringify(r), f.s).not.toMatch(/Zebra|855|895|14:55/);
    }
    expect(tried).toBeGreaterThan(75);
  }, 30000);
  it("not even that something hidden changed", async () => {
    await root("update founder_calendar_tick set at='2020-01-01'"); const at = async () => { await as(assistant); return new Date((await q("select at from founder_calendar_tick"))[0].at).getUTCFullYear(); };
    const i = await add(); await set(i, { start_time: "16:00" }); await set(i, { removed_at: "2026-01-01" }); expect(await at()).toBe(2020);
    await set(i, { removed_at: null, visibility: "busy" }); expect(await at()).toBeGreaterThan(2020); await root("update founder_calendar_tick set at='2020-01-01'"); await set(i, { visibility: "private" }); expect(await at()).toBeGreaterThan(2020);
  });
  it("closes at once when access is paused", async () => {
    await add({ visibility: "shared" }); expect((await seen()).entries).toHaveLength(1); await as(owner); await q("select founder_set_assistant_status('suspended')"); await as(assistant); await expect(q("select founder_calendar(current_date,current_date)")).rejects.toThrow(/access required/); await expect(q("select founder_propose('A',null,current_date+1,'10:00',30)")).rejects.toThrow(/not opened/);
    await as(member); await expect(q("select founder_calendar(current_date,current_date)")).rejects.toThrow(/access required/);
  });
});
