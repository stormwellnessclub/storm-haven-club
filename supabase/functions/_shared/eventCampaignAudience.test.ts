import { describe, expect, it } from "vitest";
import { excludedEventSlug, includesActiveMemberTexts, withActiveMemberTexts, withoutPaidEventPeople } from "./eventCampaignAudience";
describe("reserve early excludes paid participants", () => {
 it("only opts in when explicitly tagged", () => {
  expect(excludedEventSlug("the-2027-blueprint")).toBeNull();
  expect(excludedEventSlug("exclude-paid:the-2027-blueprint")).toBe("the-2027-blueprint");
 });
 it("includes reserved active members only in explicitly enabled texts, keeping email exclusions", () => {
  const tag = "exclude-paid:the-2027-blueprint;sms-include-active";
  expect(excludedEventSlug(tag)).toBe("the-2027-blueprint");
  expect(includesActiveMemberTexts(tag)).toBe(true);
  expect(includesActiveMemberTexts("exclude-paid:the-2027-blueprint")).toBe(false);
  const people = [{email:"reserved@example.com"}, {email:"prospect@example.com"}];
  const emailPeople = withoutPaidEventPeople(people, [{attendee_email:"reserved@example.com"}]);
  expect(emailPeople).toEqual([{email:"prospect@example.com"}]);
  expect(withActiveMemberTexts(emailPeople, [{email:"reserved@example.com"}, {email:"prospect@example.com"}])).toEqual(people);
 });
 it("excludes linked users and buyer/guest emails while keeping new prospects", () => {
  const people = [{user_id:"member",email:"changed@example.com"},{email:" BUYER@example.com "},{email:"Guest@example.com"},{email:"new@example.com"}];
  expect(withoutPaidEventPeople(people,[{user_id:"member",buyer_email:"buyer@example.com",attendee_email:"guest@example.com"}])).toEqual([{email:"new@example.com"}]);
 });
});
