import { Link } from "react-router-dom";
import { Gift } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useMyGiftCards } from "@/hooks/useMyGiftCards";
import { giftEmailStatus, recentBoughtGiftCards } from "@/lib/giftCardBuyer";

/** Dashboard confirmation for gift cards the person bought recently. */
export function MyGiftCardsNotice({ basePath }: { basePath: "/portal" | "/member" }) {
  const { data: cards = [] } = useMyGiftCards();
  const recent = recentBoughtGiftCards(cards);
  if (!recent.length) return null;
  return (
    <div className="space-y-3">
      {recent.map((card) => {
        const email = giftEmailStatus(card);
        return (
          <Card key={card.id} className="border-primary/40" data-testid="my-gift-card-notice">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <Gift className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-medium">Gift card for {card.recipient_name}</p>
                  <p className="break-words text-sm">{email.line}</p>
                  {email.when && <p className="text-xs text-muted-foreground">{email.when}</p>}
                </div>
              </div>
              <Button asChild size="sm" variant="outline" className="shrink-0">
                <Link to={`${basePath}/gift-cards?card=${card.id}`}>View gift card</Link>
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
