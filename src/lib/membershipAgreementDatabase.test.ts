// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";
import { CONTRACTUAL_COMMITMENT } from "./contractualCommitment";
import { APPLICATION_COMMITMENT } from "./applicationSigning";
const vid = "2002c5e0-7239-402f-b85a-faeeb44d0ee5";
const uid = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
let db: PGlite;
let mid: string;
let legacy: string;
const sig = (mode = "typed") => ({
  independent_acknowledged: true,
  membership_agreement_version_id: vid,
  initials: {
    commitment: "JD",
    initiation_fee: "JD",
    membership_agreement: "JD",
    liability_waiver: "JD",
    card_on_file: "JD",
    final_readiness: "JD",
  },
  mode,
  signature:
    mode === "typed" ? "Jane Doe" : "data:image/png;base64," + "A".repeat(120),
});
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create type app_role as enum('super_admin','admin','manager','front_desk');
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function auth.role() returns text language sql as $$select coalesce(nullif(current_setting('test.role',true),''),'authenticated')$$;
 create function has_any_role(uuid,app_role[]) returns boolean language sql as $$select current_setting('test.staff',true)='yes'$$;
 create table members(id uuid primary key default gen_random_uuid(),user_id uuid,first_name text,last_name text,status text default 'pending_activation',created_at timestamptz default now(),activated_at timestamptz,membership_start_date date,next_billing_date date,next_annual_fee_date date);
 create table member_freezes(id uuid default gen_random_uuid(),member_id uuid,status text,actual_start_date date,actual_end_date date,requested_start_date date,requested_end_date date);
 create table profiles(user_id uuid,membership_agreement_signed boolean,membership_agreement_signed_at timestamptz);
 create table membership_applications(id uuid primary key default gen_random_uuid(),application_signing jsonb,one_year_commitment boolean default true,membership_agreement_signed boolean default true,liability_waiver_signed boolean default true,ack_initiation_fee boolean default true,ack_card_on_file boolean default true,ack_final_readiness boolean default true);
 insert into members(user_id,status,activated_at,membership_start_date,next_billing_date,next_annual_fee_date) values('${uid}','active',now()-interval '1 year',current_date-interval '1 year'-interval '10 days',current_date,current_date);
 insert into profiles values('${uid}',true,'2025-12-01');
 insert into membership_applications default values;
 set test.uid='${uid}';set test.staff='yes';`);
  // The version was introduced thirty days ago in this isolated fixture, so
  // we can exercise an already-due annual renewal without changing the live clock.
  const migration = readFileSync(
    "drizzle/migrations/0276_versioned_membership_agreements.sql",
    "utf8",
  ).replace("',now(),true);", "',now()-interval '30 days',true);");
  await db.exec(migration);
  await db.exec(
    `CREATE TRIGGER validate_application_signing BEFORE INSERT OR UPDATE OF application_signing ON membership_applications FOR EACH ROW EXECUTE FUNCTION validate_application_signing();`,
  );
  await db.exec(
    readFileSync(
      "drizzle/migrations/0277_approved_membership_acknowledgment.sql",
      "utf8",
    ),
  );
  await db.exec(readFileSync("drizzle/migrations/0278_membership_agreement_notice_at_renewal.sql", "utf8"));
  await db.exec(readFileSync("supabase/independentMembershipAcknowledgment.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0304_activate_before_agreement_signature.sql", "utf8"));
  mid = (await db.query<{ id: string }>("select id from members")).rows[0].id;
  legacy = (
    await db.query<{ id: string }>(
      "select id from membership_agreement_acceptances",
    )
  ).rows[0].id;
}, 30000);
afterAll(async () => {
  await db.close();
});
it("preserves historical signed date without inventing a version or signature", async () => {
  const a = (
    await db.query<any>(
      "select * from membership_agreement_acceptances where id=$1",
      [legacy],
    )
  ).rows[0];
  expect(a.version_id).toBeNull();
  expect(a.signature).toBeNull();
  expect(new Date(a.signed_at).toISOString().slice(0, 10)).toBe("2025-12-01");
});
it("flags an unsigned annual renewal without changing access status or billing dates", async () => {
  const before = (
    await db.query<any>("select * from members where id=$1", [mid])
  ).rows[0];
  const s = (
    await db.query<any>("select membership_agreement_state($1) s", [mid])
  ).rows[0].s;
  expect(s.overdue).toBe(true);
  expect(s.signed).toBe(false);
  expect(s.onboarding_complete).toBe(true);
  const a = (await db.query<any>("select membership_agreement_alerts() a"))
    .rows[0].a;
  expect(a.total).toBe(1);
  const after = (
    await db.query<any>("select * from members where id=$1", [mid])
  ).rows[0];
  expect(after).toEqual(before);
});
it("rejects signing for another account and unsigned acknowledgment", async () => {
  await db.exec(`set test.uid='${other}'`);
  await expect(
    db.query("select sign_membership_agreement($1,$2,$3,$4,$5,true)", [
      mid,
      vid,
      "typed",
      "Wrong User",
      { commitment: "JD", membership_agreement: "JD", independent_acknowledged: "true" },
    ]),
  ).rejects.toThrow("Only the linked member");
  await db.exec(`set test.uid='${uid}'`);
  await expect(
    db.query("select sign_membership_agreement($1,$2,$3,$4,$5,false)", [
      mid,
      vid,
      "typed",
      "Jane Doe",
      { commitment: "JD", membership_agreement: "JD", independent_acknowledged: "true" },
    ]),
  ).rejects.toThrow("Review the agreement");
});
it("saves typed signature, exact version, hash and server date; repeated signing preserves it", async () => {
  const args = [
    mid,
    vid,
    "typed",
    "Jane Doe",
    { commitment: "JD", membership_agreement: "JD", independent_acknowledged: "true" },
  ];
  const id = (
    await db.query<any>(
      "select sign_membership_agreement($1,$2,$3,$4,$5,true) id",
      args,
    )
  ).rows[0].id;
  const repeat = (
    await db.query<any>(
      "select sign_membership_agreement($1,$2,$3,$4,$5,true) id",
      [mid, vid, "typed", "Changed Name", args[4]],
    )
  ).rows[0].id;
  expect(repeat).toBe(id);
  const a = (
    await db.query<any>(
      "select * from membership_agreement_acceptances where id=$1",
      [id],
    )
  ).rows[0];
  expect(a.signature).toBe("Jane Doe");
  expect(a.document_sha256).toHaveLength(64);
  expect(a.signed_at).toBeTruthy();
  const s = (
    await db.query<any>("select membership_agreement_state($1) s", [mid])
  ).rows[0].s;
  expect(s.signed).toBe(true);
  expect(s.overdue).toBe(false);
  expect(
    (await db.query<any>("select membership_agreement_alerts() a")).rows[0].a
      .total,
  ).toBe(0);
  expect(
    (
      await db.query<any>(
        "select count(*) n from membership_agreement_acceptances where id=$1",
        [legacy],
      )
    ).rows[0].n,
  ).toBe(1);
});
it("refuses edits and deletions of preserved acceptance evidence", async () => {
  await expect(
    db.query(
      "update membership_agreement_acceptances set signature=$1 where id=$2",
      ["Fake", legacy],
    ),
  ).rejects.toThrow("append-only");
  await expect(
    db.query("delete from membership_agreement_acceptances where id=$1", [
      legacy,
    ]),
  ).rejects.toThrow("append-only");
});
it("requires the new document for new applications, saving approved wording and drawn signatures", async () => {
  await expect(
    db.query(
      "insert into membership_applications(application_signing) values ($1)",
      [{ ...sig(), membership_agreement_version_id: "old" }],
    ),
  ).rejects.toThrow("new Membership Agreement");
  const row = (
    await db.query<any>(
      "insert into membership_applications(application_signing) values ($1) returning *",
      [sig("drawn")],
    )
  ).rows[0];
  expect(row.application_signing.commitment_text).toBe(APPLICATION_COMMITMENT);
  expect(row.application_signing.membership_agreement_sha256).toHaveLength(64);
  const a = (
    await db.query<any>(
      "select * from membership_agreement_acceptances where application_id=$1",
      [row.id],
    )
  ).rows[0];
  expect(a.signature_mode).toBe("drawn");
  expect(a.version_id).toBe(vid);
});
it("lets staff activate a new member before signing, still flags them, and carries approved application signing forward", async () => {
  const unsigned = (
    await db.query<any>("insert into members(status) values ('active') returning id,status")
  ).rows[0];
  expect(unsigned.status).toBe("active");
  const flagged = (await db.query<any>("select membership_agreement_state_internal($1) s", [unsigned.id])).rows[0].s;
  expect(flagged.signed).toBe(false);
  expect(flagged.required).toBe(true);
  expect(flagged.onboarding_complete).toBe(false);
  const app = (
    await db.query<any>(
      "insert into membership_applications(application_signing) values ($1) returning id",
      [sig()],
    )
  ).rows[0].id;
  const m = (
    await db.query<any>(
      "insert into members(user_id,status,agreement_source_application_id) values ($1,'active',$2) returning id",
      [other, app],
    )
  ).rows[0].id;
  const a = (
    await db.query<any>(
      "select * from membership_agreement_acceptances where member_id=$1",
      [m],
    )
  ).rows[0];
  expect(a.signature).toBe("Jane Doe");
  expect(a.source).toBe("application_approval");
  await db.exec(`set test.uid='${other}'`);
  expect(
    (await db.query<any>("select membership_agreement_state($1) s", [m]))
      .rows[0].s.signed,
  ).toBe(true);
  await db.exec(`set test.uid='${uid}'`);
});
it("allows initial activation after portal signing without an application-sourced acceptance", async () => {
  const member = (await db.query<any>("insert into members(user_id) values($1) returning id", [uid])).rows[0].id;
  await db.query("select sign_membership_agreement($1,$2,'typed','Jane Doe',$3,true)", [member, vid, { commitment: "JD", membership_agreement: "JD", independent_acknowledged: "true" }]);
  const acceptance = (await db.query<any>("select source,application_id from membership_agreement_acceptances where member_id=$1", [member])).rows[0];
  expect(acceptance.source).toBe("member_portal");
  expect(acceptance.application_id).toBeNull();
  await db.query("update members set status='active' where id=$1", [member]);
  expect((await db.query<any>("select status from members where id=$1", [member])).rows[0].status).toBe("active");
});
it("counts merged actual freeze days, never monthly dues or annual-club-fee dates", async () => {
  const m = (
    await db.query<any>(
      "insert into members(user_id,membership_start_date) values ($1,current_date-interval '1 year'+interval '10 days') returning id",
      [uid],
    )
  ).rows[0].id;
  // Simulate a historical member marker in the isolated fixture before testing dates.
  await db.exec(
    "alter table members disable trigger enforce_new_member_agreement",
  );
  await db.query(
    "update members set agreement_transition_existing=true where id=$1",
    [m],
  );
  await db.exec(
    "alter table members enable trigger enforce_new_member_agreement",
  );
  const base = (
    await db.query<any>("select membership_agreement_renewal_due($1) due", [m])
  ).rows[0].due;
  await db.query(
    "insert into member_freezes(member_id,status,actual_start_date,actual_end_date) values ($1,'completed',current_date-60,current_date-50),($1,'completed',current_date-55,current_date-45)",
    [m],
  );
  const next = (
    await db.query<any>("select membership_agreement_renewal_due($1) due", [m])
  ).rows[0].due;
  expect((new Date(next).getTime() - new Date(base).getTime()) / 86400000).toBe(
    15,
  );
  await db.query(
    "update members set next_billing_date=current_date+100,next_annual_fee_date=current_date+200 where id=$1",
    [m],
  );
  expect(
    (
      await db.query<any>("select membership_agreement_renewal_due($1) due", [
        m,
      ])
    ).rows[0].due,
  ).toEqual(next);
  await db.query(
    "insert into member_freezes(member_id,status) values ($1,'active')",
    [m],
  );
  expect(
    (await db.query<any>("select membership_agreement_state($1) s", [m]))
      .rows[0].s.uncertain,
  ).toBe(true);
});
it("restricts history to the linked account and alerts to administrators", async () => {
  await db.exec(`set test.uid='${other}';set test.staff='no'`);
  await expect(
    db.query("select membership_agreement_state($1)", [mid]),
  ).rejects.toThrow("Not permitted");
  await expect(
    db.query("select membership_agreement_alerts()"),
  ).rejects.toThrow("Administrator access");
  await db.exec(`set test.uid='${uid}';set test.staff='yes'`);
});

it("shows existing-member notice on renewal day, never thirty days early", async () => {
  const today = (await db.query<any>("select (now() at time zone 'America/Detroit')::date::text today")).rows[0].today;
  const day = new Date(today + "T12:00:00Z");
  const month = new Date(day); month.setUTCDate(day.getUTCDate() + 20);
  const future = month.toISOString().slice(0,10);
  // Construct a pre-transition member in the isolated database only.
  await db.exec("alter table members disable trigger enforce_new_member_agreement");
  const id = (await db.query<any>("insert into members(status,membership_start_date,agreement_transition_existing) values('active',$1::date-interval '1 year',true) returning id", [future])).rows[0].id;
  await db.exec("alter table members enable trigger enforce_new_member_agreement");
  let state = (await db.query<any>("select membership_agreement_state_internal($1) s",[id])).rows[0].s;
  expect(state.notice).toBe(false);
  await db.query("update members set membership_start_date=$2::date-interval '1 year' where id=$1",[id,today]);
  state = (await db.query<any>("select membership_agreement_state_internal($1) s",[id])).rows[0].s;
  expect(state.due_on).toBe(today);
  expect(state.notice).toBe(true);
});

it("refuses application signing without independent acceptance and saves its exact text", async () => {
  await expect(db.query("insert into membership_applications(application_signing) values($1)", [{ ...sig(), independent_acknowledged: false }])).rejects.toThrow("Accept the independent");
  const row = (await db.query<any>("insert into membership_applications(application_signing) values($1) returning application_signing",[sig()])).rows[0];
  expect(row.application_signing.independent_acknowledgment_text).toBe(CONTRACTUAL_COMMITMENT);
});
it("refuses portal signing without independent acceptance", async () => {
  await db.exec(`set test.uid='${uid}'`);
  await expect(db.query("select sign_membership_agreement($1,$2,'typed','Jane Doe',$3,true)",[mid,vid,{commitment:"JD",membership_agreement:"JD"}])).rejects.toThrow("Accept the independent");
  const a = (await db.query<any>("select acknowledgment_text from membership_agreement_acceptances where member_id=$1 and version_id=$2",[mid,vid])).rows[0];
  expect(a.acknowledgment_text).toContain(CONTRACTUAL_COMMITMENT);
});
