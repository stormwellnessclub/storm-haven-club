import { useEffect, useMemo, useState } from "react";
import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { toast } from "sonner";
import { formatInTimeZone } from "date-fns-tz";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { StripeProvider } from "@/components/StripeProvider";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CheckCircle2, Loader2, Minus, Plus, Ticket, Trash2 } from "lucide-react";


import { eventReservationsClosed } from "@/lib/blueprintEvent";

const CLUB_TZ = "America/Detroit";

export interface BuyTicketsDialogEvent {
  slug: string;
  title: string;
  starts_at: string;
  venue?: string | null;
  member_price_cents: number;
  non_member_price_cents: number;
}

interface Props {
  event: BuyTicketsDialogEvent | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function BuyTicketsDialog({ event, open, onOpenChange }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState<"details" | "payment" | "success">("details");
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentIntentId, setPaymentIntentId] = useState<string | null>(null);
  const [isAuthed, setIsAuthed] = useState(false);
  const [checkoutSummary, setCheckoutSummary] = useState<{
    ticketType: string;
    quantity: number;
    totalCents: number;
    memberCount?: number;
    nonMemberCount?: number;
    tickets?: Array<any>;
  } | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [forSomeoneElse, setForSomeoneElse] = useState(false);
  type Attendee = { first_name: string; last_name: string; email: string; phone: string };
  const [attendees, setAttendees] = useState<Attendee[]>([
    { first_name: "", last_name: "", email: "", phone: "" },
  ]);
  // Named guests when the buyer attends and brings others (seat 1 is the buyer).
  const [guests, setGuests] = useState<Attendee[]>([]);


