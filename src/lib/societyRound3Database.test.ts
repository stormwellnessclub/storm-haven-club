// @ts-nocheck -- Bun isolated database test; never touches clients, messages or live sign-ups.
import { beforeAll, afterAll, test, expect } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { NEXT_BALLOT_KEYS, NEXT_BOOK_VOTE_SLUG } from "./societyBooks";

const sql = readFileSync("drizzle/migrations/0244_hss_round3_signup_and_vote.sql", "utf8");
const fn = (name: string) => {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}`);
  return sql.slice(start, sql.indexOf("END $$;", start) + 7);
};
const at = (when: string) => async () => {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE events(series_key text, round_key text, status text, starts_at timestamptz, rsvp_closes_at timestamptz, signup_closes_at timestamptz);
    CREATE TABLE event_votes(event_slug text, option_key text);
    CREATE TABLE higher_self_society_interest(source text, status text, book_suggestion text);
    INSERT INTO events VALUES ('higher-self-society','round-3','on_sale','2027-02-12T00:00:00Z',NULL,'2027-01-10T04:59:59Z');
    INSERT INTO event_votes VALUES ('hss-book-vote-2027-01','power_of_now');
    INSERT INTO higher_self_society_interest VALUES ('self','active','Earlier pick');
  `);
  const pin = (s: string) => s.split("now()").join(`timestamptz '${when}'`);
  await db.exec(pin(fn("hss_enforce_signup_close")));
  await db.exec(pin(fn("hss_prevent_book_voting")));
  await db.exec(`CREATE TRIGGER a BEFORE INSERT OR UPDATE ON higher_self_society_interest FOR EACH ROW EXECUTE FUNCTION hss_enforce_signup_close();
    CREATE TRIGGER b BEFORE INSERT OR UPDATE ON event_votes FOR EACH ROW EXECUTE FUNCTION hss_prevent_book_voting();`);
  return db;
};
let open: PGlite, closed: PGlite;
beforeAll(async () => { open = await at("2027-01-10T04:59:00Z")(); closed = await at("2027-01-10T05:00:00Z")(); });
afterAll(async () => { await open.close(); await closed.close(); });

test("before the Jan 9 close: every ballot book can be voted for and changed, sign-ups accepted", async () => {
  for (const k of NEXT_BALLOT_KEYS) await open.exec(`INSERT INTO event_votes VALUES('${NEXT_BOOK_VOTE_SLUG}','${k}')`);
  await open.exec(`UPDATE event_votes SET option_key='the_magic' WHERE event_slug='${NEXT_BOOK_VOTE_SLUG}' AND option_key='cant_hurt_me'`);
  await open.exec(`INSERT INTO higher_self_society_interest VALUES('self','active','')`);
});
test("books already read and the closed January ballot are refused", async () => {
  await expect(open.exec(`INSERT INTO event_votes VALUES('${NEXT_BOOK_VOTE_SLUG}','power_of_now')`)).rejects.toThrow("not on the ballot");
  await expect(open.exec(`INSERT INTO event_votes VALUES('hss-book-vote-2027-01','atomic_habits')`)).rejects.toThrow("voting is closed");
  await expect(open.exec(`UPDATE event_votes SET option_key='pivot_year' WHERE event_slug='hss-book-vote-2027-01'`)).rejects.toThrow("vote is closed");
});
test("after the Jan 9 close: votes and new sign-ups are refused, people on the list can still add a recommendation", async () => {
  await expect(closed.exec(`INSERT INTO event_votes VALUES('${NEXT_BOOK_VOTE_SLUG}','the_magic')`)).rejects.toThrow("voting is closed");
  await expect(closed.exec(`INSERT INTO higher_self_society_interest VALUES('self','active','')`)).rejects.toThrow("sign-ups are closed");
  await closed.exec(`UPDATE higher_self_society_interest SET book_suggestion='Earlier pick · New pick'`);
  const r = await closed.query("SELECT book_suggestion FROM higher_self_society_interest");
  expect(r.rows).toEqual([{ book_suggestion: "Earlier pick · New pick" }]);
});
