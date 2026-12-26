import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { format } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SEOHead } from "@/components/SEOHead";
import { Layout } from "@/components/Layout";
import { StripeProvider } from "@/components/StripeProvider";
import { GiftCardDeliveryNotice } from "@/components/gift-cards/GiftCardDeliveryNotice";
import { GiftCardPreview } from "@/components/gift-cards/GiftCardPreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { trackMetaEvent } from "@/lib/metaPixel";
import { CalendarIcon, CheckCircle2, Copy, Gift, Loader2, Mail } from "lucide-react";
import { SpaServiceGrid, TherapistTipPicker } from "@/components/gift-cards/SpaGiftPicker";
import { useUserMembership } from "@/hooks/useUserMembership";
import { memberPriceLabel, memberTierRate } from "@/lib/spaPackages";

const AMOUNT_PRESETS = [50, 100, 150, 250];

// Massage and class gifts come from the Seasonal Edit gift offers.
const SERVICE_PRESETS = [
  { label: "5-Class Pack", amount: 150, blurb: "Reformer, cycling or mat pilates" },
];

const DRAFT_KEY = "gift_card_draft_v1";

type GiftOffer = {
  id: string;
  label: string;
  blurb: string | null;
  price_cents: number;
  ends_at: string | null;
  class_offer_key: string | null;
};

/** Massage gifts on offer right now (the database only returns ones that are on and within their dates). */
function useGiftOffers() {
  return useQuery({
    queryKey: ["gift-card-offers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gift_card_offers")
        .select("id, label, blurb, price_cents, ends_at, class_offer_key")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (error) throw error;
      const now = Date.now();
      return ((data ?? []) as GiftOffer[]).filter((o) => !o.ends_at || new Date(o.ends_at).getTime() > now);
    },
  });
}

type Draft = {
  mode: "amount" | "service" | "spa";
  amount: number;
  spaServiceId?: string | null;
  giftOfferId?: string | null;
  tipCents?: number;
  serviceLabel: string | null;
  recipientName: string;
  recipientEmail: string;
  customMessage: string;
  scheduleEnabled: boolean;
  scheduleDate?: string;
  scheduleTime: string;
};

