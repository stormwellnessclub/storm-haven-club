// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { MARKETING_KEYS } from "../../supabase/functions/founder-agent/marketing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const owner = id(1), ray = id(2), otherSuper = id(3), admin = id(4), member = id(5);
let db: PGlite;
const q = async (s: string, a: any[] = []) => (await db.query<any>(s, a)).rows;
const as = (user: string | null, role = "authenticated") =>
  db.exec(`reset role; update test_auth set user_id=${user ? `'${user}'` : "null"}; set role ${role};`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create publication supabase_realtime;
    grant usage on schema auth to anon, authenticated;
    create type app_role as enum('super_admin','admin','manager','front_desk');
    create table test_auth(user_id uuid); insert into test_auth values(null);
    create function auth.uid() returns uuid language sql security definer as $$select user_id from public.test_auth$$;
    create table user_roles(user_id uuid, role app_role);
    create table profiles(user_id uuid, first_name text, last_name text, merged_into_user_id uuid);
    create function has_any_role(uuid, app_role[]) returns boolean language sql security definer as $$select exists(select 1 from public.user_roles where user_id=$1 and role=any($2))$$;
    alter default privileges in schema public grant all on tables to anon, authenticated;`);
  await db.exec(readFileSync("drizzle/migrations/0295_founder_dashboard.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0300_founder_agents.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0305_marketing_team.sql", "utf8"));
}, 30000);
beforeEach(async () => {
  await db.exec(`reset role; truncate founder_agent_runs, founder_access, founder_private_items, founder_shared_items, user_roles, profiles;
    insert into user_roles values('${owner}','super_admin'),('${ray}','front_desk'),('${otherSuper}','super_admin'),('${admin}','admin');
    insert into profiles values('${owner}','Own','Er',null),('${ray}','Ray','Test',null),('${otherSuper}','Other','Super',null),('${admin}','Ad','Min',null),('${member}','Mem','Ber',null);`);
  await as(owner);
  await q("select founder_claim_owner()");
  await q("select founder_set_assistant($1)", [ray]);
});
afterAll(() => db?.close());

const start = async (agent: string, ask = "Plan my day") => (await q("select founder_agent_start($1,$2) id", [agent, ask]))[0].id as string;
describe("the agents' work", () => {
  it("each side starts only its own agents and sees only its own work", async () => {
    const mine = await start("brand", "Private plan");
    await as(ray);
    await expect(start("brand")).rejects.toThrow(/only for the owner/);
    await expect(start("operations")).rejects.toThrow(/only for the owner/);
    await start("events");
    expect((await q("select agent from founder_agent_runs")).map((r) => r.agent)).toEqual(["events"]);
    expect(await q("update founder_agent_runs set taken='{1}' where id=$1 returning id", [mine])).toEqual([]);
    await as(owner);
    expect((await q("select agent from founder_agent_runs")).map((r) => r.agent)).toEqual(["brand"]);
  });
  it("both sides can use every marketing specialist, and nobody else can", async () => {
    for (const u of [owner, ray]) { await as(u); for (const k of MARKETING_KEYS) await start(k); }
    await as(admin); await expect(start("reels")).rejects.toThrow(/access required/);
    await as(null, "anon"); await expect(start("reels")).rejects.toThrow(/permission denied/);
  });
  it("other staff, members and visitors get nothing", async () => {
    await start("chief");
    for (const u of [admin, otherSuper, member]) { await as(u); await expect(start("chief")).rejects.toThrow(/access required/); expect(await q("select * from founder_agent_runs")).toEqual([]); }
    await as(null, "anon");
    await expect(start("chief")).rejects.toThrow(/permission denied/); await expect(q("select * from founder_agent_runs")).rejects.toThrow(/permission denied/);
  });
  it("nobody can write an answer or skip the counter from the page", async () => {
    const id = await start("chief");
    await expect(q("update founder_agent_runs set result='{}' where id=$1", [id])).rejects.toThrow(/permission denied/);
    await expect(q("update founder_agent_runs set status='failed' where id=$1", [id])).rejects.toThrow(/permission denied/);
    await expect(q("insert into founder_agent_runs(side,agent,ask) values('owner','chief','x')")).rejects.toThrow(/permission denied/);
    expect(await q("update founder_agent_runs set taken='{0}', seen_at=now() where id=$1 returning taken", [id])).toEqual([{ taken: [0] }]);
  });
  it("stops at 40 jobs a day, and failures don't count", async () => {
    await db.exec("reset role; insert into founder_agent_runs(side,agent,ask,status) select 'owner','chief','x', case when g<=39 then 'ready' else 'failed' end from generate_series(1,50) g; insert into founder_agent_runs(side,agent,ask,created_at) select 'owner','chief','old', now()-interval '2 days' from generate_series(1,50);");
    await as(owner); await start("chief");
    await expect(start("events")).rejects.toThrow(/daily limit/);
    await as(ray); await expect(start("events")).rejects.toThrow(/daily limit/);
  });
  it("refuses an empty or oversized request", async () => {
    await expect(start("chief", "  ")).rejects.toThrow(); await expect(start("chief", "x".repeat(2001))).rejects.toThrow(); await expect(start("ghost")).rejects.toThrow();
  });
});
