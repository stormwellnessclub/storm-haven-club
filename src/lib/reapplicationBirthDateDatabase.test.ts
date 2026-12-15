// @ts-nocheck -- Isolated local database; no real applications are read or changed.
import { beforeAll, afterAll, beforeEach, it, expect } from 'bun:test';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
let db;
const key = 'jane@example.com:6f1c2c0e-3d0b-4c58-9d2c-0a1b2c3d4e5f';
const attempt = (dob, phone = '313-555-0199') => db.query(
  `INSERT INTO application_submit_attempts(client_key, payload) VALUES($1, $2)`,
  [key, JSON.stringify({ email: 'Jane@Example.com', first_name: 'Jane', last_name: 'Doe', full_name: 'Jane Doe', date_of_birth: dob, phone })],
);
const reapply = async () => (await db.query(`SELECT apply_pending_reapplication($1) id`, [key])).rows[0].id;
const phone = async () => (await db.query(`SELECT phone FROM membership_applications`)).rows[0].phone;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE TABLE application_submit_attempts(client_key text PRIMARY KEY, payload jsonb, application_id uuid, created_at timestamptz DEFAULT now());
    CREATE TABLE membership_applications(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz DEFAULT now(), status text DEFAULT 'pending', email text,
      previous_versions jsonb DEFAULT '[]', reapplied_at timestamptz,
      first_name text, last_name text, full_name text, date_of_birth date, gender text, address text, city text, state text, zip_code text, country text, phone text,
      membership_plan text, wellness_goals text[], other_goals text, services_interested text[], other_services text, previous_member text,
      motivations text[], other_motivation text, lifestyle_integration text, holistic_wellness text, referred_by_member text, founding_member text,
      payment_info_provided boolean, stripe_customer_id text, card_brand text, card_last4 text, card_exp_month int, card_exp_year int);
  `);
  await db.exec(readFileSync('drizzle/migrations/0247_reapplication_requires_matching_birth_date.sql', 'utf8'));
});
beforeEach(async () => db.exec(`
  TRUNCATE application_submit_attempts, membership_applications;
  INSERT INTO membership_applications(email, first_name, last_name, full_name, date_of_birth, phone)
  VALUES('jane@example.com', 'Jane', 'Doe', 'Jane Doe', '1992-04-18', '313-555-0100');`));
afterAll(async () => db.close());

it('a repeat application with the same date of birth updates the pending application and keeps the old answers', async () => {
  await attempt('1992-04-18');
  expect(await reapply()).not.toBeNull();
  expect(await phone()).toBe('313-555-0199');
  expect((await db.query(`SELECT previous_versions->0->>'phone' old FROM membership_applications`)).rows[0].old).toBe('313-555-0100');
});
it('knowing only the email cannot replace another applicant’s answers', async () => {
  await attempt('1990-01-01');
  expect(await reapply()).toBeNull();
  expect(await phone()).toBe('313-555-0100');
});
it('a repeat application without a date of birth changes nothing', async () => {
  await attempt(null);
  expect(await reapply()).toBeNull();
  expect(await phone()).toBe('313-555-0100');
});
