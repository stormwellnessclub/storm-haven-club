import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Chapter, EdImage, Reveal } from "@/components/editorial/Editorial";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRoles } from "@/hooks/useUserRoles";
import { formatUsd } from "@/lib/blackFriday";
import { trackClassPassPurchased } from "@/lib/classAdEvents";
import { MOVEMENT_COPY, processingFeeCents, type MovementOfferKey } from "@/lib/movementEdit";
import reformer from "@/assets/movement/reformer-class.jpg.asset.json";
import aerobics from "@/assets/movement/aerobics-studio.jpg.asset.json";
import cycling from "@/assets/movement/cycling-studio.jpg.asset.json";
import weights from "@/assets/movement/strength-weights.jpg.asset.json";
import lockers from "@/assets/movement/locker-room.jpg.asset.json";
import gymFloor from "@/assets/movement/gym-floor.jpg.asset.json";

type Offer = { key: MovementOfferKey; name: string; price_cents: number; classes: number; is_active: boolean; starts_at: string | null; ends_at: string | null; display_order: number; audience?: string };

const PHOTOS: Record<MovementOfferKey, { src: string; alt: string }[]> = {
  discovery_pass: [{ src: reformer.url, alt: "A Reformer Pilates class at Storm Wellness Club" }],
  movement_edit: [{ src: cycling.url, alt: "The cycling studio" }, { src: weights.url, alt: "Storm dumbbells on the rack" }],
  club_experience: [{ src: gymFloor.url, alt: "The main gym floor" }, { src: lockers.url, alt: "The locker room" }],
  member_movement_edit: [{ src: reformer.url, alt: "A Reformer Pilates class at Storm Wellness Club" }, { src: cycling.url, alt: "The cycling studio" }],
};

const isLive = (o: Offer) => o.is_active && (!o.starts_at || new Date(o.starts_at) <= new Date()) && (!o.ends_at || new Date(o.ends_at) > new Date());

