// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const owner = id(1), assistant = id(2), desk = id(3), member = id(5), hash = (c: string) => c.repeat(64);
let db: PGlite;
const q = async (s: string, a: any[] = []) => (await db.query<any>(s, a)).rows;
const root = (s: string) => db.exec(`reset role; ${s}`);
const as = (user: string | null, view = false) => db.exec(`reset role; update test_auth set user_id=${user ? `'${user}'` : "null"}; select set_config('request.headers', '${view ? '{"x-founder-view":"assistant"}' : "{}"}', false); set role authenticated;`);
const service = () => db.exec("reset role; update test_auth set user_id=null; set role service_role;");
const status = async () => (await q("select founder_status() s"))[0].s;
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
  for (const f of ["0295_founder_dashboard", "0300_founder_agents", "0307_founder_ready_work", "0308_marketing_team", "0309_founders_office", "0310_founders_office_records", "0313_shared_steps", "0314_assistant_account", "0315_my_work"]) await db.exec(readFileSync(`drizzle/migrations/${f}.sql`, "utf8"));
  await root("grant usage on schema auth to service_role; grant select on auth.users, test_auth to service_role;");
}, 60000);
beforeEach(async () => {
  await root(`alter table founder_log disable trigger user;
    truncate founder_access, founder_invites, founder_private_items, founder_shared_items, founder_shared_messages, founder_shared_files, founder_log, founder_thoughts, founder_thought_parts, founder_agent_runs, campaign_plans, campaign_pieces, campaign_piece_versions, user_roles, profiles, events, private_events, storage.objects, auth.users;
    alter table founder_log enable trigger user; update founder_permissions set level = case module when 'calendar' then 'view' else 'work' end;
    insert into auth.users values('${owner}','owner@example.com',null),('${assistant}','new.person@example.com',null),('${desk}','desk@example.com',null),('${member}','member@example.com',null);
    insert into user_roles values('${owner}','super_admin'),('${desk}','front_desk');`);
  await as(owner); await q("select founder_claim_owner()");
});
afterAll(() => db?.close());

describe("the invitation", () => {
  it("lets in the invited person once, with no staff role", async () => {
    await join();
    await as(assistant);
    expect(await status()).toMatchObject({ side: "assistant", name: "New Person", suspended: false, can: { tasks: "work", calendar: "view" } });
    await root("select 1"); expect(await q("select * from user_roles where user_id=$1", [assistant])).toEqual([]);
    await service(); await expect(q("select founder_invite_accept($1,$2)", [hash("a"), member])).rejects.toThrow(/no longer open/);
  });
  it("refuses another email, a staff login, an expired link and a cancelled link", async () => {
    await as(owner); await invite();
    await service(); await expect(q("select founder_invite_accept($1,$2)", [hash("a"), member])).rejects.toThrow(/different email/);
    await root(`insert into user_roles values('${assistant}','front_desk')`); await service();
    await expect(q("select founder_invite_accept($1,$2)", [hash("a"), assistant])).rejects.toThrow(/staff login/);
    await root(`delete from user_roles where user_id='${assistant}'; update founder_invites set expires_at = now() - interval '1 minute'`); await service();
    await expect(q("select founder_invite_accept($1,$2)", [hash("a"), assistant])).rejects.toThrow(/no longer open/);
    expect((await q("select founder_invite_open($1) o", [hash("a")]))[0].o).toBeNull();
    await as(owner); await invite(hash("b")); await q("select founder_invite_revoke()");
    await service(); await expect(q("select founder_invite_accept($1,$2)", [hash("b"), assistant])).rejects.toThrow(/no longer open/);
  });
  it("sending again closes the first link", async () => {
    await as(owner); await invite(hash("a")); await invite(hash("b"));
    await service();
    expect((await q("select founder_invite_open($1) o", [hash("a")]))[0].o).toBeNull();
    expect((await q("select founder_invite_open($1) o", [hash("b")]))[0].o).toMatchObject({ email: "new.person@example.com", has_account: true });
  });
  it("won't invite a staff email, the owner, or a second assistant", async () => {
    await as(owner);
    await expect(invite(hash("a"), "Desk@example.com")).rejects.toThrow(/staff login/);
    await expect(invite(hash("a"), "owner@example.com")).rejects.toThrow(/other than yourself/);
    await join(); await as(owner); await expect(invite(hash("c"), "x@example.com")).rejects.toThrow(/already have an assistant/);
  });
  it("only the owner can invite or manage, and nobody signed in can accept or read links directly", async () => {
    await join();
    for (const u of [assistant, desk, member]) {
      await as(u);
      await expect(invite()).rejects.toThrow(/Owner access/);
      for (const c of ["founder_team()", "founder_invite_revoke()", "founder_set_permission('tasks','none')", "founder_set_assistant_status('active')"]) await expect(q(`select ${c}`), c).rejects.toThrow(/Owner access/);
      await expect(q("select founder_invite_accept($1,$2)", [hash("a"), u])).rejects.toThrow(/permission denied/);
      await expect(q("select * from founder_invites")).rejects.toThrow(/permission denied/);
      await expect(q("select * from founder_permissions")).rejects.toThrow(/permission denied/);
      await expect(q("insert into founder_access(user_id, side) values($1,'assistant')", [u])).rejects.toThrow(/permission denied/);
    }
    await as(assistant); expect(await q("select user_id, status from founder_access")).toEqual([{ user_id: assistant, status: "active" }]);
  });
});

