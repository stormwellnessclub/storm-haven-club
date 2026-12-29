// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const owner = id(1), helper = id(2), admin = id(4), client = id(5), teacher = id(10), other = id(11), type = id(20), sched = id(21), full = id(30);
let db: PGlite;
const q = async (s: string, a: any[] = []) => (await db.query<any>(s, a)).rows;
const as = (user: string | null, role = "authenticated") => db.exec(`reset role; update test_auth set user_id=${user ? `'${user}'` : "null"}; set role ${role};`);
const root = (s: string) => db.exec(`reset role; ${s}`);
const checks = async () => { await as(owner); return (await q("select founder_run_checks() r"))[0].r; };
const cases = async () => q("select * from founder_cases order by rank desc, key");

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create schema storage; create table auth.users(id uuid primary key, email text, last_sign_in_at timestamptz); create publication supabase_realtime;
    grant usage on schema auth, storage to anon, authenticated;
    create type app_role as enum('super_admin','admin','manager','front_desk');
    create table test_auth(user_id uuid); insert into test_auth values(null);
    create function auth.uid() returns uuid language sql security definer as $$select user_id from public.test_auth$$;
    create table storage.buckets(id text primary key, name text, public boolean);
    create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text); alter table storage.objects enable row level security; grant select, insert on storage.objects to authenticated;
    create table user_roles(user_id uuid, role app_role);
    create table profiles(user_id uuid, first_name text, last_name text, merged_into_user_id uuid);
    create function has_any_role(uuid, app_role[]) returns boolean language sql security definer as $$select exists(select 1 from public.user_roles where user_id=$1 and role=any($2))$$;
    create table instructors(id uuid primary key, user_id uuid, first_name text, last_name text, is_active boolean default true);
    create table class_types(id uuid primary key, name text);
    create table class_schedules(id uuid primary key, is_active boolean default true, effective_until date);
    create table class_sessions(id uuid primary key default gen_random_uuid(), class_type_id uuid, schedule_id uuid, instructor_id uuid, session_date date, start_time time, end_time time, current_enrollment int default 0, max_capacity int default 12, room text, is_cancelled boolean default false, is_hidden boolean default false, is_invite_only boolean default false);
    create table class_bookings(id uuid default gen_random_uuid(), session_id uuid, user_id uuid, status text);
    create table class_waitlist(id uuid default gen_random_uuid(), session_id uuid, user_id uuid, status text);
    create table pt_appointments(id uuid default gen_random_uuid(), user_id uuid, instructor_id uuid, starts_at timestamptz, duration_minutes int default 60, format text default 'one_on_one', status text default 'scheduled', is_waitlist boolean default false);
    create table spa_appointments(id uuid default gen_random_uuid(), user_id uuid, service_name text, service_category text, appointment_date date, appointment_time time, duration_minutes int, status text, completed_at timestamptz);
    create table staff_shifts(id uuid default gen_random_uuid(), user_id uuid, person_name text, person_ref text, department text, position text, shift_date date, start_time time, end_time time, status text default 'scheduled', published_at timestamptz);
    create table staff_shift_clocks(id uuid primary key default gen_random_uuid(), staff_user_id uuid, clock_in_at timestamptz, clock_out_at timestamptz, auto_closed boolean default false, admin_adjusted boolean default false);
    create table cafe_orders(id uuid default gen_random_uuid(), created_at timestamptz, status text);
    create table revenue_ledger(business_date date, area text, net_cents int);
    create table revenue_ledger_sync_state(last_success_at timestamptz);
    create table check_ins(id uuid default gen_random_uuid(), checked_in_at timestamptz);
    create table events(id uuid, title text, starts_at timestamptz, capacity int, members_only boolean, status text, slug text, duration_minutes int, venue text, round_key text);
    create table private_events(id uuid, title text, event_date date, start_time time, stage text, guest_count int);
    create table marketing_campaigns(id uuid primary key default gen_random_uuid(), name text, event_tag text, send_email boolean, send_sms boolean, status text default 'draft', subject text, blocks jsonb, sms_body text, scheduled_at timestamptz, created_by uuid);
    alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  for (const f of ["0295_founder_dashboard", "0300_founder_agents", "0307_founder_ready_work", "0308_marketing_team", "0309_founders_office", "0310_founders_office_records", "0313_shared_steps", "0314_assistant_account", "0315_my_work"]) await db.exec(readFileSync(`drizzle/migrations/${f}.sql`, "utf8"));
}, 60000);

