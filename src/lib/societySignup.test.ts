import { test } from "node:test";
import assert from "node:assert/strict";
import { canJoinSociety, societySignupsClosed } from "./societySignup";

test("non-members cannot self-register for the next book club round", () => {
  assert.equal(canJoinSociety(null), false);
  assert.equal(canJoinSociety(undefined), false);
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
