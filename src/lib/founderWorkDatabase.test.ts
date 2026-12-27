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
  await db.exec(readFileSync("drizzle/migrations/0304_founder_ready_work.sql", "utf8"));
}, 30000);
beforeEach(async () => {
  await db.exec(`reset role; truncate founder_work_done, founder_access, founder_private_items, founder_shared_items, user_roles, profiles;
    insert into user_roles values('${owner}','super_admin'),('${ray}','front_desk'),('${otherSuper}','super_admin'),('${admin}','admin');
    insert into profiles values('${owner}','Own','Er',null),('${ray}','Ray','Test',null),('${otherSuper}','Other','Super',null),('${admin}','Ad','Min',null),('${member}','Mem','Ber',null);`);
  await as(owner);
  await q("select founder_claim_owner()");
  await q("select founder_set_assistant($1)", [ray]);
});
afterAll(() => db?.close());

const add = (key: string, kind: string, decision: string, words: string | null = null) => q("insert into founder_work_done(key,kind,decision,words) values($1,$2,$3,$4)", [key, kind, decision, words]);
describe("the record of finished work", () => {
  it("lets the owner note a no or a hand-off and take either back", async () => {
    await add("spa:1", "spa", "no"); await add("quiet:1:2026-12", "quiet", "given"); await add("invite:1", "invite", "sent");
    await q("delete from founder_work_done");
    expect((await q("select key from founder_work_done")).map((r) => r.key)).toEqual(["invite:1"]);
  });
  it("never lets the page claim a reply was sent, or change one", async () => {
    for (const d of ["sent", "sending", "unsure"]) await expect(add("spa:2", "spa", d)).rejects.toThrow(/row-level security/);
    await expect(add("spa:2", "spa", "no", "words")).rejects.toThrow(/row-level security/);
    await expect(q("update founder_work_done set decision='no'")).rejects.toThrow(/permission denied/);
  });
  it("settles each piece only once", async () => { await add("spa:3", "spa", "no"); await expect(add("spa:3", "spa", "given")).rejects.toThrow(/duplicate key/); });
  it("is hidden from the assistant, other staff, members and visitors", async () => {
    await add("spa:4", "spa", "no");
    for (const u of [ray, otherSuper, admin, member]) { await as(u); expect(await q("select * from founder_work_done")).toEqual([]); await expect(add("spa:5", "spa", "no")).rejects.toThrow(/row-level security/); }
    await as(null, "anon"); await expect(q("select * from founder_work_done")).rejects.toThrow(/permission denied/);
  });
  it("keeps daily writing off until the owner turns it on", async () => { expect((await q("select daily_writing from founder_settings"))[0].daily_writing).toBe(false); });
});
