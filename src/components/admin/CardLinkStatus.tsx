import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";

export const cardLinkStatusKey = (userId?: string | null) => ["staff-card-link-status", userId];

export type CardLinkResult = {
  status: string; sent_at: string; completed_at: string | null;
  card_brand: string | null; card_last4: string | null; decline_code: string | null; decline_message: string | null;
};

/** Plain wording for the latest emailed card link: waiting, saved, or declined with the bank's reason. */
export function cardLinkSummary(r: CardLinkResult): { tone: "waiting" | "saved" | "declined"; text: string } {
  if (r.status === "succeeded") {
    return { tone: "saved", text: `Card saved${r.card_last4 ? ` (${r.card_brand || "card"} ending ${r.card_last4})` : ""}` };
  }
  if (r.status === "failed") {
    return { tone: "declined", text: `Card declined by the bank — nothing was charged. ${r.decline_message || "The bank gave no reason."}` };
  }
  return { tone: "waiting", text: "Waiting — the client has not saved a card yet" };
}

/** Shows staff what happened to the last "save your card" link emailed to this client. */
export function CardLinkStatus({ userId }: { userId?: string | null }) {
  const { data, isError } = useQuery({
    queryKey: cardLinkStatusKey(userId),
    enabled: !!userId,
    refetchInterval: 20000,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("staff_card_link_status", { p_user_id: userId });
      if (error) throw error;
      return ((data ?? [])[0] as CardLinkResult | undefined) ?? null;
    },
  });
  if (isError) return <p className="text-sm text-destructive" role="status">Could not check the card link result.</p>;
  if (!data) return null;
  const s = cardLinkSummary(data);
  const color = s.tone === "saved" ? "text-green-700" : s.tone === "declined" ? "text-destructive" : "text-amber-700";
  return (
    <div className="rounded-md border bg-background p-3 text-sm" role="status">
      <p className="text-muted-foreground">Card link sent {format(new Date(data.sent_at), "MMM d, yyyy h:mm a")}</p>
      <p className={`font-medium ${color}`}>{s.text}</p>
    </div>
  );
}