describe("suspending and removing", () => {
  it("closes everything at once, and giving it back restores it", async () => {
    await join(); await as(owner); await q("insert into founder_shared_items(title) values('Shared')");
    await as(assistant); expect(await q("select title from founder_shared_items")).toHaveLength(1);
    await as(owner); await q("select founder_set_assistant_status('suspended')");
    await as(assistant);
    expect(await status()).toMatchObject({ side: null, suspended: true, can: null });
    expect(await q("select * from founder_shared_items")).toEqual([]);
    await expect(q("insert into founder_shared_items(title) values('x')")).rejects.toThrow(/row-level security/);
    await expect(q("select founder_club_days(current_date, current_date)")).rejects.toThrow(/access required/);
    await as(owner); await q("select founder_set_assistant_status('active')");
    await as(assistant); expect(await q("select title from founder_shared_items")).toHaveLength(1);
    await as(owner); await q("select founder_set_assistant_status('removed')");
    await as(assistant); expect(await status()).toMatchObject({ side: null, suspended: false });
    await as(owner); expect(await q("select title from founder_shared_items")).toHaveLength(1);
    expect((await q("select founder_team() t"))[0].t.history.map((h: any) => h.what)).toContain("access removed");
  });
});

describe("permissions", () => {
  const set = async (m: string, l: string) => { await as(owner); await q("select founder_set_permission($1,$2)", [m, l]); await as(assistant); };
  beforeEach(async () => {
    await join(); await as(owner);
    await q("insert into founder_shared_items(title, kind, assigned) values('Their task','task','assistant'),('Storm task','task','owner'),('Step','event','assistant'),('Note','note','owner')");
    await q("insert into founder_shared_messages(item_id, words) select id, 'hello' from founder_shared_items where title='Their task'");
  });
  it("hidden means hidden, for each part on its own", async () => {
    for (const [m, title] of [["tasks", "Their task"], ["shared", "Storm task"], ["events", "Step"], ["messages", "Note"]]) {
      await set(m, "none"); const seen = (await q("select title from founder_shared_items")).map((r) => r.title);
      expect(seen, m).not.toContain(title); expect(seen, m).toHaveLength(3); await set(m, "work");
    }
    await set("messages", "none"); expect(await q("select * from founder_shared_messages")).toEqual([]);
    await set("messages", "work"); await set("tasks", "none"); expect(await q("select * from founder_shared_messages")).toEqual([]);
  });
  it("seeing is not changing", async () => {
    await set("tasks", "view");
    expect(await q("select title from founder_shared_items where title='Their task'")).toHaveLength(1);
    expect(await q("update founder_shared_items set done_at=now() where title='Their task' returning id")).toEqual([]);
    await expect(q("insert into founder_shared_items(title) values('New')")).rejects.toThrow(/row-level security/);
    await set("messages", "view");
    expect(await q("select words from founder_shared_messages")).toHaveLength(1);
    await expect(q("insert into founder_shared_messages(item_id, words) select id, 'x' from founder_shared_items limit 1")).rejects.toThrow(/row-level security/);
  });
  it("marketing and agents follow the switches, and the owner is never limited", async () => {
    await as(owner); await q("insert into campaign_plans(brand, name) values('club','Winter'),('durant','Mine')");
    await as(assistant); expect((await q("select name from campaign_plans")).map((r) => r.name)).toEqual(["Winter"]);
    await q("select founder_agent_start('events','Help')");
    await set("marketing", "none"); expect(await q("select * from campaign_plans")).toEqual([]);
    await set("agents", "none"); expect(await q("select * from founder_agent_runs")).toEqual([]);
    await expect(q("select founder_agent_start('events','Help')")).rejects.toThrow(/not opened the agents/);
    await expect(q("select founder_look('events','events')")).rejects.toThrow(/not opened/);
    await as(owner); expect(await q("select * from campaign_plans")).toHaveLength(2);
  });
  it("money, payroll, HR and private thoughts have no switch", async () => {
    await as(owner);
    for (const m of ["revenue", "payroll", "finance", "hr", "thoughts", "settings"]) await expect(q("select founder_set_permission($1,'work')", [m]), m).rejects.toThrow(/never be opened/);
    await q("insert into founder_private_items(title) values('Private')"); await q("insert into founder_thoughts(words) values('Private')");
    await as(assistant);
    for (const t of ["founder_private_items", "founder_thoughts", "founder_settings", "founder_log", "founder_cases"]) expect(await q(`select * from ${t}`), t).toEqual([]);
    await expect(q("select founder_figures(30)")).rejects.toThrow(/Owner access/);
    for (const s of ["money", "revenue", "members", "payroll"]) await expect(q("select founder_look('chief',$1)", [s]), s).rejects.toThrow();
  });
  it("club days carry no guest names, counts or private titles", async () => {
    await root(`insert into events(id,title,starts_at,status,capacity) values('${id(40)}','Book club',now()+interval '2 days','published',40),('${id(41)}','Secret draft',now()+interval '2 days','draft',1); insert into private_events values('${id(42)}','Anna Smith birthday',current_date+3,'18:00','confirmed',30)`);
    await as(assistant); const d = (await q("select founder_club_days(current_date-1,current_date+10) d"))[0].d, text = JSON.stringify(d);
    expect(d.events.map((e: any) => e.title)).toEqual(["Book club"]); expect(d.private).toHaveLength(1); expect(text).not.toMatch(/Anna|guest|capacity/); expect(Object.keys(d.private[0]).sort()).toEqual(["day", "id", "start"]);
    await set("events", "none"); const e = (await q("select founder_club_days(current_date-1,current_date+10) d"))[0].d; expect(e.private).toEqual([]); expect(e.events).toHaveLength(1);
    await set("calendar", "none"); expect((await q("select founder_club_days(current_date-1,current_date+10) d"))[0].d).toEqual({ events: [], private: [] });
  });
});

