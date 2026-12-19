// @ts-nocheck -- Isolated local database; no real members or accounts are read or changed.
import { beforeAll, afterAll, beforeEach, it, expect } from 'bun:test';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
let db;
const OWNER = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const as = (uid) => db.exec(`SELECT set_config('test.uid', '${uid}', false)`);
const issue = async (uid, code) => (await db.query(`SELECT member_link_issue_code($1, $2) r`, [uid, code])).rows[0].r;
const confirm = async (code) => (await db.query(`SELECT confirm_member_link($1) r`, [code])).rows[0].r;
const linkedTo = async () => (await db.query(`SELECT user_id FROM members`)).rows[0].user_id;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TABLE public.members(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), member_id text, email text, first_name text, last_name text, status text,
      membership_type text, user_id uuid, activated_at timestamptz, activation_deadline timestamptz, approved_at timestamptz,
      gender text, is_founding_member boolean, annual_fee_paid_at timestamptz, locked_start_date date,
      created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
    CREATE TABLE public.profiles(user_id uuid, email text);
    CREATE TRIGGER trigger_auto_link_member AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION pg_catalog.suppress_redundant_updates_trigger();
    DROP TRIGGER trigger_auto_link_member ON public.profiles;
  `);
  await db.exec(readFileSync('drizzle/migrations/0248_member_link_requires_emailed_code.sql', 'utf8'));
  await db.exec(`CREATE TRIGGER trigger_auto_link_member AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION auto_link_member_on_profile_create();`);
});
beforeEach(async () => {
  await db.exec(`
    TRUNCATE member_link_codes, members, profiles, auth.users CASCADE;
    INSERT INTO auth.users VALUES('${OWNER}', 'Jane@Example.com'), ('${OTHER}', 'someone@else.com');
    INSERT INTO members(email, first_name, status) VALUES('jane@example.com', 'Jane', 'active');`);
  await as(OWNER);
});
afterAll(async () => db.close());

it('signing up with a member’s email does not attach the membership', async () => {
  await db.exec(`INSERT INTO profiles VALUES('${OWNER}', 'jane@example.com')`);
  expect((await db.query(`SELECT * FROM link_member_by_email()`)).rows.length).toBe(0);
  expect(await linkedTo()).toBeNull();
  expect((await db.query(`SELECT has_unlinked_membership() r`)).rows[0].r).toBe(true);
});
it('the emailed code attaches the membership', async () => {
  expect((await issue(OWNER, '482913')).status).toBe('sent');
  expect(await confirm('482913')).toBe('linked');
  expect(await linkedTo()).toBe(OWNER);
});
it('a wrong code attaches nothing, and five wrong tries lock that code', async () => {
  await issue(OWNER, '482913');
  for (let i = 0; i < 4; i++) expect(await confirm('000000')).toBe('wrong');
  expect(await confirm('000000')).toBe('locked');
  expect(await confirm('482913')).toBe('locked');
  expect(await linkedTo()).toBeNull();
});
it('an expired code attaches nothing', async () => {
  await issue(OWNER, '482913');
  await db.exec(`UPDATE member_link_codes SET expires_at = now() - interval '1 minute'`);
  expect(await confirm('482913')).toBe('expired');
  expect(await linkedTo()).toBeNull();
});
it('an account with a different email gets no code and cannot use someone else’s', async () => {
  expect((await issue(OTHER, '482913')).status).toBe('none');
  await issue(OWNER, '482913');
  await as(OTHER);
  expect(await confirm('482913')).toBe('none');
  expect(await linkedTo()).toBeNull();
});
it('a second code within a minute is refused', async () => {
  await issue(OWNER, '482913');
  expect((await issue(OWNER, '111111')).status).toBe('wait');
});
