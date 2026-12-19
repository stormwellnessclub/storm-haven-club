// Who gets the guest form message (no imports: shared with tests).
export const REMINDER_GAP_MS = 20 * 60 * 60 * 1000;

export type FormRow = {
  id: string; token: string; submitted: boolean; linkSentAt: string | null; reminderSentAt: string | null;
  log: unknown[]; isGift: boolean; email: string; ownEmail: boolean; phone: string; userId: string | null; createdAt: string;
};
export type Group = { email: string; primary: FormRow; forms: FormRow[] };

/**
 * One message per person. Seats without an email of their own go to the person who
 * reserved them, in the same single message (her link shows each guest's form).
 * unsent: anyone with a form that was never sent. reminder: sent before, at least one
 * form unanswered, and not reminded in the last 20 hours. one: that guest only.
 */
export function groupRecipients(forms: FormRow[], mode: "unsent" | "reminder" | "one", now: number, formId?: string): Group[] {
  if (mode === "one") {
    const f = forms.find((x) => x.id === formId);
    return f ? [{ email: f.email, primary: f, forms: [f] }] : [];
  }
  const byPerson = new Map<string, FormRow[]>();
  for (const f of forms) {
    const key = f.email || `form:${f.id}`;
    byPerson.set(key, [...(byPerson.get(key) ?? []), f]);
  }
  const groups: Group[] = [];
  for (const [, list] of byPerson) {
    const ordered = [...list].sort((a, b) => Number(a.isGift) - Number(b.isGift) || a.createdAt.localeCompare(b.createdAt));
    const due = mode === "unsent"
      ? ordered.filter((f) => !f.linkSentAt)
      : ordered.filter((f) => f.linkSentAt && !f.submitted
        && (!f.reminderSentAt || now - new Date(f.reminderSentAt).getTime() >= REMINDER_GAP_MS));
    if (due.length === 0) continue;
    groups.push({ email: ordered[0].email, primary: ordered[0], forms: due });
  }
  return groups;
}