beforeEach(async () => {
  await root(`alter table founder_log disable trigger user; alter table founder_approvals disable trigger user; alter table campaign_piece_versions disable trigger user;
    truncate founder_access, founder_private_items, founder_shared_items, founder_shared_messages, founder_shared_files, founder_cases, founder_approvals, founder_log, founder_thoughts, founder_thought_parts, founder_memory, founder_agent_runs, campaign_plans, campaign_pieces, campaign_piece_versions, marketing_campaigns,
      user_roles, profiles, instructors, class_types, class_schedules, class_sessions, class_bookings, class_waitlist, pt_appointments, spa_appointments, staff_shifts, staff_shift_clocks, cafe_orders, storage.objects;
    alter table founder_log enable trigger user; alter table founder_approvals enable trigger user; alter table campaign_piece_versions enable trigger user;
    update founder_settings set paused = false, jobs_a_day = 40, instructor_id = null;
    insert into user_roles values('${owner}','super_admin'),('${admin}','admin');
    insert into profiles values('${owner}','Own','Er',null),('${helper}','Help','Er',null),('${client}','Clea','Client',null);
    insert into instructors values('${teacher}','${owner}','Own','Er'),('${other}',null,'Other','Teacher');
    insert into class_types values('${type}','Reformer'); insert into class_schedules values('${sched}',true,null);
    insert into class_sessions(id,class_type_id,schedule_id,instructor_id,session_date,start_time,end_time,current_enrollment,room) values('${full}','${type}','${sched}','${teacher}',(now() at time zone 'America/Detroit')::date+3,'09:00','09:50',12,'Studio');`);
  await as(owner);
  await q("select founder_claim_owner()");
  await root(`insert into founder_access(user_id, side) values('${helper}','assistant')`); await as(owner);
});
afterAll(() => db?.close());
const wait = (n: number) => root(Array.from({ length: n }, (_, i) => `insert into class_waitlist(session_id,user_id,status) values('${full}','${id(60 + i)}','waiting');`).join(""));

describe("the owner's schedule", () => {
  const read = async () => { await as(owner); return q("select id, source, title, who, start_min, end_min from founder_my_schedule((now() at time zone 'America/Detroit')::date, (now() at time zone 'America/Detroit')::date + 10)"); };
  it("shows classes taught, and drops one the moment someone else covers it", async () => {
    expect(await read()).toMatchObject([{ id: `class:${full}`, source: "teaching", start_min: 540, end_min: 590 }]);
    await root(`update class_sessions set instructor_id='${other}'`);
    expect(await read()).toEqual([]);
  });
  it("moving a client updates one entry, and cancelling leaves the time open", async () => {
    await root(`delete from class_sessions; insert into pt_appointments(id,user_id,instructor_id,starts_at) values('${id(40)}','${client}','${teacher}', (((now() at time zone 'America/Detroit')::date+2) + time '08:00') at time zone 'America/Detroit')`);
    expect(await read()).toMatchObject([{ id: `pt:${id(40)}`, source: "client", who: "Clea Client", start_min: 480 }]);
    await root("update pt_appointments set starts_at = starts_at + interval '2 hours'");
    const moved = await read(); expect(moved).toHaveLength(1); expect(moved[0].start_min).toBe(600);
    await root("update pt_appointments set status='cancelled'");
    expect(await read()).toEqual([]);
  });
  it("keeps clock times true across the daylight saving change", async () => {
    await root(`insert into pt_appointments(user_id,instructor_id,starts_at) values('${client}','${teacher}','2027-03-13 13:00+00'),('${client}','${teacher}','2027-03-15 12:00+00')`);
    await as(owner);
    expect((await q("select start_min from founder_my_schedule('2027-03-12','2027-03-16')")).map((x) => x.start_min)).toEqual([480, 480]);
  });
  it("private times stay hidden from the assistant, even as busy blocks", async () => {
    await as(helper);
    await expect(q("select * from founder_my_schedule(current_date, current_date + 7)")).rejects.toThrow(/Owner access/);
    const busy = await q("select * from founder_owner_busy(current_date - 1, current_date + 10)");
    expect(busy).toEqual([]);
  });
});