export default function GiftCardStore({ embedded = false }: { embedded?: boolean } = {}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const Wrap = embedded ? Fragment : Layout;

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [isAuthed, setIsAuthed] = useState(false);
  const [buyerName, setBuyerName] = useState("");

  const [mode, setMode] = useState<"amount" | "service" | "spa">("amount");
  const [spaServiceId, setSpaServiceId] = useState<string | null>(null);
  const [giftOfferId, setGiftOfferId] = useState<string | null>(null);
  const { data: giftOffers = [] } = useGiftOffers();
  // Members pay massage gift prices less their spa tier discount (checked again at checkout).
  const { data: membership } = useUserMembership();
  const giftTierRate = membership ? memberTierRate(membership.membership_type) : 0;
  // Member price is only for a member's own massage; gifts for someone else pay the listed price (checked again at checkout).
  const [forSelf, setForSelf] = useState(false);
  const memberPriceCents = (o: GiftOffer) => Math.round(o.price_cents * (1 - giftTierRate));
  const giftPriceCents = (o: GiftOffer) => (o.class_offer_key || !(forSelf && giftTierRate > 0) ? o.price_cents : memberPriceCents(o));
  const massageOffers = giftOffers.filter((o) => !o.class_offer_key);
  const classOffers = giftOffers.filter((o) => !!o.class_offer_key);
  const fmtGift = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
  const [tipCents, setTipCents] = useState(0);
  const [amount, setAmount] = useState(100);
  const [customAmount, setCustomAmount] = useState("");
  const [serviceLabel, setServiceLabel] = useState<string | null>(null);
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [customMessage, setCustomMessage] = useState("");
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleDate, setScheduleDate] = useState<Date | undefined>(undefined);
  const [scheduleTime, setScheduleTime] = useState("09:00");

  const [submitting, setSubmitting] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentIntentId, setPaymentIntentId] = useState<string | null>(null);
  const [purchased, setPurchased] = useState<null | {
    code: string;
    amountCents: number;
    recipientName: string;
    scheduled: boolean;
    scheduledSendAt?: string | null;
    emailSent: boolean;
    emailFailed: boolean;
    recipientEmail: string;
    tipCents: number;
    serviceLabel: string | null;
  }>(null);

  const [deliveryCheck, setDeliveryCheck] = useState<null | { paymentIntentId: string; clientSecret: string; startedAt: number }>(null);

  // Restore a draft after sign-in
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      const user = data?.user;
      setIsAuthed(!!user);
      setCheckingAuth(false);
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("first_name, last_name")
          .eq("user_id", user.id)
          .maybeSingle();
        setBuyerName(
          [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() || user.email || "",
        );
      }
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        try {
          const d = JSON.parse(raw) as Draft;
          setMode(d.mode);
          setAmount(d.amount);
          setServiceLabel(d.serviceLabel);
          setSpaServiceId(d.spaServiceId ?? null);
          setGiftOfferId(d.giftOfferId ?? null);
          setTipCents(d.tipCents ?? 0);
          setRecipientName(d.recipientName);
          setRecipientEmail(d.recipientEmail);
          setCustomMessage(d.customMessage);
          setScheduleEnabled(d.scheduleEnabled);
          setScheduleDate(d.scheduleDate ? new Date(d.scheduleDate) : undefined);
          setScheduleTime(d.scheduleTime);
        } catch {
          /* ignore */
        }
        sessionStorage.removeItem(DRAFT_KEY);
      }
    })();
  }, []);

  const scheduledSendAt = useMemo(() => {
    if (!scheduleEnabled || !scheduleDate) return null;
    const [h, m] = scheduleTime.split(":").map((n) => parseInt(n, 10));
    const d = new Date(scheduleDate);
    d.setHours(h || 9, m || 0, 0, 0);
    return d;
  }, [scheduleEnabled, scheduleDate, scheduleTime]);

  const selectedGiftOffer = mode === "service" && giftOfferId ? giftOffers.find((o) => o.id === giftOfferId) : undefined;
  const isMassageOffer = !!selectedGiftOffer && !selectedGiftOffer.class_offer_key;
  const memberSelf = isMassageOffer && giftTierRate > 0 && forSelf;
  const amountCents = selectedGiftOffer ? giftPriceCents(selectedGiftOffer) : Math.round(amount * 100);
  const tipAllowed = mode === "spa" || (mode === "service" && !!selectedGiftOffer && !selectedGiftOffer.class_offer_key);
  const effectiveTipCents = tipAllowed ? tipCents : 0;
  const totalCents = amountCents + effectiveTipCents;
  const validAmount = amount >= 25 && amount <= 1000;

  const saveDraft = () => {
    const draft: Draft = {
      mode,
      amount,
      serviceLabel,
      spaServiceId,
      giftOfferId,
      tipCents,
      recipientName,
      recipientEmail,
      customMessage,
      scheduleEnabled,
      scheduleDate: scheduleDate?.toISOString(),
      scheduleTime,
    };
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  };

  const startCheckout = async () => {
    if (mode === "spa" && !spaServiceId) return toast.error("Choose a spa service");
    if (!validAmount) return toast.error("Choose an amount between $25 and $1,000");
    if (!memberSelf && !recipientName.trim()) return toast.error("Enter the recipient's name");
    if (!memberSelf && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())) {
      return toast.error("Enter a valid recipient email");
    }
    if (!memberSelf && scheduleEnabled && (!scheduledSendAt || scheduledSendAt.getTime() <= Date.now())) {
      return toast.error("Pick a future send date and time");
    }
    if (!isAuthed) {
      saveDraft();
      toast.info("Sign in to complete your gift card purchase");
      navigate(`/auth?redirect=${encodeURIComponent("/gift-cards")}`);
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-gift-card-checkout", {
        body: {
          amountCents,
          recipientName: memberSelf ? buyerName : recipientName.trim(),
          recipientEmail: memberSelf ? "" : recipientEmail.trim(),
          forSelf: memberSelf || undefined,
          customMessage: memberSelf ? undefined : customMessage.trim() || undefined,
          serviceLabel: mode !== "amount" ? serviceLabel : undefined,
          spaServiceId: mode === "spa" ? spaServiceId : undefined,
          giftOfferId: mode === "service" && giftOfferId ? giftOfferId : undefined,
          tipCents: effectiveTipCents || undefined,
          purchaserName: buyerName || undefined,
          scheduledSendAt: scheduledSendAt && !memberSelf ? scheduledSendAt.toISOString() : undefined,
        },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Could not start checkout");
      setClientSecret(data.clientSecret);
      setPaymentIntentId(data.paymentIntentId);
    } catch (e: any) {
      toast.error(e.message || "Could not start checkout");
    } finally {
      setSubmitting(false);
    }
  };

  const resetAll = () => {
    setPurchased(null);
    setClientSecret(null);
    setPaymentIntentId(null);
    setRecipientName("");
    setRecipientEmail("");
    setCustomMessage("");
    setScheduleEnabled(false);
    setScheduleDate(undefined);
    setTipCents(0);
    setSpaServiceId(null);
    setGiftOfferId(null);
  };

  // Preselect a Seasonal Edit class gift when arriving from the Seasonal Edit page ("Give as a gift").
  useEffect(() => {
    const key = searchParams.get("gift");
    if (!key || giftOffers.length === 0) return;
    const o = giftOffers.find((x) => x.class_offer_key === key || x.id === key);
    if (!o) return;
    setMode("service");
    setSpaServiceId(null);
    setGiftOfferId(o.id);
    setServiceLabel(o.label);
    setAmount(giftPriceCents(o) / 100);
    setCustomAmount("");
    setTipCents(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, giftOffers, giftTierRate]);

  // Preselect a spa service when arriving from the Spa ("Gift this service").
  useEffect(() => {
    const svc = searchParams.get("service");
    const svcName = searchParams.get("serviceName");
    if (!svc && !svcName) return;
    (async () => {
      let q = supabase.from("spa_services").select("id, name, price, category").eq("is_active", true).eq("public_menu", true);
      q = svc ? q.eq("id", svc) : q.ilike("name", `%${svcName!.replace(/[%_]/g, "")}%`);
      const { data } = await q.order("price", { ascending: true }).limit(1).maybeSingle();
      if (!data) return;
      // Massages are gifted through the Seasonal Edit massage gifts; rituals aren't giftable.
      if (data.category === "Massage") { setMode("service"); return; }
      if (data.category === "Body Rituals") return;
      setMode("spa");
      setSpaServiceId(data.id);
      setServiceLabel(data.name);
      setAmount(Number(data.price));
      setCustomAmount("");
    })();
  }, [searchParams]);

  return (
    <Wrap>
      {!embedded && <SEOHead
        title="Gift Cards | Storm Wellness Club"
        description="Send a Storm Wellness Club gift card by email — choose an amount or a signature service, add a personal message, and schedule the delivery date."
        path="/gift-cards"
      />}

      <section className="border-b bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 py-14 text-center md:py-20">
          <Gift className="mx-auto mb-4 h-8 w-8 text-primary" />
          {embedded ? <h2 className="font-serif text-4xl md:text-5xl">Give the gift of Storm</h2> : <h1 className="font-serif text-4xl md:text-5xl">Give the gift of Storm</h1>}
          <p className="mx-auto mt-4 max-w-2xl text-muted-foreground">
            Choose an amount or a signature service, add a personal note, and we&apos;ll email the gift card
            to them — now or on the day you choose.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-10">
        {purchased ? (
          <Card className="mx-auto max-w-lg">
            <CardContent className="space-y-4 p-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
              <h2 className="text-2xl font-semibold">Payment successful</h2>
              <p className="text-sm text-muted-foreground">
                Your {purchased.serviceLabel ? <strong>{purchased.serviceLabel}</strong> : "gift card"} for{" "}
                {purchased.recipientName} is confirmed
                {purchased.tipCents > 0 ? `, including a $${(purchased.tipCents / 100).toFixed(2)} therapist tip` : ""}.
              </p>
              <div className="flex items-start gap-2 rounded-md bg-muted/50 p-3 text-left text-sm">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <GiftCardDeliveryNotice result={purchased} confirmation={deliveryCheck} recipientEmail={purchased.recipientEmail} scheduledSendAt={purchased.scheduledSendAt} />
              </div>
              <div className="rounded-md border border-dashed p-4">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Gift code</div>
                <div className="mt-1 font-mono text-lg font-semibold tracking-[0.25em]">{purchased.code}</div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    navigator.clipboard.writeText(purchased.code);
                    toast.success("Code copied");
                  }}
                >
                  <Copy className="mr-1 h-3.5 w-3.5" /> Copy code
                </Button>
              </div>
              <div className="flex justify-center gap-2">
                <Button variant="outline" onClick={resetAll}>Buy another</Button>
                <Button onClick={() => navigate("/portal/gift-cards")}>Track my gift cards</Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
            {/* Builder */}
            <div className="space-y-6">
              {!clientSecret ? (
                <>
                  <div>
                    <div className="mb-3 grid grid-cols-1 gap-2 sm:flex [&>button]:whitespace-normal">
                      <Button
                        variant={mode === "amount" ? "default" : "outline"}
                        size="sm"
                        onClick={() => { setMode("amount"); setServiceLabel(null); setGiftOfferId(null); }}
                      >
                        Choose an amount
                      </Button>
                      <Button
                        variant={mode === "spa" ? "default" : "outline"}
                        size="sm"
                        onClick={() => { setMode("spa"); setServiceLabel(null); setSpaServiceId(null); setGiftOfferId(null); }}
                      >
                        Spa service
                      </Button>
                      <Button
                        variant={mode === "service" ? "default" : "outline"}
                        size="sm"
                        onClick={() => { setMode("service"); setSpaServiceId(null); }}
                      >
                        Gift an experience
                      </Button>
                    </div>

                    {mode === "amount" ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {AMOUNT_PRESETS.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => { setAmount(p); setCustomAmount(""); }}
                              className={cn(
                                "rounded-lg border p-4 text-center transition-colors",
                                amount === p && !customAmount ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                              )}
                            >
                              <div className="text-lg font-semibold">${p}</div>
                            </button>
                          ))}
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Custom amount ($25–$1,000)</Label>
                          <Input
                            type="number"
                            min={25}
                            max={1000}
                            placeholder="Enter amount"
                            value={customAmount}
                            onChange={(e) => {
                              setCustomAmount(e.target.value);
                              const n = Number(e.target.value);
                              if (Number.isFinite(n)) setAmount(n);
                            }}
                          />
                        </div>
                      </div>
                    ) : mode === "spa" ? (
                      <div className="space-y-4">
                        <SpaServiceGrid
                          publicGiftShop
                          selectedId={spaServiceId}
                          onSelect={(svc) => {
                            setSpaServiceId(svc.id);
                            setServiceLabel(svc.name);
                            setAmount(Number(svc.price));
                            setCustomAmount("");
                            setTipCents(0);
                          }}
                        />
                        {spaServiceId && (
                          <TherapistTipPicker baseCents={amountCents} tipCents={tipCents} onChange={setTipCents} />
                        )}
                      </div>
                    ) : (
                      <div className="space-y-5">
                      {massageOffers.length > 0 && (
                        <div className="space-y-3">
                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              The Seasonal Edit · Massage gifts
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">Available through December 1.</p>
                            {giftTierRate > 0 && (
                              <p className="mt-1 text-xs font-medium text-primary">
                                {memberPriceLabel(membership?.membership_type)} applies when the massage is for you.
                                Gifts for someone else are at the listed price.
                              </p>
                            )}
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {massageOffers.map((o) => (
                              <button
                                key={o.id}
                                type="button"
                                onClick={() => {
                                  setGiftOfferId(o.id);
                                  setServiceLabel(o.label);
                                  setAmount(o.price_cents / 100);
                                  setCustomAmount("");
                                  setTipCents(0);
                                }}
                                className={cn(
                                  "rounded-lg border p-4 text-left transition-colors",
                                  giftOfferId === o.id ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                                )}
                              >
                                <div className="font-medium">{o.label}</div>
                                {o.blurb && <div className="text-xs text-muted-foreground">{o.blurb}</div>}
                                <div className="mt-2 text-lg font-semibold">{fmtGift(o.price_cents)}</div>
                                {giftTierRate > 0 && (
                                  <div className="text-xs text-primary">{fmtGift(memberPriceCents(o))} for yourself, at member price</div>
                                )}
                              </button>
                            ))}
                          </div>
                          {giftOfferId && !selectedGiftOffer?.class_offer_key && (
                            <TherapistTipPicker baseCents={amountCents} tipCents={tipCents} onChange={setTipCents} />
                          )}
                        </div>
                      )}
                      {classOffers.length > 0 && (
                        <div className="space-y-3">
                          <div>
                            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              The Seasonal Edit · Class gifts
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Available through December 1. Their classes start when they redeem the code.
                            </p>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {classOffers.map((o) => (
                              <button
                                key={o.id}
                                type="button"
                                onClick={() => {
                                  setGiftOfferId(o.id);
                                  setServiceLabel(o.label);
                                  setAmount(o.price_cents / 100);
                                  setCustomAmount("");
                                  setTipCents(0);
                                }}
                                className={cn(
                                  "rounded-lg border p-4 text-left transition-colors",
                                  giftOfferId === o.id ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                                )}
                              >
                                <div className="font-medium">{o.label}</div>
                                {o.blurb && <div className="text-xs text-muted-foreground">{o.blurb}</div>}
                                <div className="mt-2 text-lg font-semibold">{fmtGift(o.price_cents)}</div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="grid gap-3 sm:grid-cols-2">
                        {SERVICE_PRESETS.map((s) => (
                          <button
                            key={s.label}
                            type="button"
                            onClick={() => { setGiftOfferId(null); setServiceLabel(s.label); setAmount(s.amount); setCustomAmount(""); }}
                            className={cn(
                              "rounded-lg border p-4 text-left transition-colors",
                              serviceLabel === s.label ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                            )}
                          >
                            <div className="font-medium">{s.label}</div>
                            <div className="text-xs text-muted-foreground">{s.blurb}</div>
                            <div className="mt-2 text-lg font-semibold">${s.amount}</div>
                          </button>
                        ))}
                      </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 rounded-lg border p-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Who is it for?
                    </div>
                    {isMassageOffer && giftTierRate > 0 && (
                      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Who is it for?">
                        {[
                          { v: true, label: "For me", sub: `Member price ${selectedGiftOffer ? fmtGift(memberPriceCents(selectedGiftOffer)) : ""}` },
                          { v: false, label: "For someone else", sub: `Listed price ${selectedGiftOffer ? fmtGift(selectedGiftOffer.price_cents) : ""}` },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            role="radio"
                            aria-checked={forSelf === opt.v}
                            onClick={() => setForSelf(opt.v)}
                            className={cn(
                              "rounded-md border p-3 text-left text-sm transition-colors",
                              forSelf === opt.v ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                            )}
                          >
                            <div className="font-medium">{opt.label}</div>
                            <div className="text-xs text-muted-foreground">{opt.sub}</div>
                          </button>
                        ))}
                      </div>
                    )}
                    {memberSelf ? (
                      <p className="text-sm text-muted-foreground">
                        This massage is yours at your member price. We'll email the code to you, and only you can book it.
                      </p>
                    ) : (
                    <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Recipient name</Label>
                        <Input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
                      </div>
                      <div>
                        <Label>Recipient email</Label>
                        <Input type="email" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} />
                      </div>
                    </div>
                    <div>
                      <Label>Personal message (optional)</Label>
                      <Textarea
                        rows={3}
                        maxLength={500}
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                        placeholder="Happy birthday — enjoy a day of rest on me."
                      />
                    </div>
                    </>
                    )}
                  </div>

                  {!memberSelf && (
                  <div className="space-y-3 rounded-lg border p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium">Schedule the delivery</div>
                        <div className="text-xs text-muted-foreground">
                          {scheduleEnabled ? "We'll email it on the date you pick" : "We'll email it right away"}
                        </div>
                      </div>
                      <Switch checked={scheduleEnabled} onCheckedChange={setScheduleEnabled} />
                    </div>
                    {scheduleEnabled && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <Label className="text-xs text-muted-foreground">Send date</Label>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="outline" className="w-full justify-start">
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {scheduleDate ? format(scheduleDate, "PPP") : "Pick a date"}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                mode="single"
                                selected={scheduleDate}
                                onSelect={setScheduleDate}
                                disabled={(d) => d.getTime() < Date.now() - 24 * 60 * 60 * 1000}
                                className="pointer-events-auto p-3"
                              />
                            </PopoverContent>
                          </Popover>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Send time (ET)</Label>
                          <Input type="time" value={scheduleTime} onChange={(e) => setScheduleTime(e.target.value)} />
                        </div>
                      </div>
                    )}
                  </div>
                  )}

                  <Button
                    size="lg"
                    className="w-full"
                    onClick={startCheckout}
                    disabled={submitting || checkingAuth}
                  >
                    {submitting ? (
                      <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Preparing…</>
                    ) : isAuthed ? (
                      `Continue to payment · $${validAmount ? (totalCents / 100).toFixed(2) : "0.00"}`
                    ) : (
                      "Sign in to continue"
                    )}
                  </Button>
                  {!isAuthed && !checkingAuth && (
                    <p className="text-center text-xs text-muted-foreground">
                      Your selections are saved while you sign in.
                    </p>
                  )}
                </>
              ) : (
                <StripeProvider key={clientSecret} clientSecret={clientSecret}>
                  <GiftCardPayment
                    paymentIntentId={paymentIntentId!}
                    totalCents={totalCents}
                    onBack={() => { setClientSecret(null); setPaymentIntentId(null); }}
                    onComplete={(card, scheduled, emailSent, emailFailed, confirmation) => {
                      setDeliveryCheck(confirmation);
                      setPurchased({
                        code: card.code,
                        amountCents: card.amount_cents,
                        recipientName: card.recipient_name,
                        scheduled,
                        scheduledSendAt: card.scheduled_send_at,
                        emailSent,
                        emailFailed,
                        recipientEmail: card.recipient_email,
                        tipCents: card.tip_cents ?? 0,
                        serviceLabel: card.service_label ?? null,
                      });
                    }}
                  />
                </StripeProvider>
              )}
            </div>

            {/* Live preview */}
            <div className="lg:sticky lg:top-24 lg:self-start">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Preview
              </div>
              <GiftCardPreview
                amountCents={amountCents}
                recipientName={recipientName}
                senderName={buyerName || "You"}
                customMessage={customMessage}
                scheduledSendAt={scheduledSendAt ? scheduledSendAt.toISOString() : null}
              />
              {effectiveTipCents > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Includes a <strong>${(effectiveTipCents / 100).toFixed(2)}</strong> therapist tip · Total ${(totalCents / 100).toFixed(2)}
                </p>
              )}
              {mode === "service" && selectedGiftOffer?.class_offer_key && serviceLabel ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Gifted as <strong>{serviceLabel}</strong> — they redeem the code on the Seasonal Edit page and the classes go straight to their account.
                </p>
              ) : mode === "service" && giftOfferId && serviceLabel ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Gifted as <strong>{serviceLabel}</strong>.
                </p>
              ) : mode !== "amount" && serviceLabel && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Gifted as <strong>{serviceLabel}</strong> — the balance can be used toward anything at the club.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </Wrap>
  );
}

