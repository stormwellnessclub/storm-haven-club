import { it, expect } from "bun:test";
import { isUnsubscribeReply } from "./unsubscribeReply";

it("treats a plain 'Unsubscribe' reply as an unsubscribe", () => {
  expect(isUnsubscribeReply("Re: The Seasonal Edit", "Unsubscribe\n\nOn Sat, Nov 21, 2026 Storm Wellness Club wrote:\n> The Seasonal Edit is here")).toBe(true);
});
it("treats 'please remove me from your list' as an unsubscribe", () => {
  expect(isUnsubscribeReply("Re: offer", "Please remove me from your list.")).toBe(true);
});
it("treats 'STOP' as an unsubscribe", () => {
  expect(isUnsubscribeReply("Re: offer", "STOP")).toBe(true);
});
it("treats an empty reply with subject 'Unsubscribe' as an unsubscribe", () => {
  expect(isUnsubscribeReply("Unsubscribe", "")).toBe(true);
});
it("keeps a real question in the inbox even if it mentions unsubscribing", () => {
  expect(isUnsubscribeReply("Re: offer", "How do I unsubscribe from texts but keep emails? Also is the Discovery Pass still available?")).toBe(false);
});
it("keeps a normal reply in the inbox", () => {
  expect(isUnsubscribeReply("Re: The Seasonal Edit", "Can I buy the 30 session plan for my husband?")).toBe(false);
});

import { emailUnsubscribeRequest, onlyEmailUnsubscribeRequest } from "./unsubscribeReply";
it("records Amal's exact request and keeps it out of the inbox", () => {
  const body = "Can you please unsubscribe me? I’ve tried multiple times and it keeps taking me to a page with source code.\n\nThanks,\n\nAmal\n\nGet Outlook for iOS\n\nFrom: Storm Wellness Club";
  expect(emailUnsubscribeRequest("Re: To the woman you are becoming", body)).toBe(true);
  expect(onlyEmailUnsubscribeRequest("Re: To the woman you are becoming", body)).toBe(true);
});
it("records an opt-out but keeps an additional booking question", () => {
  const body = "Please unsubscribe me. Is my Friday appointment confirmed?";
  expect(emailUnsubscribeRequest("Re: offer", body)).toBe(true);
  expect(onlyEmailUnsubscribeRequest("Re: offer", body)).toBe(false);
});
it("does not turn a text-only opt-out into an email opt-out", () => {
  expect(emailUnsubscribeRequest("Re: offer", "Please unsubscribe me from texts but keep emails.")).toBe(false);
});
it("does not treat a negated request as an opt-out", () => {
  expect(emailUnsubscribeRequest("Re: offer", "Please do not unsubscribe me.")).toBe(false);
});
