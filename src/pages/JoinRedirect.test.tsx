import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import JoinRedirect from "./JoinRedirect";
import Referrals from "./member/Referrals";

vi.mock("@/components/member/MemberLayout", () => ({ MemberLayout: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/hooks/useReferralData", () => ({
  useReferralData: () => ({ referralCode: "STM-TEST-1234", referrals: [], transactions: [], submitReferral: {}, redeemPoints: {}, pointsBalance: 0, successfulReferrals: 0 }),
}));
afterEach(cleanup);
const Where = () => { const l = useLocation(); return <p>{l.pathname + l.search + l.hash}</p>; };

it("sends old /join links to the application page with the referral code kept", () => {
  render(<MemoryRouter initialEntries={["/join?ref=STM-TEST-1234&utm_source=text"]}><Routes>
    <Route path="/join" element={<JoinRedirect />} /><Route path="/apply" element={<Where />} />
  </Routes></MemoryRouter>);
  expect(screen.getByText("/apply?ref=STM-TEST-1234&utm_source=text")).toBeTruthy();
});

it("copies a referral link to the application page", () => {
  const writeText = vi.fn();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  render(<MemoryRouter><Referrals /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Share referral link" }));
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/apply?ref=STM-TEST-1234`);
});