describe("thoughts stay private and keep their history", () => {
  it("keeps the original, records each edit and hides everything from the assistant", async () => {
    const [t] = await q("insert into founder_thoughts(words) values('call the florist and rest on Thursday') returning id");
    const [p] = await q("insert into founder_thought_parts(thought_id, words) values($1,'call the florist') returning id", [t.id]);
    await q("update founder_thought_parts set words='call the florist about May' where id=$1", [p.id]);
    expect((await q("select earlier from founder_thought_parts"))[0].earlier[0].words).toBe("call the florist");
    await expect(q("update founder_thoughts set words='x'")).rejects.toThrow(/permission denied/);
    for (const u of [helper, admin]) { await as(u); expect(await q("select * from founder_thoughts")).toEqual([]); expect(await q("select * from founder_thought_parts")).toEqual([]); }
  });
});

describe("sharing with the assistant", () => {
  const share = async (o = "") => { await as(owner); return (await q(`insert into founder_shared_items(title${o ? "," + o.split("=")[0] : ""}) values('Check seating'${o ? "," + o.split("=")[1] : ""}) returning id`))[0].id; };
  it("both can talk, and each side is recorded by the database", async () => {
    const i = await share();
    await as(helper); await q("insert into founder_shared_messages(item_id, words) values($1,'On it')", [i]);
    await expect(q("insert into founder_shared_messages(item_id, side, words) values($1,'owner','forged')", [i])).rejects.toThrow(/permission denied/);
    await as(owner); expect((await q("select side, words from founder_shared_messages"))).toEqual([{ side: "assistant", words: "On it" }]);
  });
  it("taking it back closes the item, messages and files at once", async () => {
    const i = await share();
    await q("insert into founder_shared_messages(item_id, words) values($1,'Private detail')", [i]);
    await q("insert into founder_shared_files(item_id,name,path,bytes) values($1,'plan.pdf',$2,10)", [i, `${i}/plan.pdf`]);
    await q("insert into storage.objects(bucket_id,name) values('founder-shared',$1)", [`${i}/plan.pdf`]);
    await as(helper);
    for (const t of ["founder_shared_items", "founder_shared_messages", "founder_shared_files", "storage.objects"]) expect(await q(`select 1 from ${t}`), t).toHaveLength(1);
    await as(owner); await q("update founder_shared_items set revoked_at=now() where id=$1", [i]);
    await as(helper);
    for (const t of ["founder_shared_items", "founder_shared_messages", "founder_shared_files", "storage.objects"]) expect(await q(`select 1 from ${t}`), t).toHaveLength(0);
    await expect(q("insert into founder_shared_messages(item_id, words) values($1,'still here')", [i])).rejects.toThrow(/row-level security/);
    await expect(q("insert into storage.objects(bucket_id,name) values('founder-shared',$1)", [`${i}/x`])).rejects.toThrow(/row-level security/);
  });
  it("finished work the owner asked to see comes back first, and can be returned", async () => {
    const i = await share("needs_review=true");
    await as(helper); await q("update founder_shared_items set stage='accepted' where id=$1", [i]);
    await q("update founder_shared_items set done_at=now() where id=$1", [i]);
    expect((await q("select stage, done_at from founder_shared_items"))[0]).toEqual({ stage: "review", done_at: null });
    await as(owner); await q("update founder_shared_items set stage='returned' where id=$1", [i]);
    await as(helper); await q("update founder_shared_items set stage='review' where id=$1", [i]);
    await as(owner); await q("update founder_shared_items set stage='done' where id=$1", [i]);
    expect((await q("select stage, done_by, done_at is not null d from founder_shared_items"))[0]).toEqual({ stage: "done", done_by: "owner", d: true });
  });
  it("the assistant can't widen access, and a reply-only item can't be changed", async () => {
    const i = await share("access='reply'"), own = await share();
    await as(helper);
    await expect(q("update founder_shared_items set access='own' where id=$1", [i])).rejects.toThrow(/Only the owner/);
    await expect(q("update founder_shared_items set done_at=now() where id=$1", [i])).rejects.toThrow(/reply only/);
    await expect(q("update founder_shared_items set removed_at=now() where id=$1", [own])).rejects.toThrow(/Only the owner/);
    await q("update founder_shared_items set done_at=now() where id=$1", [own]);
    expect((await q("select stage from founder_shared_items where id=$1", [own]))[0].stage).toBe("done");
  });
  it("the record of what happened can't be changed by anyone", async () => {
    await share();
    await expect(q("update founder_log set what='x'")).rejects.toThrow();
    await db.exec("reset role"); await expect(q("delete from founder_log")).rejects.toThrow(/only be added to/);
    await as(helper); expect(await q("select * from founder_log")).toEqual([]);
  });
});