describe("View as Assistant", () => {
  it("shows the owner exactly what the assistant gets, and can't change anything", async () => {
    await join(); await as(owner);
    await q("insert into founder_private_items(title) values('Private')"); await q("insert into founder_shared_items(title, assigned) values('Theirs','assistant'),('Mine','owner')"); await q("select founder_set_permission('shared','none')");
    await as(assistant); const theirs = await q("select title from founder_shared_items"); 
    await as(owner, true);
    expect(await status()).toMatchObject({ side: "assistant", viewing: true, name: "New Person" });
    expect(await q("select title from founder_shared_items")).toEqual(theirs); expect(await q("select * from founder_private_items")).toEqual([]);
    expect(await q("update founder_shared_items set title='x' returning id")).toEqual([]);
    await expect(q("insert into founder_shared_items(title) values('x')")).rejects.toThrow(/row-level security/);
    await expect(q("select founder_team()")).rejects.toThrow(/Owner access/);
    await as(owner); expect((await status()).side).toBe("owner");
  });
  it("the header gives nobody else anything", async () => {
    await as(member, true); expect((await status()).side).toBeNull(); await as(desk, true); expect((await status()).side).toBeNull();
  });
});

it("other uploads on the site still work", async () => { await as(member); await q("insert into storage.objects(bucket_id,name) values('avatars','me.png')"); await expect(q("insert into storage.objects(bucket_id,name) values('founder-shared','x')")).rejects.toThrow(/row-level security/); });

