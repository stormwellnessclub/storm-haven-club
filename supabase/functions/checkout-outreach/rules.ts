// Decides what happens to one follow-up for an unfinished checkout. No wording lives here.
export type PaymentState = "unfinished" | "completed" | "pending_payment" | "failed_payment";

/** What a Stripe payment says about a checkout that looked unfinished. */
export function classifyPayment(p: { intentStatus?: string | null; hasPaymentError?: boolean; sessionPaid?: boolean } | null): PaymentState {
  if (!p) return "unfinished";
  if (p.sessionPaid || p.intentStatus === "succeeded" || p.intentStatus === "requires_capture") return "completed";
  if (p.intentStatus === "processing") return "pending_payment";
  if (p.hasPaymentError) return "failed_payment";
  return "unfinished";
}

export type Wording = { subject: string; body: string; button: string };
export type SendFacts = {
  step: 1 | 2;
  /** Wording for this step, or null when the category is off or has none. */
  wording: Wording | null;
  journeyState: string;
  payment: PaymentState;
  /** The person already paid or booked, by the club's own records. */
  completedOnRecord: boolean;
  /** The event place, treatment time or offer can still be had. */
  available: boolean;
  unavailableReason?: string | null;
  suppressed: boolean;
  firstStepSent: boolean;
};
export type Decision =
  | { action: "send" }
  | { action: "complete" }
  | { action: "skip"; reason: string; state?: "failed_payment" | "pending_payment" | "suppressed" };

const blank = (v: string | null | undefined) => !String(v ?? "").trim();

export function decide(f: SendFacts): Decision {
  if (f.completedOnRecord || f.payment === "completed" || f.journeyState === "completed") return { action: "complete" };
  if (f.step !== 1 && f.step !== 2) return { action: "skip", reason: "over_limit" };
  if (f.step === 2 && !f.firstStepSent) return { action: "skip", reason: "first_not_sent" };
  if (!f.wording || blank(f.wording.subject) || blank(f.wording.body) || blank(f.wording.button)) return { action: "skip", reason: "category_off" };
  if (f.payment === "failed_payment") return { action: "skip", reason: "card_declined", state: "failed_payment" };
  if (f.payment === "pending_payment") return { action: "skip", reason: "payment_in_progress", state: "pending_payment" };
  if (!f.available) return { action: "skip", reason: f.unavailableReason || "no_longer_available", state: "suppressed" };
  if (f.suppressed) return { action: "skip", reason: "unsubscribed_or_blocked", state: "suppressed" };
  return { action: "send" };
}

/** Fills {first_name}, {item}, {date} and {time} in the owner's wording. Unknown tokens are left as typed. */
export function fill(text: string, v: { firstName?: string | null; item?: string | null; date?: string | null; time?: string | null }): string {
  return String(text ?? "")
    .replace(/\{first_name\}/g, v.firstName?.trim() || "")
    .replace(/\{item\}/g, v.item?.trim() || "")
    .replace(/\{date\}/g, v.date || "")
    .replace(/\{time\}/g, v.time || "");
}

/** True when the wording names a date or time, so it must not go out once that slot is gone. */
export const namesDateOrTime = (w: Wording) => /\{date\}|\{time\}/.test(`${w.subject} ${w.body}`);

export const SECOND_DELAY_HOURS = 24;
