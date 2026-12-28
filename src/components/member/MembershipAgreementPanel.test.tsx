import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { MembershipAgreementState } from "@/lib/membershipAgreement";

let state: MembershipAgreementState;
vi.mock("@/hooks/useMembershipAgreement", () => ({
  useMembershipAgreement: () => ({ data: state, isLoading: false, error: null }),
  useSignMembershipAgreement: () => ({ mutate: vi.fn(), isPending: false }),
}));
import { MembershipAgreementHistory, MembershipAgreementPanel } from "./MembershipAgreementPanel";

const current = { id: "v2", label: "Membership Agreement", document_url: "/a.pdf", document_sha256: "x", introduced_at: "2026-12-20" };
const row = (id: string, version_id: string | null, signature: string) => ({
  id, version_id, document_url: null, document_sha256: null, signed_at: "2026-06-01T15:00:00Z",
  signature_mode: "typed", signature, initials: null, acknowledgment_text: null, source: "test", term_due_on: null,
});
afterEach(cleanup);

it("member sees only the signed Membership Agreement, never an earlier one", () => {
  state = { current, member_id: "m1", signed: true, required: true, history: [row("new", "v2", "New Signature"), row("old", "v1", "Old Signature")] };
  render(<MembershipAgreementPanel />);
  expect(screen.getByText("New Signature")).toBeTruthy();
  expect(screen.queryByText("Old Signature")).toBeNull();
  expect(document.body.textContent).not.toMatch(/previous|history|on file/i);
});

it("unsigned member is not told about any earlier agreement", () => {
  state = { current, member_id: "m1", signed: false, required: true, legacy_on_file: true, history: [row("old", "v1", "Old Signature")] };
  render(<MembershipAgreementPanel />);
  expect(screen.queryByText("Old Signature")).toBeNull();
  expect(document.body.textContent).not.toMatch(/previous|history|on file/i);
});

it("staff profile keeps earlier signed agreements in a closed Records on file section", () => {
  state = { current, member_id: "m1", signed: false, required: true, legacy_on_file: true, history: [row("old", "v1", "Old Signature")] };
  render(<MembershipAgreementHistory memberId="m1" />);
  expect(screen.getByText("Membership Agreement required")).toBeTruthy();
  const records = screen.getByTestId("agreement-records-on-file") as HTMLDetailsElement;
  expect(records.open).toBe(false);
  expect(records.textContent).toContain("Old Signature");
  expect(document.body.textContent).not.toMatch(/previous agreement|agreement history/i);
});

it("staff profile shows no records section when nothing earlier exists", () => {
  state = { current, member_id: "m1", signed: false, required: true, history: [] };
  render(<MembershipAgreementHistory memberId="m1" />);
  expect(screen.queryByTestId("agreement-records-on-file")).toBeNull();
  expect(document.body.textContent).not.toMatch(/previous|No .* recorded/i);
});
