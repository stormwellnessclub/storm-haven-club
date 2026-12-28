import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const state = vi.hoisted(() => ({ value: null as any }));
vi.mock("@/hooks/useMembershipAgreement", () => ({
  useMembershipAgreement: () => ({ data: state.value }),
}));
vi.mock("@/lib/membershipAgreementActivation", () => ({ applicationHasCurrentAgreement: vi.fn() }));
vi.mock("@/lib/pdfAssets", () => ({ resolvePdfUrl: (u: string) => u }));

import { MembershipAgreementDeskNotice } from "./MembershipAgreementDeskNotice";

const base = { member_id: "m1", signed: false, required: true, onboarding_complete: false, history: [], current: { id: "v1", document_url: "https://example.com/agreement.pdf" } };
const show = () => render(<QueryClientProvider client={new QueryClient()}><MembershipAgreementDeskNotice memberId="m1" /></QueryClientProvider>);

describe("front desk Membership Agreement notice", () => {
  beforeEach(() => { state.value = null; });
  it("alerts staff when a new member has not signed, with the agreement to open", () => {
    state.value = base;
    show();
    expect(screen.getByRole("alert").textContent).toContain("Needs to sign Membership Agreement");
    expect(screen.getByRole("link", { name: "Open Membership Agreement" }).getAttribute("href")).toBe("https://example.com/agreement.pdf");
  });
  it("disappears once the member has signed", () => {
    state.value = { ...base, signed: true, required: false, onboarding_complete: true };
    show();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("never shows another member's status", () => {
    state.value = { ...base, member_id: "someone-else" };
    show();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