  useEffect(() => {
    if (!open) return;
    setStep("details");
    setClientSecret(null);
    setPaymentIntentId(null);
    setCheckoutSummary(null);
    setSubmitting(false);
    setForSomeoneElse(false);
    setAttendees([{ first_name: "", last_name: "", email: "", phone: "" }]);
    setGuests([]);
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const user = u?.user;
      setIsAuthed(!!user);
      if (!user) return;
      setEmail((prev) => prev || user.email || "");
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name, email, phone")
        .eq("user_id", user.id)
        .maybeSingle();
      if (profile) {
        setFirstName((prev) => prev || profile.first_name || "");
        setLastName((prev) => prev || profile.last_name || "");
        setEmail((prev) => prev || profile.email || user.email || "");
        setPhone((prev) => prev || profile.phone || "");
      }
    })();
  }, [open]);

  // Keep attendee list length matched to quantity when in gift mode
  useEffect(() => {
    if (!forSomeoneElse) return;
    setAttendees((prev) => {
      const next = [...prev];
      while (next.length < quantity) next.push({ first_name: "", last_name: "", email: "", phone: "" });
      return next.slice(0, quantity);
    });
  }, [quantity, forSomeoneElse]);


  const eventTime = useMemo(
    () => event ? formatInTimeZone(new Date(event.starts_at), CLUB_TZ, "EEEE, MMMM d · h:mm a 'ET'") : "",
    [event]
  );

  if (!event) return null;

  const memberPrice = (event.member_price_cents / 100).toFixed(0);
  const nonMemberPrice = (event.non_member_price_cents / 100).toFixed(0);
  const maxQty = 6;
  const formatCurrency = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  const handleCheckout = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim()) {
      toast.error("Please fill in your name and email.");
      return;
    }
    let attendeePayload: Array<{ first_name: string; last_name: string; email?: string; phone?: string }> | undefined;
    if (forSomeoneElse) {
      const trimmed = attendees.slice(0, quantity).map((a) => ({
        first_name: a.first_name.trim(),
        last_name: a.last_name.trim(),
        email: a.email.trim(),
        phone: a.phone.trim(),
      }));
      for (let i = 0; i < trimmed.length; i++) {
        if (!trimmed[i].first_name || !trimmed[i].last_name) {
          toast.error(`Ticket ${i + 1}: please enter attendee first and last name.`);
          return;
        }
        if (trimmed[i].email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed[i].email)) {
          toast.error(`Ticket ${i + 1}: invalid attendee email.`);
          return;
        }
      }
      attendeePayload = trimmed.map((a) => ({
        first_name: a.first_name,
        last_name: a.last_name,
        email: a.email || undefined,
        phone: a.phone || undefined,
      }));
    }
    let guestPayload: typeof attendeePayload;
    if (!forSomeoneElse && quantity > 1) {
      const trimmed = Array.from({ length: quantity - 1 }).map((_, i) => {
        const g = guests[i] || { first_name: "", last_name: "", email: "", phone: "" };
        return { first_name: g.first_name.trim(), last_name: g.last_name.trim(), email: g.email.trim(), phone: g.phone.trim() };
      });
      for (let i = 0; i < trimmed.length; i++) {
        if (!trimmed[i].first_name || !trimmed[i].last_name) {
          toast.error(`Guest ${i + 1}: please enter first and last name.`);
          return;
        }
        if (trimmed[i].email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed[i].email)) {
          toast.error(`Guest ${i + 1}: invalid email.`);
          return;
        }
      }
      guestPayload = trimmed.map((g) => ({
        first_name: g.first_name,
        last_name: g.last_name,
        email: g.email || undefined,
        phone: g.phone || undefined,
      }));
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-event-ticket-checkout", {
        body: {
          slug: event.slug,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          quantity,
          embedded: true,
          is_gift: forSomeoneElse,
          attendees: attendeePayload,
          guests: guestPayload,
        },
      });
      if (error) throw error;
      if (data?.clientSecret && data?.paymentIntentId) {
        setClientSecret(data.clientSecret);
        setPaymentIntentId(data.paymentIntentId);
        setCheckoutSummary({
          ticketType: data.ticketType || "event",
          quantity: data.quantity || quantity,
          totalCents: data.totalCents || 0,
          memberCount: data.memberCount ?? 0,
          nonMemberCount: data.nonMemberCount ?? 0,
        });
        setStep("payment");
      } else {
        throw new Error(data?.error || "Could not start checkout");
      }
    } catch (e: any) {
      toast.error(e.message || "Checkout failed");
    } finally {
      setSubmitting(false);
    }
  };


  const handlePurchaseComplete = (tickets: Array<any>) => {
    setCheckoutSummary((prev) => (prev ? { ...prev, tickets } : prev));
    setStep("success");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 sm:!max-w-4xl">
        <DialogHeader>
          <div className="px-6 pt-6 sm:px-8 sm:pt-8">
            <DialogTitle className="text-2xl font-semibold">{event.title}</DialogTitle>
            <DialogDescription className="mt-2">
            {eventTime}
            {event.venue ? ` · ${event.venue}` : ""}
            </DialogDescription>
          </div>
        </DialogHeader>

        {step === "success" ? (
          <div className="px-6 pb-6 sm:px-8 sm:pb-8">
            <div className="rounded-lg border border-primary/30 bg-primary/10 p-5 text-center">
              <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-primary" />
              <h3 className="text-xl font-semibold">Purchase successful</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Your {checkoutSummary?.quantity || quantity} ticket{(checkoutSummary?.quantity || quantity) > 1 ? "s are" : " is"} confirmed. A confirmation email is being sent to {email}.
              </p>
            </div>
            <div className="mt-4 rounded-lg border p-4 text-sm">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <Ticket className="h-4 w-4" /> Ticket details
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">Event</span>
                  <p className="font-medium">{event.title}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Date & time</span>
                  <p className="font-medium">{eventTime}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Name</span>
                  <p className="font-medium">{firstName} {lastName}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Total paid</span>
                  <p className="font-medium">{formatCurrency(checkoutSummary?.totalCents || 0)}</p>
                </div>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <Button variant="gold" onClick={() => onOpenChange(false)}>Done</Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-0 sm:grid-cols-[0.9fr_1.1fr]">
            <aside className="border-y bg-muted/30 p-6 sm:border-b-0 sm:border-r sm:px-8 sm:py-6">
              <div className="rounded-lg border bg-background p-4 text-sm space-y-2">
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Members</span>
                  <span className="font-medium">${memberPrice}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Non-Members</span>
                  <span className="font-medium">${nonMemberPrice}</span>
                </div>
                {checkoutSummary ? (
                  <div className="border-t pt-3 space-y-1">
                    {checkoutSummary.memberCount ? (
                      <div className="flex justify-between gap-4">
                        <span>Member price · {checkoutSummary.memberCount} × ${memberPrice}</span>
                        <span>{formatCurrency(checkoutSummary.memberCount * event.member_price_cents)}</span>
                      </div>
                    ) : null}
                    {checkoutSummary.nonMemberCount ? (
                      <div className="flex justify-between gap-4">
                        <span>
                          {checkoutSummary.memberCount || checkoutSummary.ticketType === "member" ? "Guests (non-member price)" : "Non-member price"} · {checkoutSummary.nonMemberCount} × ${nonMemberPrice}
                        </span>
                        <span>{formatCurrency(checkoutSummary.nonMemberCount * event.non_member_price_cents)}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between gap-4 text-base">
                      <span className="font-medium">Total</span>
                      <span className="font-semibold">{formatCurrency(checkoutSummary.totalCents)}</span>
                    </div>
                  </div>
                ) : null}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Signed-in members pay the member price for their own spot. Spots for anyone else are the non-member price.
              </p>
            </aside>

            <section className="p-6 sm:px-8 sm:py-6">
              {step === "details" ? (
                <>
                  <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Your info (buyer)
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>First name</Label>
                      <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                    </div>
                    <div>
                      <Label>Last name</Label>
                      <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
                    </div>
                    <div className="sm:col-span-2">
                      <Label>Email</Label>
                      <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                    </div>
                    <div className="sm:col-span-2">
                      <Label>Phone (optional)</Label>
                      <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </div>
                    <div className="sm:col-span-2">
                      <Label>Quantity</Label>
                      <div className="mt-1 flex items-center gap-3" data-testid="ticket-quantity">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Remove one"
                          disabled={quantity <= 1}
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-8 text-center text-lg font-semibold" aria-live="polite" data-testid="ticket-quantity-value">
                          {quantity}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Add one"
                          disabled={quantity >= maxQty}
                          onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {!forSomeoneElse && quantity > 1 && (
                    <div className="mt-3 space-y-3">
                      {Array.from({ length: quantity - 1 }).map((_, i) => {
                        const g = guests[i] || { first_name: "", last_name: "", email: "", phone: "" };
                        const update = (patch: Partial<typeof g>) =>
                          setGuests((prev) => {
                            const next = [...prev];
                            while (next.length <= i) next.push({ first_name: "", last_name: "", email: "", phone: "" });
                            next[i] = { ...next[i], ...patch };
                            return next;
                          });
                        return (
                          <div key={i} className="rounded-md border p-3" data-testid="guest-fields">
                            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Guest {i + 1}
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <div>
                                <Label className="text-xs" htmlFor={`guest-${i}-first`}>First name *</Label>
                                <Input id={`guest-${i}-first`} value={g.first_name} onChange={(e) => update({ first_name: e.target.value })} />
                              </div>
                              <div>
                                <Label className="text-xs" htmlFor={`guest-${i}-last`}>Last name *</Label>
                                <Input id={`guest-${i}-last`} value={g.last_name} onChange={(e) => update({ last_name: e.target.value })} />
                              </div>
                              <div className="sm:col-span-2">
                                <Label className="text-xs" htmlFor={`guest-${i}-email`}>Email (optional — they'll get a confirmation)</Label>
                                <Input id={`guest-${i}-email`} type="email" value={g.email} onChange={(e) => update({ email: e.target.value })} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between rounded-md border p-3">
                    <div>
                      <div className="text-sm font-medium">These tickets are for someone else</div>
                      <div className="text-xs text-muted-foreground">
                        {forSomeoneElse ? "Enter each attendee's name below" : "You'll be the attendee on the roster"}
                      </div>
                    </div>
                    <Switch checked={forSomeoneElse} onCheckedChange={setForSomeoneElse} />
                  </div>

                  {forSomeoneElse && (
                    <div className="mt-3 space-y-3">
                      {Array.from({ length: quantity }).map((_, i) => {
                        const a = attendees[i] || { first_name: "", last_name: "", email: "", phone: "" };
                        const update = (patch: Partial<typeof a>) =>
                          setAttendees((prev) => {
                            const next = [...prev];
                            while (next.length <= i) next.push({ first_name: "", last_name: "", email: "", phone: "" });
                            next[i] = { ...next[i], ...patch };
                            return next;
                          });
                        return (
                          <div key={i} className="rounded-md border p-3">
                            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Attendee {i + 1}
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <div>
                                <Label className="text-xs">First name *</Label>
                                <Input value={a.first_name} onChange={(e) => update({ first_name: e.target.value })} />
                              </div>
                              <div>
                                <Label className="text-xs">Last name *</Label>
                                <Input value={a.last_name} onChange={(e) => update({ last_name: e.target.value })} />
                              </div>
                              <div className="sm:col-span-2">
                                <Label className="text-xs">Email (optional — they'll get a confirmation)</Label>
                                <Input type="email" value={a.email} onChange={(e) => update({ email: e.target.value })} />
                              </div>
                              <div className="sm:col-span-2">
                                <Label className="text-xs">Phone (optional)</Label>
                                <Input value={a.phone} onChange={(e) => update({ phone: e.target.value })} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}


                  <DialogFooter className="mt-5 gap-2 sm:gap-2">
                    <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
                      Cancel
                    </Button>
                    <Button variant="gold" onClick={handleCheckout} disabled={submitting}>
                      {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Preparing…</> : "Continue to payment"}
                    </Button>
                  </DialogFooter>
                </>
              ) : clientSecret && paymentIntentId ? (
                <StripeProvider key={clientSecret} clientSecret={clientSecret}>
                  <EmbeddedTicketPayment
                    paymentIntentId={paymentIntentId}
                    totalCents={checkoutSummary?.totalCents || 0}
                    eventSlug={event.slug}
                    isAuthed={isAuthed}
                    onBack={() => setStep("details")}
                    onComplete={handlePurchaseComplete}
                  />
                </StripeProvider>
              ) : null}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function EmbeddedTicketPayment({
  paymentIntentId,
  totalCents,
  eventSlug,
  isAuthed,
  onBack,
  onComplete,
}: {
  paymentIntentId: string;
  totalCents: number;
  eventSlug: string;
  isAuthed: boolean;
  onBack: () => void;
  onComplete: (tickets: any[]) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);

  const handlePay = async () => {
    if (!stripe || !elements) return;
    setPaying(true);
    try {
      const { data: liveEvent, error: deadlineError } = await supabase.from("events").select("signup_closes_at").eq("slug", eventSlug).single();
      if (deadlineError || !liveEvent) throw new Error("We couldn't confirm current availability. Please refresh before reserving.");
      if (eventReservationsClosed(liveEvent.signup_closes_at)) throw new Error("Reservations are not currently open.");
      const returnUrl = isAuthed
        ? `${window.location.origin}/portal/my-tickets?just_purchased=1`
        : `${window.location.origin}/events/${eventSlug}/success?payment_intent_id=${paymentIntentId}`;
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: "if_required",
      });
      if (error) throw new Error(error.message || "Payment could not be completed");
      if (paymentIntent?.status !== "succeeded") {
        throw new Error("Payment was not completed. Please try again.");
      }

      const { data, error: finalizeError } = await supabase.functions.invoke("finalize-event-ticket-payment", {
        body: { payment_intent_id: paymentIntent.id || paymentIntentId, client_secret: paymentIntent.client_secret },
      });
      if (finalizeError) throw finalizeError;
      if (!data?.paid) throw new Error(data?.error || "Payment was not finalized");
      toast.success("Ticket purchase confirmed");
      onComplete(data.tickets || []);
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
        <Button variant="gold" onClick={handlePay} disabled={!stripe || !elements || paying}>
          {paying ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing…</> : `Pay $${(totalCents / 100).toFixed(2)}`}
        </Button>
      </div>
    </div>
  );
}
