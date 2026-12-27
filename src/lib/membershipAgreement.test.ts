import { it, expect } from "vitest";
import {
  agreementBlocksActivation,
  needsFirstAgreementSignature,
  type MembershipAgreementState,
} from "./membershipAgreement";
const state = {
  member_id: "m1",
  signed: false,
  onboarding_complete: false,
  overdue: true,
} as MembershipAgreementState;
it("lets staff activate a new member who has not signed yet", () =>
  expect(agreementBlocksActivation(state, true)).toBe(false));
it("does not block access or billing for an unsigned renewal", () =>
  expect(agreementBlocksActivation(state, false)).toBe(false));
it("alerts the front desk for a new member who has not signed", () =>
  expect(needsFirstAgreementSignature(state)).toBe(true));
it("stops alerting once the member has signed", () =>
  expect(
    needsFirstAgreementSignature({ ...state, signed: true, onboarding_complete: true }),
  ).toBe(false));
it("does not alert for an existing member whose earlier agreement is on file", () =>
  expect(
    needsFirstAgreementSignature({ ...state, legacy_on_file: true, onboarding_complete: true }),
  ).toBe(false));