describe("My Work", () => {
  const today = async () => (await q("select (now() at time zone 'America/Detroit')::date::text d"))[0].d as string;
  const add = async (o: Record<string, unknown>) => { const k = Object.keys(o); return (await q(`insert into founder_shared_items(${k.join(",")}) values(${k.map((_, i) => `$${i + 1}`).join(",")}) returning id`, Object.values(o)))[0].id as string; };
  const one = async (i: string) => (await q("select *, item_date::text d from founder_shared_items where id=$1", [i]))[0];
  const next = async (i: string) => (await q("select *, item_date::text d, repeat_from::text f from founder_shared_items where repeat_of=$1", [i]))[0];
  const day = async (r: string, from: string, n: number, after: string) => (await q("select founder_next_day($1,$2,$3,$4)::text d", [r, from, n, after]))[0].d;

  it("finds the next day, through weekends, short months and the new year", async () => {
    await root("select 1");
    expect(await day("daily", "2026-12-31", 31, "2026-12-31")).toBe("2027-01-01");
    expect(await day("weekdays", "2027-01-01", 1, "2027-01-01")).toBe("2027-01-04");
    expect(await day("weekly", "2027-01-04", 4, "2027-01-04")).toBe("2027-01-11");
    expect(await day("weekly", "2027-01-04", 4, "2027-01-20")).toBe("2027-01-25");
    expect(await day("monthly", "2027-01-31", 31, "2027-01-31")).toBe("2027-02-28");
    expect(await day("monthly", "2027-02-28", 31, "2027-02-28")).toBe("2027-03-31");
    expect(await day("monthly", "2026-12-15", 15, "2027-01-20")).toBe("2027-02-15");
  });
  it("finishing writes one next round with fresh steps, and opening it again takes that back", async () => {
    await join(); await as(assistant); const t = await today();
    const i = await add({ title: "Water the plants", item_date: t, repeat: "weekly", steps: JSON.stringify([{ text: "Lobby", done: true }]) });
    await q("update founder_shared_items set done_at=now() where id=$1", [i]);
    const n = await next(i); expect(n).toMatchObject({ title: "Water the plants", repeat: "weekly", stage: "accepted", done_at: null, created_by: "assistant", steps: [{ text: "Lobby", done: false }] }); expect(Date.parse(n.d) - Date.parse(t)).toBe(7 * 864e5);
    await q("update founder_shared_items set done_at=null where id=$1", [i]); expect(await next(i)).toBeUndefined();
    await q("update founder_shared_items set done_at=now() where id=$1", [i]); const m = await next(i);
    await q("insert into founder_shared_messages(item_id, words) values($1,'Started')", [m.id]);
    await q("update founder_shared_items set done_at=null where id=$1", [i]); expect((await next(i)).id).toBe(m.id);
    await q("update founder_shared_items set done_at=now() where id=$1", [i]); expect(await q("select id from founder_shared_items")).toHaveLength(2);
  });
  it("keeps the owner's terms on every round, and only the owner can stop it", async () => {
    await join(); await as(owner); const t = await today(), i = await add({ title: "Weekly report", item_date: t, repeat: "weekly", needs_review: true });
    await as(assistant);
    await expect(q("update founder_shared_items set repeat=null where id=$1", [i])).rejects.toThrow(/how this repeats/);
    const own = await (async () => { await as(owner); const k = await add({ title: "Once", item_date: t }); await as(assistant); return k; })();
    await q("update founder_shared_items set repeat='daily' where id=$1", [own]); expect((await one(own)).repeat_by).toBe("assistant"); await q("update founder_shared_items set repeat=null where id=$1", [own]); expect((await one(own)).repeat_by).toBeNull();
    await as(owner); await q("update founder_shared_items set removed_at=now() where id=$1", [own]); await as(assistant);
    await q("update founder_shared_items set done_at=now() where id=$1", [i]);
    expect((await one(i)).stage).toBe("review"); expect(await next(i)).toMatchObject({ needs_review: true, created_by: "owner", repeat_by: "owner" });
    await as(owner); await q("update founder_shared_items set stage='done' where id=$1", [i]); expect(await q("select id from founder_shared_items where removed_at is null")).toHaveLength(2);
  });
  it("moving one round leaves the pattern alone, and a repeat needs a day", async () => {
    await join(); await as(assistant); const t = await today(), i = await add({ title: "Weekly", item_date: t, repeat: "weekly" });
    await q("update founder_shared_items set item_date=item_date+2 where id=$1", [i]); await q("update founder_shared_items set done_at=now() where id=$1", [i]);
    const n = await next(i); expect(Date.parse(n.d) - Date.parse(t)).toBe(7 * 864e5); expect(n.f).toBe(n.d);
    await expect(add({ title: "x", repeat: "daily" })).rejects.toThrow(/Pick a day/);
    await expect(q("update founder_shared_items set item_date=null where id=$1", [n.id])).rejects.toThrow(/Pick a day/);
  });
  it("work taken back or removed stops repeating", async () => {
    await join(); await as(owner); const t = await today();
    for (const c of ["revoked_at", "removed_at"]) { const i = await add({ title: c, item_date: t, repeat: "daily" }); await q(`update founder_shared_items set ${c}=now() where id=$1`, [i]); await q("update founder_shared_items set done_at=now() where id=$1", [i]); expect(await next(i), c).toBeUndefined(); }
  });
  it("nobody can forge a next round", async () => {
    await join(); await as(owner); const i = await add({ title: "Real" }); await as(assistant);
    const j = await add({ title: "Forged", repeat_of: i, created_by: "owner" }); expect(await one(j)).toMatchObject({ repeat_of: null, created_by: "assistant" });
  });
  it("an offer changes hands only on the owner's yes", async () => {
    await join(); await as(owner); const i = await add({ title: "Book the florist", assigned: "owner" });
    await as(assistant);
    await expect(q("update founder_shared_items set assigned='assistant' where id=$1", [i])).rejects.toThrow(/Offer to take this over/);
    await expect(q("update founder_shared_items set offer='yes' where id=$1", [i])).rejects.toThrow(/Only the owner can answer/);
    await q("update founder_shared_items set offer='open', offer_words='I will call at 9' where id=$1", [i]);
    await expect(q("update founder_shared_items set offer='yes' where id=$1", [i])).rejects.toThrow(/Only the owner can answer/);
    await expect(q("update founder_shared_items set offer_reply='yes from me' where id=$1", [i])).rejects.toThrow(/Only the owner can answer/);
    await as(owner); expect((await one(i)).assigned).toBe("owner"); await q("update founder_shared_items set offer='yes' where id=$1", [i]);
    await as(assistant); expect(await one(i)).toMatchObject({ assigned: "assistant", stage: "accepted", offer: "yes" });
    await as(owner); await q("update founder_shared_items set assigned='owner' where id=$1", [i]); await as(assistant); expect((await one(i)).offer).toBeNull();
    await q("update founder_shared_items set offer='open', offer_words='Again' where id=$1", [i]); expect((await one(i)).offer).toBe("open");
  });
  it("offers can be declined, made again and withdrawn, and a late yes to a withdrawn offer fails", async () => {
    await join(); await as(owner); const i = await add({ title: "T", assigned: "owner" }), offer = () => q("update founder_shared_items set offer='open', offer_words='Me' where id=$1", [i]);
    await as(assistant); await offer(); await as(owner); await q("update founder_shared_items set offer='no', offer_reply='Next month' where id=$1", [i]);
    await as(assistant); expect((await one(i)).offer_reply).toBe("Next month"); await offer(); expect((await one(i)).offer_reply).toBeNull();
    await q("update founder_shared_items set offer=null where id=$1", [i]); await as(owner);
    await expect(q("update founder_shared_items set offer='yes' where id=$1", [i])).rejects.toThrow(/withdrawn/);
  });
  it("reply-only work, finished work and hidden work can't be offered on", async () => {
    await join(); await as(owner); const reply = await add({ title: "R", assigned: "owner", access: "reply" }), done = await add({ title: "D", assigned: "owner", done_at: new Date().toISOString() }), open = await add({ title: "O", assigned: "owner" });
    await as(assistant); const ask = (i: string) => q("update founder_shared_items set offer='open', offer_words='Me' where id=$1 returning id", [i]);
    await expect(ask(reply)).rejects.toThrow(/reply only/); await expect(ask(done)).rejects.toThrow(/taken over/);
    await as(owner); await q("select founder_set_permission('shared','view')"); await as(assistant); expect(await ask(open)).toEqual([]);
    await as(owner, true); expect(await ask(open)).toEqual([]);
  });
});
