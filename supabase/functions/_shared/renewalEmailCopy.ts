// Wording for pre-charge reminders and the card-expiry notice. Pure, so tests can
// check it. DRAFT copy from the Dec 2026 audit, written plainly for the owner to
// approve or rework before it goes live.
//
// Rules from the audit:
// - Never "renews": members read it as "your membership is ending, decide now".
// - One name for the yearly fee, matching the signed agreement: "Annual Club Fee".
// - Say the membership simply continues and nothing is needed.
// - The amount is the real charge from Stripe; when it is unknown, leave it out
//   rather than show a wrong number.

export interface ReminderCopyInput {
  amount?: number | string | null;
  charge_date?: string | null;
  card_brand?: string | null;
  card_last4?: string | null;
}

function money(amount: number | string | null | undefined): string | null {
  const n = Number(amount);
  return amount != null && amount !== "" && Number.isFinite(n) && n > 0 ? `$${n.toFixed(2)}` : null;
}

function cardPhrase(brand?: string | null, last4?: string | null): string {
  const b = brand ? brand.charAt(0).toUpperCase() + brand.slice(1) : null;
  if (b && last4) return `your ${b} ending in ${last4}`;
  if (last4) return `your card ending in ${last4}`;
  return "the card on file";
}

export function renewalReminderCopy(type: string, d: ReminderCopyInput): { subject: string; body: string } {
  const amt = money(d.amount);
  const date = d.charge_date || "your next billing date";
  const card = cardPhrase(d.card_brand, d.card_last4);
  const continues = "Your membership continues as usual, and there is nothing you need to do.";

  switch (type) {
    case "renewal_monthly_dues_3day":
      return {
        subject: `Your Storm dues on ${date}`,
        body: `A note ahead of your monthly dues${amt ? ` of ${amt}` : ""}, which will be charged on <strong>${date}</strong> to ${card}. ${continues}`,
      };
    case "renewal_annual_dues_14day":
      return {
        subject: `Your Storm annual dues on ${date}`,
        body: `Your annual membership dues${amt ? ` of ${amt}` : ""} for the coming year will be charged on <strong>${date}</strong> to ${card}. ${continues}`,
      };
    case "renewal_annual_fee_14day":
      return {
        subject: `Your yearly Initiation Fee on ${date}`,
        body: `Your yearly Initiation Fee${amt ? ` of ${amt}` : ""} will be charged on <strong>${date}</strong> to ${card}. This is the yearly fee in your membership agreement, separate from your dues. ${continues}`,
      };
    case "renewal_annual_fee_3day":
      return {
        subject: `Reminder: your yearly Initiation Fee on ${date}`,
        body: `A short reminder that your yearly Initiation Fee${amt ? ` of ${amt}` : ""} will be charged on <strong>${date}</strong> to ${card}. If you would like to use a different card, please update it before then.`,
      };
    default:
      throw new Error(`Unknown reminder type: ${type}`);
  }
}

export interface CardExpiringInput {
  card_brand?: string | null;
  card_last4?: string | null;
  exp_month?: number | string | null;
  exp_year?: number | string | null;
  days_out?: number | string | null;
}

export function cardExpiringCopy(d: CardExpiringInput): { subject: string; intro: string; urgency: string } {
  const mm = String(d.exp_month ?? "").padStart(2, "0");
  const yy = String(d.exp_year ?? "").slice(-2);
  const exp = mm && yy ? `${mm}/${yy}` : "soon";
  const last4 = d.card_last4 || "••••";
  const brand = d.card_brand ? d.card_brand.charAt(0).toUpperCase() + d.card_brand.slice(1) : "Card";
  const days = Number(d.days_out ?? 60);
  return {
    subject: `Your card ending in ${last4} expires ${exp}`,
    intro: `The card we charge for your Storm membership, ${brand} ending in ${last4}, expires ${exp}. Your membership itself is not changing; this is only about the card.`,
    urgency: days <= 7
      ? "Please update it this week so your next payment goes through."
      : "Updating it now keeps your next payment from being declined.",
  };
}
