import { test } from "node:test";
import assert from "node:assert/strict";
import { canJoinSociety, societySignupsClosed } from "./societySignup";

test("non-members cannot self-register for the next book club round", () => {
  assert.equal(canJoinSociety(null), false);
  assert.equal(canJoinSociety(undefined), false);
});
test("explicit staff participation grants allow Society access without membership", () => {
  assert.equal(canJoinSociety(null, true), true);
  assert.equal(canJoinSociety(null, false), false);
});
test("current members can join without treating a freeze as loss of membership", () => {
  for (const status of ["active", "frozen", "past_due"]) assert.equal(canJoinSociety({ status }), true);
});
test("cancelled, expired and pending memberships cannot self-register", () => {
  for (const status of ["cancelled", "expired", "pending", "pending_activation"]) assert.equal(canJoinSociety({ status }), false);
});
import { isBookVoteOpen } from "./societyBooks";
test("January signup is reopened beyond the former November deadline", () => {
  assert.equal(societySignupsClosed({status: "on_sale", starts_at: "2027-01-08T00:00:00Z"}, new Date("2026-12-04T03:11:00Z")), false);
});
test("closed December replies and elapsed gatherings stay closed", () => {
  assert.equal(societySignupsClosed({status: "closed", starts_at: "2026-12-04T00:00:00Z"}, new Date("2026-12-04T03:11:00Z")), true);
  assert.equal(societySignupsClosed({status: "on_sale", starts_at: "2027-01-08T00:00:00Z"}, new Date("2027-01-08T00:00:00Z")), true);
});
test("book voting cannot open even before its former deadline", () => {
  assert.equal(isBookVoteOpen(new Date("2026-10-01")), false);
});
import { isRound2VoteOpen, ROUND2_BALLOT_KEYS, SOCIETY_BOOKS } from "./societyBooks";
test("January vote is open through 11:59 PM Detroit on Dec 11 and closed after", () => {
  assert.equal(isRound2VoteOpen(new Date("2026-12-12T04:59:00Z")), true);
  assert.equal(isRound2VoteOpen(new Date("2026-12-12T05:00:00Z")), false);
});
test("January ballot lists the 7 new books first, then the 3 returning picks, each with pages", () => {
  assert.deepEqual(ROUND2_BALLOT_KEYS.slice(0, 1), ["power_of_now"]);
  assert.deepEqual(ROUND2_BALLOT_KEYS.slice(7), ["breaking_the_habit", "atomic_habits", "mountain_is_you"]);
  for (const k of ROUND2_BALLOT_KEYS) assert.ok(SOCIETY_BOOKS.find((b) => b.key === k)?.pages, k);
});
