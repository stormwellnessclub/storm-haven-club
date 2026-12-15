import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserMembership } from "@/hooks/useUserMembership";
import { formatUsd } from "@/lib/blackFriday";
import { MOVEMENT_COPY, processingFeeCents } from "@/lib/movementEdit";

type Offer = { key: "discovery_pass"; price_cents: number; classes: number; is_active: boolean; starts_at: string | null; ends_at: string | null };

const isLive = (o: Offer) => o.is_active && (!o.starts_at || new Date(o.starts_at) <= new Date()) && (!o.ends_at || new Date(o.ends_at) > new Date());

/**
 * The Discovery Pass on the class schedule, for people new to Storm classes.
 * Prices, dates and the first-time rule come from the database; the checkout
 * returns to /schedule, where the existing return handler confirms the pass.
 */
export function DiscoveryPassOffer() {
  const { user } = useAuth();
  const { data: membership } = useUserMembership();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const { data: offer } = useQuery({
    queryKey: ["seasonal-class-offer", "discovery_pass"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("seasonal_class_offers").select("*").eq("key", "discovery_pass").maybeSingle();
      if (error) throw error;
      return (data ?? null) as Offer | null;
    },
  });
  const { data: reason, isLoading: checkingEligibility } = useQuery({
    queryKey: ["seasonal-class-eligibility", user?.id, "discovery_pass"],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await (supabase as any).rpc("my_seasonal_class_offer_eligibility");
      const row = ((data ?? []) as { key: string; reason: string | null }[]).find((r) => r.key === "discovery_pass");
      return row?.reason ?? null;
    },
  });

  // Only for people new to classes: hidden for members and anyone who already took a class.
  if (!offer || !isLive(offer) || membership || (user && (checkingEligibility || reason))) return null;

  const c = MOVEMENT_COPY.discovery_pass;
  const fee = processingFeeCents(offer.price_cents);
  const back = encodeURIComponent("/schedule#discovery-pass");

  async function checkout() {
    if (busy) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase.functions.invoke("seasonal-class-checkout", { body: { offerKey: "discovery_pass", returnTo: "schedule", useCredit: true } });
    if (data?.success && data.url) { window.location.href = data.url; return; }
    setBusy(false);
    setErr(data?.error ?? error?.message ?? "We couldn't start checkout. Please try again.");
  }

  return (
    <section id="discovery-pass" className="scroll-mt-28 bg-background pb-10">
      <div className="container mx-auto px-6 md:px-12">
        <div className="border-y border-border py-8 md:flex md:items-end md:justify-between md:gap-10">
          <div className="max-w-2xl">
            <p className="ed-caption text-muted-foreground">New to Storm classes</p>
            <h2 className="font-serif text-3xl md:text-4xl mt-3">{c.title} — {offer.classes} classes for {formatUsd(offer.price_cents)}</h2>
            <p className="mt-3 text-muted-foreground leading-relaxed">{c.tagline} Use your three group fitness classes within 21 days of purchase.</p>
            <p className="mt-2 text-sm text-muted-foreground">For first-time class guests. One per person.</p>
          </div>
          <div className="mt-6 md:mt-0 shrink-0">
            {user ? (
              <Button variant="gold" onClick={() => { setErr(null); setOpen(true); }}>Get the Discovery Pass</Button>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Button asChild variant="gold"><Link to={`/auth?mode=signup&redirect=${back}`}>Get the Discovery Pass</Link></Button>
                <Button asChild variant="outline"><Link to={`/auth?redirect=${back}`}>Sign in</Link></Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Sheet open={open} onOpenChange={(v) => { if (!v && !busy) setOpen(false); }}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto px-6 pb-8">
          <div className="px-6 pb-6">
            <SheetHeader><SheetTitle className="font-serif text-2xl">{c.title}</SheetTitle><SheetDescription>Please review before continuing to payment.</SheetDescription></SheetHeader>
            <ul className="mt-4 text-sm border-t border-border">{c.details.map((d) => <li key={d} className="py-2 border-b border-border">{d}</li>)}</ul>
            <div className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between"><span>{c.title}</span><span>{formatUsd(offer.price_cents)}</span></div>
              <div className="flex justify-between text-muted-foreground"><span>Payment processing fee</span><span>{formatUsd(fee)}</span></div>
              <div className="flex justify-between font-medium pt-2 border-t border-border"><span>Total</span><span>{formatUsd(offer.price_cents + fee)}</span></div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Your classes appear in your account right after payment and book through this schedule.</p>
            {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
            <Button className="mt-5 w-full" onClick={checkout} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue to payment"}</Button>
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}