describe("finding work before being asked", () => {
  it("finds a full class with people waiting, once, and says what it doesn't know", async () => {
    await wait(4); await root(`insert into class_waitlist(session_id,user_id,status) values('${full}','${id(60)}','waiting')`);
    expect((await checks()).found).toBe(1); await checks();
    const l = await cases();
    expect(l).toHaveLength(1); expect(l[0].title).toMatch(/full with 4 waiting/); expect(l[0].version).toBe(1); expect(l[0].unknowns[0]).toMatch(/free to teach/); expect(l[0].proposal).toMatch(/Hold off on posting/);
  });
  it("offers open places nearby before suggesting another class", async () => {
    await wait(3); await root(`insert into class_sessions(class_type_id,session_date,start_time,end_time,current_enrollment,room) values('${type}',(now() at time zone 'America/Detroit')::date+4,'10:00','10:50',5,'Studio')`);
    await checks();
    const [c] = await cases(); expect(c.options.map((o: any) => o.key)).toEqual(["offer", "second"]); expect(c.proposal).toMatch(/7 open/);
  });
  it("a yes makes one shared task with exactly those words, and only once", async () => {
    await wait(3); await checks(); const [c] = await cases();
    const [{ i }] = await q("select founder_answer($1,$2,'yes','Please check who can teach.') i", [c.id, c.version]);
    await expect(q("select founder_answer($1,$2,'yes','again')", [c.id, c.version])).rejects.toThrow(/already answered/);
    await as(helper); const items = await q("select id, note, needs_review from founder_shared_items"); expect(items).toEqual([{ id: i, note: "Please check who can teach.", needs_review: true }]);
    expect(await q("select * from founder_cases")).toEqual([]);
    await as(owner); expect((await q("select changed, words from founder_approvals"))[0]).toEqual({ changed: true, words: "Please check who can teach." });
    await checks(); expect((await cases())[0].state).toBe("following");
    await q("update founder_shared_items set stage='done'"); await root("delete from class_waitlist"); await checks();
    expect((await cases())[0]).toMatchObject({ state: "verified", result: expect.stringMatching(/no longer shows/) });
  });
  it("an answer to an old version is refused when the facts change", async () => {
    await wait(3); await checks(); const [c] = await cases();
    await root(`insert into class_waitlist(session_id,user_id,status) values('${full}','${id(90)}','waiting')`); await checks();
    await expect(q("select founder_answer($1,$2,'yes','x')", [c.id, c.version])).rejects.toThrow(/facts changed/);
  });
  it("closes what settled by itself, and respects no and later", async () => {
    await wait(3); await checks(); const [c] = await cases();
    await q("select founder_answer($1,$2,'later','',null,(now() at time zone 'America/Detroit')::date + 1)", [c.id, c.version]); await checks();
    expect((await cases())[0].state).toBe("later");
    await root("update founder_cases set state='ready'; delete from class_waitlist"); await checks();
    expect((await cases())[0].state).toBe("gone");
  });
  it("taking the work back reopens the case", async () => {
    await wait(3); await checks(); const [c] = await cases();
    await q("select founder_answer($1,$2,'yes','Check')", [c.id, c.version]);
    await q("update founder_shared_items set revoked_at=now()");
    expect((await cases())[0]).toMatchObject({ state: "ready", version: 2 });
  });
  it("finds quiet classes, missing clock-outs, open shifts and stalled work", async () => {
    await root(`${[7, 14, 21, 28].map((n) => `insert into class_sessions(class_type_id,schedule_id,session_date,start_time,end_time,current_enrollment) values('${type}','${sched}',(now() at time zone 'America/Detroit')::date-${n},'18:00','18:50',2);`).join("")}
      insert into staff_shift_clocks(staff_user_id,clock_in_at) values('${helper}',now()-interval '20 hours');
      insert into staff_shifts(department,shift_date,start_time,end_time,published_at) values('front_desk',(now() at time zone 'America/Detroit')::date+1,'06:00','12:00',now());`);
    await as(owner); await q("insert into founder_shared_items(title,item_date) values('Order towels', current_date-6)");
    await checks(); const l = await cases();
    expect(l.map((c) => c.finder).sort()).toEqual(["class-quiet", "clock", "handoff-late", "shift-open"]);
    const late = l.find((c) => c.finder === "handoff-late"); await q("select founder_answer($1,$2,'yes',$3)", [late.id, late.version, late.proposal]);
    await as(helper); expect((await q("select side from founder_shared_messages"))).toEqual([{ side: "owner" }]);
  });
  it("nobody else can run it, read it or answer it, and pausing stops it", async () => {
    for (const u of [helper, admin]) { await as(u); await expect(q("select founder_run_checks()")).rejects.toThrow(/Owner access/); await expect(q("select founder_answer($1,1,'yes','x')", [id(1)])).rejects.toThrow(/Owner access/); await expect(q("select founder_figures(28)")).rejects.toThrow(/Owner access/); }
    await as(null, "anon"); await expect(q("select founder_run_checks()")).rejects.toThrow(/permission denied/);
    await as(owner); await q("update founder_settings set paused=true"); expect((await q("select founder_run_checks() r"))[0].r).toEqual({ paused: true });
    await expect(q("select founder_agent_start('chief','hi')")).rejects.toThrow(/paused/);
  });
});