/** Classes part of The Seasonal Edit, showing only the chosen audience's offers (null = none chosen yet). */
export function MovementEditSection({ audience, authLink }: {
  audience: "member" | "non_member" | null;
  authLink: (mode: "signin" | "signup", hash?: string) => string;
}) {
  const { user } = useAuth();
  const { roles } = useUserRoles();
  const isStaff = roles.some((r) => ["super_admin", "admin", "manager"].includes(r));
  const [params, setParams] = useSearchParams();

  const { data: offers = [] } = useQuery({
    queryKey: ["seasonal-class-offers"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("seasonal_class_offers").select("*").order("display_order");
      if (error) throw error;
      return (data ?? []) as Offer[];
    },
  });
  const { data: blocks = {} } = useQuery({
    queryKey: ["seasonal-class-eligibility", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await (supabase as any).rpc("my_seasonal_class_offer_eligibility");
      return Object.fromEntries(((data ?? []) as { key: string; reason: string | null }[]).map((r) => [r.key, r.reason]));
    },
  });

  const [picked, setPicked] = useState<Offer | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ classes: number; expires: string } | null>(null);
  const [checking, setChecking] = useState(false);

  // Returning from Stripe: confirm the payment and show the result.
  useEffect(() => {
    const sid = params.get("session_id");
    if (params.get("movement") !== "done" || !sid) return;
    setChecking(true);
    supabase.functions.invoke("class-pass-confirm", { body: { session_id: sid } }).then(({ data }) => {
      setChecking(false);
      if (data?.pass) trackClassPassPurchased(data.pass);
      if (data?.pass) setDone({ classes: data.pass.classes_total, expires: new Date(data.pass.expires_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) });
      else if (data?.paid) setDone({ classes: 0, expires: "" });
      else setErr("We couldn't confirm your payment. If you were charged, your classes will appear in your account shortly.");
      const next = new URLSearchParams(params); next.delete("movement"); next.delete("session_id"); setParams(next, { replace: true });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const forView = (o: Offer) => (audience === "member" ? o.audience === "member" : o.audience !== "member");
  const visible = audience ? offers.filter((o) => MOVEMENT_COPY[o.key] && forView(o) && (isLive(o) || isStaff)) : [];
  if (visible.length === 0 && !done && !checking) return null;
  const anyLive = visible.some(isLive);

  async function checkout() {
    if (!picked || busy) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase.functions.invoke("seasonal-class-checkout", { body: { offerKey: picked.key, useCredit: true } });
    if (data?.success && data.url) { window.location.href = data.url; return; }
    setBusy(false);
    setErr(data?.error ?? error?.message ?? "We couldn't start checkout. Please try again.");
  }

  return (
    <div id="movement-edit" className="scroll-mt-40">
      {visible.length > 0 && <>
      <section className="container pt-8 pb-14 md:pt-16 md:pb-20">
        <Reveal>
          <Chapter n="03" label="The Movement Edit" />
          {!anyLive && isStaff && (
            <p className="mt-4 ed-caption text-muted-foreground">Staff preview — not visible to clients until turned on in Admin → Class Pass Pricing → The Seasonal Edit.</p>
          )}
          <h2 className="font-serif text-4xl leading-[1.05] md:text-6xl mt-6 max-w-4xl">More ways to move. More to experience.</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-12 text-lg leading-relaxed text-muted-foreground">
            <div className="md:col-span-7 space-y-5">
              <p>From Reformer Pilates and cycling to strength, yoga, and everything in between, discover a different approach to group fitness.</p>
              <p>Thoughtfully designed classes, experienced instructors, and intimate group settings that allow for a more personal experience.</p>
              <p className="text-foreground">
                {audience === "member"
                  ? "For The Seasonal Edit, we've curated a package for members to continue your movement journey at Storm Wellness Club."
                  : `For The Seasonal Edit, we've curated ${visible.length === 3 ? "three" : visible.length === 2 ? "two" : "these"} ways to begin your movement journey at Storm Wellness Club.`}
              </p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="hidden md:block"><EdImage src={aerobics.url} alt="The movement studio at Storm Wellness Club" className="h-[28vh] min-h-[200px] md:h-[60vh]" /></section>

      {visible.map((o, i) => {
        const c = MOVEMENT_COPY[o.key];
        const reason = user ? blocks[o.key] : null;
        const photos = PHOTOS[o.key];
        return (
          <section key={o.key} className="container py-16 md:py-24 border-b border-border last:border-b-0">
            <div className={`grid gap-10 md:grid-cols-12 md:items-start`}>
              <div className={`hidden md:grid md:col-span-5 gap-3 ${i % 2 ? "md:col-start-8 md:row-start-1" : ""}`}>
                {photos.map((p, pi) => (
                  // Photos show on larger screens only; phones go straight to the offers.
                  <div key={p.src}>
                    <EdImage src={p.src} alt={p.alt} className={photos.length > 1 ? "aspect-[4/3]" : "aspect-[4/5]"} />
                  </div>
                ))}
              </div>
              <Reveal className={`md:col-span-6 md:row-start-1 ${i % 2 ? "md:col-start-1" : "md:col-start-7"}`}>
                <p className="ed-caption text-muted-foreground">Offer {String(i + 1).padStart(2, "0")}</p>
                <h3 className="font-serif text-3xl md:text-5xl mt-3">{c.title}</h3>
                <p className="mt-3 text-sm tracking-wide">{c.headline}</p>
                <p className="mt-6 font-serif text-xl italic">{c.tagline}</p>
                <div className="mt-4 space-y-4 text-muted-foreground leading-relaxed">{c.body.map((b) => <p key={b}>{b}</p>)}</div>
                <p className="mt-8 ed-caption text-muted-foreground">Package details</p>
                <ul className="mt-3 border-t border-border">
                  {c.details.map((d) => <li key={d} className="py-2.5 border-b border-border text-sm">{d}</li>)}
                </ul>
                <div className="mt-8">
                  {!user ? (
                    <p className="text-sm text-muted-foreground">
                      {o.audience === "member" && <span className="block mb-1 text-foreground">Reserved for members.</span>}
                      <Link to={authLink("signin", "#movement-edit")} className="underline underline-offset-4 text-foreground">Sign in</Link> or{" "}
                      <Link to={authLink("signup", "#movement-edit")} className="underline underline-offset-4 text-foreground">make an account</Link> to buy.
                    </p>
                  ) : reason && isLive(o) ? (
                    <p className="text-sm text-muted-foreground">{reason}</p>
                  ) : (
                    <Button onClick={() => { setPicked(o); setErr(null); }} disabled={!isLive(o)}>{c.button}</Button>
                  )}
                  {o.key !== "member_movement_edit" && isLive(o) && (
                    <p className="mt-4 text-sm">
                      <Link to={`/shop?gift=${o.key}#gift-cards`} className="underline underline-offset-4 text-foreground">Give as a gift</Link>
                    </p>
                  )}
                </div>
              </Reveal>
            </div>
          </section>
        );
      })}
      </>}

      <Sheet open={!!picked} onOpenChange={(v) => { if (!v && !busy) setPicked(null); }}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto px-6 pb-8">
          {picked && (() => {
            const c = MOVEMENT_COPY[picked.key]; const fee = processingFeeCents(picked.price_cents);
            return (
              <div className="px-6 pb-6">
                <SheetHeader><SheetTitle className="font-serif text-2xl">{c.title}</SheetTitle><SheetDescription>Please review before continuing to payment.</SheetDescription></SheetHeader>
                <ul className="mt-4 text-sm border-t border-border">{c.details.map((d) => <li key={d} className="py-2 border-b border-border">{d}</li>)}</ul>
                <div className="mt-4 space-y-1 text-sm">
                  <div className="flex justify-between"><span>{c.title}</span><span>{formatUsd(picked.price_cents)}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>Payment processing fee</span><span>{formatUsd(fee)}</span></div>
                  <div className="flex justify-between font-medium pt-2 border-t border-border"><span>Total</span><span>{formatUsd(picked.price_cents + fee)}</span></div>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Your classes appear in your account right after payment and book through the regular class schedule.</p>
                {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
                <Button className="mt-5 w-full" onClick={checkout} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue to payment"}</Button>
              </div>
            );
          })()}
        </SheetContent>
      </Sheet>

      <Sheet open={checking || !!done} onOpenChange={(v) => { if (!v) setDone(null); }}>
        <SheetContent side="bottom" className="px-6">
          {checking ? (
            <p className="px-6 py-8 flex items-center gap-2"><Loader2 className="h-5 w-5 animate-spin" /> Confirming your payment…</p>
          ) : done && (
            <div className="px-6 py-6 space-y-4">
              <p className="flex items-start gap-2 font-serif text-2xl"><CheckCircle2 className="h-6 w-6 shrink-0 text-primary mt-1" /> Payment received</p>
              <p className="text-muted-foreground">{done.classes ? `${done.classes} classes are in your account, to use by ${done.expires}.` : "Your classes will appear in your account in a moment."}</p>
              <Button asChild className="w-full"><Link to="/schedule">Book a class</Link></Button>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
