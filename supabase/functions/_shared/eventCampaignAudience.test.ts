import { describe, expect, it } from "vitest";
import { excludedEventSlug, withoutPaidEventPeople } from "./eventCampaignAudience";
describe("reserve early excludes paid participants", () => {
 it("only opts in when explicitly tagged", () => {
  expect(excludedEventSlug("the-2027-blueprint")).toBeNull();
  expect(excludedEventSlug("exclude-paid:the-2027-blueprint")).toBe("the-2027-blueprint");
 });
 it("excludes linked users and buyer/guest emails while keeping new prospects", () => {
  const people = [{user_id:"member",email:"changed@example.com"},{email:" BUYER@example.com "},{email:"Guest@example.com"},{email:"new@example.com"}];
  expect(withoutPaidEventPeople(people,[{user_id:"member",buyer_email:"buyer@example.com",attendee_email:"guest@example.com"}])).toEqual([{email:"new@example.com"}]);
 });
});
