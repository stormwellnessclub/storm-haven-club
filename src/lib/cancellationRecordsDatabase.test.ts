// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";

const SQL = readFileSync("docs/member-cancellation-records.sql", "utf8");
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const manager = id(1), frontDesk = id(2), client = id(3), member = id(4);
let db: PGlite;
const as = (u: string) => db.exec(`reset role; update test_auth set user_id='${u}'; set role authenticated;`);
const save = (outcome: string, extra = "") =>
  db.query(`insert into member_cancellation_records(member_id,outcome${extra && ",contract_balance_cents"}) values('${member}','${outcome}'${extra && "," + extra}) on conflict(member_id) do update set outcome=excluded.outcome, contract_balance_cents=excluded.contract_balance_cents`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; grant usage on schema auth to authenticated;
    create type app_role as enum('super_admin','admin','manager','front_desk');
    create table test_auth(user_id uuid); insert into test_auth values(null);
    create function auth.uid() returns uuid language sql security definer as $$select user_id from public.test_auth$$;
    create table user_roles(user_id uuid, role app_role);
    create function has_any_role(uuid, app_role[]) returns boolean language sql security definer as $$select exists(select 1 from public.user_roles where user_id=$1 and role=any($2))$$;
    create table members(id uuid primary key, user_id uuid); insert into members values('${member}','${client}');
    insert into user_roles values('${manager}','manager'),('${frontDesk}','front_desk');
    alter default privileges in schema public grant all on tables to anon, authenticated;`);
  await db.exec(SQL);
  await db.exec(SQL); // safe to run twice
}, 60000);

it("lets managers mark, and records who did it", async () => {
  await as(manager);
  await save("broke_contract", "200000");
  const { rows } = await db.query<any>("select * from member_cancellation_records");
  expect(rows[0]).toMatchObject({ outcome: "broke_contract", contract_balance_cents: 200000, updated_by: manager });
});
it("hides the mark from the member, front desk and the public", async () => {
  for (const u of [client, frontDesk]) {
    await as(u);
    expect((await db.query("select * from member_cancellation_records")).rows).toHaveLength(0);
    await expect(db.query(`insert into member_cancellation_records(member_id,outcome) values('${member}','released')`)).rejects.toThrow();
    expect((await db.query("update member_cancellation_records set outcome='released', contract_balance_cents=0")).affectedRows).toBe(0);
  }
  await db.exec("reset role; set role anon");
  await expect(db.query("select * from member_cancellation_records")).rejects.toThrow(/permission denied/);
});
it("refuses a contract balance without a broken contract, and a refund without a method", async () => {
  await as(manager);
  await expect(save("released", "100")).rejects.toThrow(/balance_needs_breach/);
  await expect(db.query("update member_cancellation_records set refund_cents=30000")).rejects.toThrow(/refund_needs_method/);
  await db.query("update member_cancellation_records set refund_cents=30000, refund_method='zelle'");
});
