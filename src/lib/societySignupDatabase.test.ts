// @ts-nocheck -- Bun isolated database tests; never touches clients, messages or live signups.
import { beforeAll, afterAll, test, expect } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE TABLE events(series_key text, round_key text, status text, starts_at timestamptz, rsvp_closes_at timestamptz);
    CREATE TABLE event_votes(event_slug text, option_key text);
    CREATE TABLE higher_self_society_interest(source text, book_suggestion text);
    INSERT INTO events VALUES ('higher-self-society','round-2','on_sale','2027-01-08T00:00:00Z',NULL);
    INSERT INTO event_votes VALUES ('hss-book-vote-2026-1','atomic_habits');
  `);
  await db.exec(readFileSync("drizzle/migrations/0234_society_signups_without_voting.sql", "utf8").split("now()").join("timestamptz '2026-12-04T03:11:00Z'"));
  await db.exec(`CREATE TRIGGER signup_guard BEFORE INSERT OR UPDATE ON higher_self_society_interest FOR EACH ROW EXECUTE FUNCTION hss_enforce_signup_close();`);
});
afterAll(async () => { await db.close(); });
test("January signup accepts optional recommendations after November 15", async () => {
  await db.exec(`INSERT INTO higher_self_society_interest VALUES('self',''),('self','Atomic Habits');`);
  const result = await db.query<{ n: number }>("SELECT count(*)::int n FROM higher_self_society_interest");
  expect(result.rows[0]?.n).toBe(2);
});
test("new Society votes are rejected and historical votes remain", async () => {
  await expect(db.exec(`INSERT INTO event_votes VALUES('hss-book-vote-2026-2','atomic_habits')`)).rejects.toThrow("not votes");
  await expect(db.exec(`UPDATE event_votes SET option_key='48_laws_of_power' WHERE event_slug='hss-book-vote-2026-1'`)).rejects.toThrow("not votes");
  const result = await db.query<{ option_key: string }>("SELECT option_key FROM event_votes");
  expect(result.rows).toEqual([{ option_key: "atomic_habits" }]);
});
test("closing January stops new self-signups without removing recommendations", async () => {
  await db.exec(`UPDATE events SET status='closed' WHERE round_key='round-2'`);
  await expect(db.exec(`INSERT INTO higher_self_society_interest VALUES('self','Another book')`)).rejects.toThrow("sign-ups are closed");
  const result = await db.query<{ n: number }>("SELECT count(*)::int n FROM higher_self_society_interest");
  expect(result.rows[0]?.n).toBe(2);
});