function GiftCardPayment({
  paymentIntentId,
  totalCents,
  onBack,
  onComplete,
}: {
  paymentIntentId: string;
  totalCents: number;
  onBack: () => void;
  onComplete: (card: any, scheduled: boolean, emailSent: boolean, emailFailed: boolean, confirmation: { paymentIntentId: string; clientSecret: string; startedAt: number }) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);

  const pay = async () => {
    if (!stripe || !elements) return;
    setPaying(true);
    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: `${window.location.origin}/portal/gift-cards` },
        redirect: "if_required",
      });
      if (error) throw new Error(error.message || "Payment could not be completed");
      if (paymentIntent?.status !== "succeeded") throw new Error("Payment was not completed. Please try again.");

      const { data, error: confirmErr } = await supabase.functions.invoke("confirm-gift-card-purchase", {
        body: { payment_intent_id: paymentIntent.id || paymentIntentId, client_secret: paymentIntent.client_secret },
      });
      if (confirmErr) throw confirmErr;
      if (!data?.success) throw new Error(data?.error || "Could not finalize the gift card");
      toast.success("Gift card purchased");
      trackMetaEvent(
        "Purchase",
        { value: totalCents / 100, currency: "USD", content_name: "Gift card" },
        paymentIntent.id || paymentIntentId,
      );
      onComplete(data.card, !!data.scheduled, !!data.emailSent, !!data.emailFailed, { paymentIntentId: paymentIntent.id || paymentIntentId, clientSecret: paymentIntent.client_secret!, startedAt: Date.now() });
    } catch (e: any) {
      toast.error(e.message || "Payment failed");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4">
        <PaymentElement />
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onBack} disabled={paying}>Back</Button>
        <Button onClick={pay} disabled={!stripe || !elements || paying}>
          {paying ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing…</> : `Pay $${(totalCents / 100).toFixed(2)}`}
        </Button>
      </div>
    </div>
  );
}
