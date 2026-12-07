// Member price covers only the member's own seat; every seat for someone else is non-member price.
export type EventSeatType = "member" | "non_member";

export function eventSeatTypes(opts: {
  isMember: boolean;
  quantity: number;
  buyerEmail?: string | null;
  attendeeEmails?: Array<string | null> | null; // present when buying for named people
}): EventSeatType[] {
  const qty = Math.max(1, Math.floor(opts.quantity));
  if (!opts.isMember) return Array(qty).fill("non_member");
  if (opts.attendeeEmails && opts.attendeeEmails.length > 0) {
    const buyer = (opts.buyerEmail || "").trim().toLowerCase();
    let used = false;
    return opts.attendeeEmails.slice(0, qty).map((e) => {
      const isSelf = !used && !!buyer && (e || "").trim().toLowerCase() === buyer;
      if (isSelf) used = true;
      return isSelf ? "member" : "non_member";
    });
  }
  return Array.from({ length: qty }, (_, i) => (i === 0 ? "member" : "non_member"));
}

export function eventSeatSummary(types: EventSeatType[], memberCents: number, nonMemberCents: number) {
  const memberCount = types.filter((t) => t === "member").length;
  const nonMemberCount = types.length - memberCount;
  return {
    memberCount,
    nonMemberCount,
    totalCents: memberCount * memberCents + nonMemberCount * nonMemberCents,
  };
}

export function eventSeatDescription(title: string, memberCount: number, nonMemberCount: number, buyerIsMember: boolean) {
  const parts: string[] = [];
  if (memberCount) parts.push(`${memberCount} × Member`);
  if (nonMemberCount) parts.push(`${nonMemberCount} × ${buyerIsMember ? "Guest of member (non-member price)" : "Non-Member"}`);
  return `Event Ticket — ${title} — ${parts.join(" + ")}`;
}