describe("agents and what they may open", () => {
  it("a new agent is one row, and works straight away", async () => {
    await root("insert into founder_agents(key,name,department,sources) values('retail','Shop','operations','{cafe}')");
    await as(owner); await q("select founder_agent_start('retail','What sold?')");
    expect((await q("select founder_look('retail','cafe') r"))[0].r.rows).toHaveLength(21);
    await expect(q("select founder_look('retail','money')")).rejects.toThrow(/can't open/);
    await root("delete from founder_agent_runs; delete from founder_agents where key='retail'");
  });
  it("every source each agent lists really answers", async () => {
    await as(owner);
    for (const a of await q("select key, sources from founder_agents")) for (const s of a.sources) expect(Array.isArray((await q("select founder_look($1,$2) r", [a.key, s]))[0].r.rows), `${a.key} ${s}`).toBe(true);
  });
  it("the assistant's chief of staff can't open the owner's records", async () => {
    await as(helper);
    for (const s of ["schedule", "money", "cases", "shifts"]) await expect(q("select founder_look('chief',$1)", [s])).rejects.toThrow(/owner only/);
    await expect(q("select founder_look('finance','money')")).rejects.toThrow(/can't open/);
    expect((await q("select key from founder_agents")).map((x) => x.key)).not.toContain("finance");
  });
});

describe("campaigns", () => {
  const piece = async (brand = "club", channel = "email") => { await as(owner); const [p] = await q("insert into campaign_plans(name,brand) values('January',$1) returning id", [brand]); return (await q("insert into campaign_pieces(plan_id,channel,title,words) values($1,$2,'Hello','Come in from the cold.') returning id, version", [p.id, channel]))[0]; };
  it("a yes belongs to the exact words, and editing ends it", async () => {
    const p = await piece();
    await expect(q("select campaign_to_studio($1,1)", [p.id])).rejects.toThrow(/Approve these exact words/);
    await q("update campaign_pieces set approved_version=1 where id=$1", [p.id]);
    await q("update campaign_pieces set words='Come in.' where id=$1", [p.id]);
    expect((await q("select version, approved_version from campaign_pieces"))[0]).toEqual({ version: 2, approved_version: null });
    await expect(q("update campaign_pieces set approved_version=1 where id=$1", [p.id])).rejects.toThrow(/words changed/);
    expect((await q("select words from campaign_piece_versions order by version")).map((x) => x.words)).toEqual(["Come in from the cold.", "Come in."]);
  });
  it("goes to Campaign Studio once, as a draft that isn't scheduled", async () => {
    const p = await piece(); await q("update campaign_pieces set approved_version=1 where id=$1", [p.id]);
    const [a] = await q("select campaign_to_studio($1,1) i", [p.id]), [b] = await q("select campaign_to_studio($1,1) i", [p.id]); expect(a.i).toBe(b.i);
    await db.exec("reset role"); expect(await q("select status, scheduled_at, subject from marketing_campaigns")).toEqual([{ status: "draft", scheduled_at: null, subject: "Hello" }]);
  });
  it("the assistant can write for the club but can't approve, and never sees Storm Durant", async () => {
    const p = await piece(), d = await piece("durant", "reel");
    await as(helper);
    expect((await q("select id from campaign_pieces")).map((x) => x.id)).toEqual([p.id]);
    await expect(q("update campaign_pieces set approved_version=1 where id=$1", [p.id])).rejects.toThrow(/Only the owner approves/);
    await expect(q("update campaign_pieces set done_at=now() where id=$1", [p.id])).rejects.toThrow(/owner's yes/);
    expect(await q("select * from campaign_piece_versions where piece_id=$1", [d.id])).toEqual([]);
    await as(admin); expect(await q("select * from campaign_plans")).toEqual([]);
  });
});

describe("steps and follow-ups on shared work", () => {
  it("lets the assistant keep steps and a follow-up time on their own work, and the owner sees the same row", async () => {
    await as(owner); const i = (await q("insert into founder_shared_items(title) values('Confirm the lounge') returning id"))[0].id;
    await as(helper); await q("update founder_shared_items set steps=$2::jsonb, follow_up_at='2026-12-30T15:00:00Z' where id=$1", [i, JSON.stringify([{ text: "Count the chairs", done: true }])]);
    await as(owner); const r = (await q("select steps, follow_up_at from founder_shared_items where id=$1", [i]))[0];
    expect(r.steps).toEqual([{ text: "Count the chairs", done: true }]); expect(r.follow_up_at).not.toBeNull();
  });
  it("keeps work shared for a reply closed to both, and refuses steps that are not a list", async () => {
    await as(owner); const i = (await q("insert into founder_shared_items(title, access) values('Read this','reply') returning id"))[0].id, own = (await q("insert into founder_shared_items(title) values('Do this') returning id"))[0].id;
    await as(helper);
    await expect(q("update founder_shared_items set steps='[]'::jsonb where id=$1", [i])).rejects.toThrow(/reply only/);
    await expect(q("update founder_shared_items set follow_up_at=now() where id=$1", [i])).rejects.toThrow(/reply only/);
    await expect(q("update founder_shared_items set steps='{}'::jsonb where id=$1", [own])).rejects.toThrow();
  });
  it("lets the assistant send an idea straight to review, and only the owner sends it back", async () => {
    await as(helper); const i = (await q("insert into founder_shared_items(title, stage) values('Idea: Sunday','review') returning id"))[0].id;
    await expect(q("update founder_shared_items set stage='returned' where id=$1", [i])).rejects.toThrow(/Only the owner/);
    await as(owner); await q("update founder_shared_items set stage='returned' where id=$1", [i]);
    await as(helper); expect((await q("select stage from founder_shared_items where id=$1", [i]))[0].stage).toBe("returned");
  });
  it("shows nothing to someone who is neither", async () => { await as(client); expect(await q("select * from founder_shared_items")).toHaveLength(0); });
});
