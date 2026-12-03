import { Link } from "react-router-dom";
import { Sparkles, Copy } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useMySpaCredits } from "@/hooks/useMySpaCredits";

const usd = (c: number) => `$${(c / 100).toFixed(2)}`;

export function MySpaCreditCard() {
  const { data: credits = [] } = useMySpaCredits();
  if (credits.length === 0) return null;
  const total = credits.reduce((s, c) => s + c.balance_cents, 0);

  return (
    <Card className="border-primary/30" data-testid="my-spa-credit">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-primary" />
          Your Spa Credit
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">Available</span>
          <span className="text-xl font-semibold tabular-nums">{usd(total)}</span>
        </div>
        {credits.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
            <div className="min-w-0">
              <div className="font-mono text-sm">{c.code}</div>
              <div className="text-xs text-muted-foreground">{usd(c.balance_cents)} left</div>
            </div>
            <Button
              variant="ghost" size="sm"
              onClick={() => { navigator.clipboard?.writeText(c.code); toast.success("Code copied"); }}
            >
              <Copy className="mr-1 h-3.5 w-3.5" /> Copy
            </Button>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">Enter the code at checkout when you book your next spa visit.</p>
        <Button asChild size="sm" className="w-full">
          <Link to="/spa">Book with this credit</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
