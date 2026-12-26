import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Download, Loader2, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { GiftCardPreview } from "@/components/gift-cards/GiftCardPreview";
import type { MyGiftCardRow } from "@/hooks/useMyGiftCards";
import { buildGiftCardPdf, giftCardFileName, loadGiftCardLogo } from "@/lib/giftCardPdf";
import { deliverFile } from "@/lib/downloadFile";
import { giftEmailStatus } from "@/lib/giftCardBuyer";

type Check = { download: string | null; sendRecipient: string | null; sendMe: string | null; senderName?: string; myEmail?: string };

/** The buyer's own gift card: view it, download it, or email it. The server decides what is allowed. */
export function BuyerGiftCardDialog({ card, onClose }: { card: MyGiftCardRow | null; onClose: () => void }) {
  const qc = useQueryClient();
  const check = useQuery({
    queryKey: ["gift-card-buyer-check", card?.id],
    enabled: !!card,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("gift-card-buyer", { body: { giftCardId: card!.id, action: "check" } });
      if (error) throw error;
      if (data?.success !== true) throw new Error(typeof data?.error === "string" ? data.error : "Could not load this gift card");
      return data as Check;
    },
  });
  // Loaded ahead of time so Download works the instant it is tapped.
  const logo = useQuery({ queryKey: ["gift-card-pdf-logo"], queryFn: loadGiftCardLogo, staleTime: Infinity });

  const send = useMutation({
    mutationFn: async (action: "send_recipient" | "send_me") => {
      const { data, error } = await supabase.functions.invoke("gift-card-buyer", { body: { giftCardId: card!.id, action } });
      if (error) throw error;
      if (data?.success !== true) throw new Error(typeof data?.error === "string" ? data.error : "The email didn't send. Please try again.");
      return data as { sentTo: string };
    },
    onSuccess: (d) => {
      toast.success(`Gift card emailed to ${d.sentTo}`);
      qc.invalidateQueries({ queryKey: ["portal-gift-cards"] });
      qc.invalidateQueries({ queryKey: ["gift-card-buyer-check", card?.id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const allowed = check.data;
  const senderName = allowed?.senderName || "You";
  const email = card ? giftEmailStatus(card) : null;
  const pending = send.isPending ? send.variables : null;

  const download = () => {
    if (!card || !allowed || allowed.download) return;
    void deliverFile(buildGiftCardPdf({ ...card, senderName }, logo.data), giftCardFileName(card.code));
  };

  return (
    <Dialog open={!!card} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Gift Card</DialogTitle>
          <DialogDescription>
            {email ? `${email.line}${email.when ? ` · ${email.when}` : ""}` : ""}
          </DialogDescription>
        </DialogHeader>
        {card && (
          <>
            <GiftCardPreview
              amountCents={card.amount_cents}
              serviceLabel={card.service_label}
              hideAmount={card.hide_amount}
              recipientName={card.recipient_name}
              senderName={senderName}
              customMessage={card.custom_message || undefined}
              code={card.code}
              scheduledSendAt={card.scheduled_send_at}
              expiresAt={card.expires_at}
            />
            {check.isLoading ? (
              <div className="flex justify-center py-2 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>
            ) : check.isError || !allowed ? (
              <p className="text-sm text-destructive">We couldn&apos;t load the options for this gift card. Please close and try again.</p>
            ) : (
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button onClick={download} disabled={!!allowed.download}>
                    <Download className="mr-1 h-4 w-4" /> Download
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => { navigator.clipboard.writeText(card.code); toast.success("Code copied"); }}
                  >
                    <Copy className="mr-1 h-4 w-4" /> Copy code
                  </Button>
                  <Button variant="outline" disabled={!!allowed.sendRecipient || send.isPending} onClick={() => send.mutate("send_recipient")}>
                    {pending === "send_recipient" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />} Email it again
                  </Button>
                  <Button variant="outline" disabled={!!allowed.sendMe || send.isPending} onClick={() => send.mutate("send_me")}>
                    {pending === "send_me" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Mail className="mr-1 h-4 w-4" />} Email a copy to me
                  </Button>
                </div>
                {[...new Set([allowed.download, allowed.sendRecipient, allowed.sendMe].filter(Boolean))].map((reason) => (
                  <p key={reason} className="text-xs text-muted-foreground">{reason}</p>
                ))}
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
