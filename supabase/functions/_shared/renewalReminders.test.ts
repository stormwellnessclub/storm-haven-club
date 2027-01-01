import { describe, it, expect } from "vitest";
import {
  formatLongDate,
  freezeCovers,
  pickCardTouchpoint,
  planReminders,
  reminderTargetDates,
  subscriptionWillCharge,
} from "./renewalReminders";
import { cardExpiringCopy, renewalReminderCopy } from "./renewalEmailCopy";

const monthly = { is_founding_member: false, billing_type: "monthly", next_billing_date: null, next_annual_fee_date: null };
const today = "2026-12-19";

describe("planReminders", () => {
  it("sends monthly dues 3 days before, not 14", () => {
    expect(planReminders({ ...monthly, next_billing_date: "2026-12-22" }, today).map((r) => r.reminderType)).toEqual(["monthly_dues_3day"]);
    expect(planReminders({ ...monthly, next_billing_date: "2027-01-02" }, today)).toEqual([]);
  });

  it("sends founding and annual members no dues notice while that email is off", () => {
    const founder = { ...monthly, is_founding_member: true, next_billing_date: "2027-01-02" };
    expect(planReminders(founder, today)).toEqual([]);
    expect(planReminders({ ...founder, next_billing_date: "2026-12-22" }, today)).toEqual([]);
    expect(planReminders({ ...monthly, billing_type: "Annual", next_billing_date: "2027-01-02" }, today)).toEqual([]);
  });

  it("sends the Initiation Fee notice at 14 and 3 days and previews the fee subscription", () => {
    const at14 = planReminders({ ...monthly, next_annual_fee_date: "2027-01-02" }, today);
    expect(at14).toEqual([{ reminderType: "annual_fee_14day", emailType: "renewal_annual_fee_14day", chargeDate: "2027-01-02", subscription: "annual_fee" }]);
    expect(planReminders({ ...monthly, next_annual_fee_date: "2026-12-22" }, today)[0].reminderType).toBe("annual_fee_3day");
    expect(planReminders({ ...monthly, next_annual_fee_date: "2027-01-09" }, today)).toEqual([]);
  });

  it("a freeze covering the charge date silences dues but not the Initiation Fee", () => {
    const m = { ...monthly, next_billing_date: "2026-12-22", next_annual_fee_date: "2026-12-22" };
    const running = [{ start: "2026-12-01", end: "2027-01-31" }];
    expect(planReminders(m, today, running).map((r) => r.reminderType)).toEqual(["annual_fee_3day"]);
  });

  it("an approved freeze that starts after the charge date does not silence dues", () => {
    const m = { ...monthly, next_billing_date: "2026-12-22" };
    expect(planReminders(m, today, [{ start: "2026-12-26", end: "2027-02-26" }])).toHaveLength(1);
  });

  it("looks for charge dates 3 and 14 days out, across the year end", () => {
    expect(reminderTargetDates("2026-12-30")).toEqual(["2027-01-02", "2027-01-13"]);
  });
});

describe("freezeCovers", () => {
  it("treats an open-ended freeze as covering every later date", () => {
    expect(freezeCovers([{ start: "2026-12-01", end: null }], "2027-06-01")).toBe(true);
    expect(freezeCovers([{ start: "2026-12-01", end: "2026-12-31" }], "2027-01-01")).toBe(false);
  });
});

describe("subscriptionWillCharge", () => {
  const base = { status: "active", pause_collection: null, cancel_at_period_end: false, cancel_at: null };
  it("only announces charges Stripe will really make", () => {
    expect(subscriptionWillCharge(base, "2027-01-09")).toBe(true);
    expect(subscriptionWillCharge({ ...base, pause_collection: { behavior: "void" } }, "2027-01-09")).toBe(false);
    expect(subscriptionWillCharge({ ...base, cancel_at_period_end: true }, "2027-01-09")).toBe(false);
    expect(subscriptionWillCharge({ ...base, status: "canceled" }, "2027-01-09")).toBe(false);
  });
  it("skips when a scheduled cancellation lands on or before the charge date", () => {
    const jan9 = Date.UTC(2027, 0, 9, 5) / 1000;
    expect(subscriptionWillCharge({ ...base, cancel_at: jan9 }, "2027-01-09")).toBe(false);
    expect(subscriptionWillCharge({ ...base, cancel_at: jan9 }, "2027-01-08")).toBe(true);
  });
});

describe("pickCardTouchpoint", () => {
  it("picks the nearest notice, so 30- and 7-day notices are reachable", () => {
    expect(pickCardTouchpoint(55)?.days).toBe(60);
    expect(pickCardTouchpoint(30)?.days).toBe(30);
    expect(pickCardTouchpoint(10)?.days).toBe(30);
    expect(pickCardTouchpoint(7)?.days).toBe(7);
    expect(pickCardTouchpoint(0)?.days).toBe(7);
    expect(pickCardTouchpoint(-1)).toBeNull();
    expect(pickCardTouchpoint(61)).toBeNull();
  });
  it("texts only at 30 and 7 days", () => {
    expect(pickCardTouchpoint(45)?.sms).toBe(false);
    expect(pickCardTouchpoint(20)?.sms).toBe(true);
  });
});

describe("formatLongDate", () => {
  it("formats plain and timestamp dates without shifting the day", () => {
    expect(formatLongDate("2027-01-09")).toBe("January 9, 2027");
    expect(formatLongDate("2027-01-09T00:00:00+00:00")).toBe("January 9, 2027");
    expect(formatLongDate(null)).toBeNull();
  });
});

describe("reminder wording", () => {
  const types = ["renewal_monthly_dues_3day", "renewal_annual_dues_14day", "renewal_annual_fee_14day", "renewal_annual_fee_3day"];
  const input = { amount: 309.27, charge_date: "January 9, 2027", card_brand: "visa", card_last4: "4242" };

  it("never says renew, and always calls the fee the Initiation Fee", () => {
    for (const t of types) {
      const { subject, body } = renewalReminderCopy(t, input);
      expect(`${subject} ${body}`.toLowerCase()).not.toMatch(/renew/);
      expect(`${subject} ${body}`.toLowerCase()).not.toMatch(/annual (club )?fee/);
    }
    expect(renewalReminderCopy("renewal_annual_fee_14day", input).body).toContain("Initiation Fee of $309.27");
  });

  it("shows the exact Stripe amount and card, and leaves the amount out when unknown", () => {
    expect(renewalReminderCopy("renewal_monthly_dues_3day", input).body).toContain("$309.27");
    expect(renewalReminderCopy("renewal_monthly_dues_3day", input).body).toContain("your Visa ending in 4242");
    const noAmount = renewalReminderCopy("renewal_annual_fee_14day", { ...input, amount: null }).body;
    expect(noAmount).toContain("Your yearly Initiation Fee will be charged");
    expect(noAmount).not.toMatch(/\$/);
  });

  it("card email says the membership is not changing", () => {
    const c = cardExpiringCopy({ card_brand: "visa", card_last4: "4242", exp_month: 1, exp_year: 2027, days_out: 60 });
    expect(c.subject).toBe("Your card ending in 4242 expires 01/27");
    expect(c.intro).toContain("Your membership itself is not changing");
  });
});
