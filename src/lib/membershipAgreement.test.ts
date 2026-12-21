import { it, expect } from "vitest";
import {
  agreementBlocksActivation,
  type MembershipAgreementState,
} from "./membershipAgreement";
const state = {
  signed: false,
  onboarding_complete: false,
  overdue: true,
} as MembershipAgreementState;
it("requires a saved agreement for initial activation", () =>
  expect(agreementBlocksActivation(state, true)).toBe(true));
it("does not block access or billing for an unsigned renewal", () =>
  expect(agreementBlocksActivation(state, false)).toBe(false));
it("does not ask for duplicate acceptance already carried from the application", () =>
  expect(
    agreementBlocksActivation(
      { ...state, signed: true, onboarding_complete: true },
      true,
    ),
  ).toBe(false));
