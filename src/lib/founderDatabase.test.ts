// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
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
}, 30000);
beforeEach(async () => {
  await db.exec(`reset role; truncate founder_access, founder_private_items, founder_shared_items, user_roles, profiles;
    insert into user_roles values('${owner}','super_admin'),('${ray}','front_desk'),('${otherSuper}','super_admin'),('${admin}','admin');
    insert into profiles values('${owner}','Own','Er',null),('${ray}','Ray','Test',null),('${otherSuper}','Other','Super',null),('${admin}','Ad','Min',null),('${member}','Mem','Ber',null);`);
  await as(owner);
  await q("select founder_claim_owner()");
  await q("select founder_set_assistant($1)", [ray]);
});
afterAll(() => db?.close());

describe("who can get in", () => {
  it("only a super admin can claim it, and only once", async () => {
    await as(otherSuper);
    await expect(q("select founder_claim_owner()")).rejects.toThrow(/already has an owner/);
    expect((await q("select founder_status() s"))[0].s).toEqual({ side: null, can_claim: false, assistant_set: false });
    await db.exec("reset role; truncate founder_access;");
    await as(admin);
    await expect(q("select founder_claim_owner()")).rejects.toThrow(/owner/);
    await as(otherSuper);
    expect((await q("select founder_status() s"))[0].s.can_claim).toBe(true);
  });
  it("only the owner names the assistant, who must be staff", async () => {
    await expect(q("select founder_set_assistant($1)", [member])).rejects.toThrow(/staff login/);
    await expect(q("select founder_set_assistant($1)", [owner])).rejects.toThrow(/other than yourself/);
    expect((await q("select * from founder_staff_options()")).map((r) => r.name)).toEqual(["Ad Min", "Other Super", "Ray Test"]);
    for (const u of [ray, admin, otherSuper]) {
      await as(u);
      await expect(q("select founder_set_assistant($1)", [u])).rejects.toThrow(/Owner access/);
      await expect(q("select * from founder_staff_options()")).rejects.toThrow(/Owner access/);
    }
  });
  it("replacing or un-staffing the assistant ends their access", async () => {
    await q("select founder_set_assistant(null)");
    await as(ray);
    expect((await q("select founder_side() s"))[0].s).toBeNull();
    await as(owner);
    await q("select founder_set_assistant($1)", [ray]);
    await db.exec(`reset role; delete from user_roles where user_id='${ray}'`);
    await as(ray);
    expect((await q("select founder_side() s"))[0].s).toBeNull();
    expect(await q("select * from founder_shared_items")).toEqual([]);
  });
});

describe("the owner's private side", () => {
  it("is invisible and unwritable to the assistant, other admins, members and visitors", async () => {
    await q("insert into founder_private_items(title) values('Private thing')");
    await q("update founder_settings set payday_offset_days=5");
    for (const u of [ray, otherSuper, admin, member]) {
      await as(u);
      expect(await q("select * from founder_private_items")).toEqual([]);
      expect(await q("select * from founder_settings")).toEqual([]);
      expect(await q("update founder_private_items set title='x' returning id")).toEqual([]);
      await expect(q("insert into founder_private_items(title) values('x')")).rejects.toThrow(/row-level security/);
      await expect(q("select * from founder_access")).rejects.toThrow(/permission denied/);
    }
    await as(null, "anon");
    await expect(q("select * from founder_private_items")).rejects.toThrow(/permission denied/);
    await expect(q("select founder_status()")).rejects.toThrow(/permission denied/);
  });
  it("shows the assistant busy times without the reason", async () => {
    await q("insert into founder_private_items(title,item_date,start_time,minutes) values('Bank','2027-01-04','10:00',45)");
    await as(ray);
    const rows = await q("select * from founder_owner_busy('2027-01-01','2027-01-31')");
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0])).toEqual(["item_date", "start_time", "minutes"]);
    await as(admin);
    await expect(q("select * from founder_owner_busy('2027-01-01','2027-01-31')")).rejects.toThrow(/access/);
  });
  it("hands an item over once, sharing only the chosen words", async () => {
    const [{ id: item }] = await q("insert into founder_private_items(title,note) values('Call Jane about her balance','$400') returning id");
    await as(ray);
    await expect(q("select founder_hand_off($1,'x',null,null,false)", [item])).rejects.toThrow(/Owner access/);
    await as(owner);
    await q("select founder_hand_off($1,'Return a call','',  '2027-01-05', true)", [item]);
    await expect(q("select founder_hand_off($1,'Again',null,null,false)", [item])).rejects.toThrow(/already moved/);
    await as(ray);
    const rows = await q("select title,note,urgent,assigned,created_by from founder_shared_items");
    expect(rows).toEqual([{ title: "Return a call", note: null, urgent: true, assigned: "assistant", created_by: "owner" }]);
  });
});

describe("the shared side", () => {
  it("both people can add, finish and mark urgent, and the database records who", async () => {
    await as(ray);
    const [{ id: step }] = await q("insert into founder_shared_items(title,event_key,created_by) values('Order flowers','event:1','owner') returning id");
    await as(owner);
    await q("update founder_shared_items set urgent=true, done_at='2020-01-01', done_by='assistant' where id=$1", [step]);
    const [row] = await q("select created_by,done_by,urgent,done_at>now()-interval '1 minute' fresh from founder_shared_items");
    expect(row).toEqual({ created_by: "assistant", done_by: "owner", urgent: true, fresh: true });
    await as(ray);
    await q("update founder_shared_items set title='Order white flowers' where id=$1", [step]);
    expect((await q("select done_by from founder_shared_items"))[0].done_by).toBe("owner");
    await q("update founder_shared_items set done_at=null where id=$1", [step]);
    expect((await q("select done_by from founder_shared_items"))[0].done_by).toBeNull();
  });
  it("starting the same event list twice never doubles it", async () => {
    const add = "insert into founder_shared_items(title,event_key,template_key) values('Confirm host','event:1','host') on conflict do nothing";
    await q(add); await as(ray); await q(add);
    expect(await q("select * from founder_shared_items")).toHaveLength(1);
  });
  it("nobody else can read it, and nothing can be permanently deleted from the page", async () => {
    await q("insert into founder_shared_items(title) values('Shared')");
    await expect(q("delete from founder_shared_items")).rejects.toThrow(/permission denied/);
    for (const u of [admin, otherSuper, member]) { await as(u); expect(await q("select * from founder_shared_items")).toEqual([]); }
  });
});
