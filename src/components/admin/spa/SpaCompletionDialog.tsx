import { MothersDayArrivalNote } from "@/components/admin/spa/MothersDayArrivalNote";
import { spaServiceLabel } from "@/lib/spaZones";
import { usePaymentFailure } from "@/hooks/usePaymentFailure";
import { PaymentFailureNotice } from "@/components/admin/PaymentFailureNotice";
import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, CreditCard, DollarSign, AlertCircle, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { AdminSpaAppointment } from "@/hooks/useAdminSpaAppointments";
import { useIntakeForm } from "@/hooks/useSpaIntake";
import { StaffIntakePanel } from "@/components/spa/StaffIntakePanel";
import { useSpaAddons, useSpaServices } from "@/hooks/useSpaManagement";
import { findTreatmentDuration, treatmentExtensionCharge } from "@/lib/spaUpgradePricing";
import { getSpaPaymentState, spaBalanceDue, spaCheckoutPaymentError, spaCoveredServiceAmount, spaCheckoutSettlement } from "@/lib/spaPaymentState";

interface SelectedAddon {
  id: string;
  name: string;
  price: number;
  minutes?: number;
  rate?: number;
}

/** Synthetic add-on id used for the per-minute extended time upgrade */
const EXTENDED_TIME_ID = "extended-time";
const DEFAULT_EXTENDED_RATE = 2;


interface SpaCompletionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: AdminSpaAppointment | null;
  /** If true, this is a retroactive charge on an already-completed appointment */
  retroactive?: boolean;
}

const TIP_PRESETS = [
  { label: "15%", value: 0.15 },
  { label: "18%", value: 0.18 },
  { label: "20%", value: 0.20 },
];

export function SpaCompletionDialog({
  open,
  onOpenChange,
  appointment,
  retroactive = false,
}: SpaCompletionDialogProps) {
  const { failure, showFailure, clearFailure } = usePaymentFailure();
  const queryClient = useQueryClient();
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [tipPreset, setTipPreset] = useState<number | null>(null);
  const [customTip, setCustomTip] = useState("");
  const [tipMethod, setTipMethod] = useState("card");
  const [staffNotes, setStaffNotes] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedAddons, setSelectedAddons] = useState<SelectedAddon[]>([]);
  const [extraMinutes, setExtraMinutes] = useState<string>("");
  const [extraRate, setExtraRate] = useState<string>(String(DEFAULT_EXTENDED_RATE));
  /** Extra minutes already saved on this appointment (so duration isn't double-added) */
  const [savedExtraMinutes, setSavedExtraMinutes] = useState(0);
  const [sendReceipt, setSendReceipt] = useState(true);
  const [priceOverride, setPriceOverride] = useState<string>("");
  const [editingPrice, setEditingPrice] = useState(false);
  /** True once staff type their own number, so auto-recalc stops overwriting it */
  const [priceManuallyEdited, setPriceManuallyEdited] = useState(false);
  /** Gift card applied in this dialog (the parent's appointment copy doesn't refresh). */
  const [giftApplied, setGiftApplied] = useState<Record<string, any> | null>(null);
  const [giftCode, setGiftCode] = useState("");
  const [giftPreview, setGiftPreview] = useState<any>(null);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [giftBusy, setGiftBusy] = useState(false);



  const { data: intake } = useIntakeForm(appointment?.id ?? null);
  const { data: allAddons = [] } = useSpaAddons();
  const { data: services = [], isLoading: servicesLoading } = useSpaServices();

  // Pre-populate fields when appointment changes — in useEffect, not during render
  useEffect(() => {
    if (!appointment) return;
    setPaymentMethod(["card", "cash", "other", "no_charge"].includes(appointment.payment_method || "")
      ? appointment.payment_method || "card" : "card");
    setTipMethod(
      (appointment as any).tip_payment_method ||
        (appointment.payment_method === "cash" ? "cash" : "card")
    );
    setStaffNotes((appointment as any).staff_notes || "");
    setIsProcessing(false);
    setSendReceipt(true);
    setPriceOverride("");
    setEditingPrice(false);
    setPriceManuallyEdited(false);
    setGiftApplied(null);
    setGiftCode("");
    setGiftPreview(null);
    setGiftError(null);


    const existingAddons = (appointment as any).addons;
    const existingList: any[] = Array.isArray(existingAddons) ? existingAddons : [];
    const existingExtension = existingList.find(
      (a: any) => String(a?.id) === EXTENDED_TIME_ID
    );
    setSelectedAddons(
      existingList
        .filter((a: any) => String(a?.id) !== EXTENDED_TIME_ID)
        .map((a: any) => ({
          id: String(a.id),
          name: String(a.name),
          price: Number(a.price) || 0,
        }))
    );
    if (existingExtension) {
      const mins = Number(existingExtension.minutes) || 0;
      setExtraMinutes(mins ? String(mins) : "");
      setSavedExtraMinutes(mins);
      setExtraRate(
        String(Number(existingExtension.rate) || DEFAULT_EXTENDED_RATE)
      );
    } else {
      setExtraMinutes("");
      setSavedExtraMinutes(0);
      setExtraRate(String(DEFAULT_EXTENDED_RATE));
    }


    const existingTip = (appointment as any).tip_amount;
    if (existingTip && existingTip > 0) {
      const svcPrice = appointment.member_price ?? appointment.service_price ?? 0;
      const addonSum = Array.isArray(existingAddons)
        ? existingAddons.reduce((s: number, a: any) => s + (Number(a.price) || 0), 0)
        : 0;
      const base = svcPrice + addonSum;
      const matchedPreset = TIP_PRESETS.find(
        (t) => Math.abs(base * t.value - existingTip) < 0.01
      );
      if (matchedPreset) {
        setTipPreset(matchedPreset.value);
        setCustomTip("");
      } else {
        setTipPreset(null);
        setCustomTip(String(existingTip));
      }
    } else {
      setTipPreset(null);
      setCustomTip("");
    }
  }, [appointment?.id]);

  // ---- Pricing math (computed before the early return so effects can use it) ----
  const bookedPrice = appointment
    ? appointment.member_price ?? appointment.service_price ?? 0
    : 0;

  // Extended time upgrade (per-minute)
  const extraMinutesNum = Math.max(0, Math.round(parseFloat(extraMinutes) || 0));
  const extraRateNum =
    extraRate.trim() !== "" && !isNaN(parseFloat(extraRate))
      ? Math.max(0, parseFloat(extraRate))
      : DEFAULT_EXTENDED_RATE;
  const baseDuration = Math.max(0, (appointment?.duration_minutes || 0) - savedExtraMinutes);
  const totalDuration = baseDuration + extraMinutesNum;
  const durationMenu = extraMinutesNum > 0 && appointment
    ? findTreatmentDuration(services, appointment.service_name, appointment.service_category, totalDuration)
    : undefined;
  const extendedCharge = treatmentExtensionCharge(durationMenu, bookedPrice, appointment?.member_price != null, extraMinutesNum, extraRateNum);

  /** What the session should cost before add-ons/tip: base price + extended time */
  const computedServiceTotal =
    Math.round((bookedPrice + extendedCharge) * 100) / 100;

  const overrideValue =
    priceOverride.trim() !== "" && !isNaN(parseFloat(priceOverride))
      ? Math.max(0, Math.round(parseFloat(priceOverride) * 100) / 100)
      : null;

  // While the price editor is open and untouched, keep it in step with the minutes
  useEffect(() => {
    if (!editingPrice || priceManuallyEdited) return;
    setPriceOverride(computedServiceTotal.toFixed(2));
  }, [computedServiceTotal, editingPrice, priceManuallyEdited]);

  if (!appointment) return null;

  /**
   * The override field represents the whole session price (base + extended time),
   * so the base service line is that amount minus the extended-time charge. This
   * keeps the extension itemized exactly once and avoids double counting when the
   * appointment is reopened later.
   */
  const sessionTotal = overrideValue ?? computedServiceTotal;
  const servicePrice = Math.max(0, Math.round((sessionTotal - extendedCharge) * 100) / 100);

  const extendedEntry: SelectedAddon | null =
    extraMinutesNum > 0
      ? {
          id: EXTENDED_TIME_ID,
          name: `Extended time (${extraMinutesNum} min)`,
          price: extendedCharge,
          minutes: extraMinutesNum,
          rate: extraRateNum,
        }
      : null;
  const chargedAddons: SelectedAddon[] = extendedEntry
    ? [...selectedAddons, extendedEntry]
    : selectedAddons;


  const addonsTotal =
    Math.round(chargedAddons.reduce((s, a) => s + a.price, 0) * 100) / 100;
  const subtotal = Math.round((servicePrice + addonsTotal) * 100) / 100;


  const tipAmount =
    tipPreset !== null
      ? Math.round(subtotal * tipPreset * 100) / 100
      : customTip
      ? parseFloat(customTip) || 0
      : 0;
  const totalAmount = Math.round((subtotal + tipAmount) * 100) / 100;
  const appt: any = giftApplied ? { ...appointment, ...giftApplied } : appointment;
  const payState = getSpaPaymentState(appt);
  const alreadyPaid = payState.paid;
  const isCovered = payState.kind === "covered";
  const coveredAmount = Math.min(servicePrice, spaCoveredServiceAmount(appt));
  const uncoveredTotal = Math.round((totalAmount - coveredAmount) * 100) / 100;
  const balanceDue = paymentMethod === "no_charge" ? 0 : spaBalanceDue(uncoveredTotal, alreadyPaid);
  const overpaid = Math.max(0, Math.round((alreadyPaid - uncoveredTotal) * 100) / 100);

  const category = String((appointment as any).service_category || "").trim().toLowerCase();
  const serviceName = String(appointment.service_name || "").toLowerCase();
  const availableAddons = allAddons.filter((a) => {
    if (!a.is_active) return false;
    const cats = (a.applicable_categories || []).map((c) =>
      String(c).trim().toLowerCase()
    );
    if (cats.length === 0) return true;
    return cats.some((c) => c === category || (!!c && serviceName.includes(c)));
  });

  const toggleAddon = (addon: { id: string; name: string; price: number }) => {
    setSelectedAddons((prev) =>
      prev.some((a) => a.id === addon.id)
        ? prev.filter((a) => a.id !== addon.id)
        : [...prev, { id: addon.id, name: addon.name, price: Number(addon.price) || 0 }]
    );
  };



  const customer = appointment.customer ?? null;
  const memberName = customer
    ? `${customer.first_name} ${customer.last_name}`.trim() || customer.email || "Name unavailable"
    : appointment.member
    ? `${appointment.member.first_name} ${appointment.member.last_name}`
    : appointment.user?.email || "Name unavailable";

  const handleSelectTipPreset = (pct: number) => {
    if (tipPreset === pct) {
      setTipPreset(null);
    } else {
      setTipPreset(pct);
      setCustomTip("");
    }
  };

  const handleCustomTipChange = (val: string) => {
    setCustomTip(val);
    setTipPreset(null);
  };

  const handleSubmit = async () => {
    if (isProcessing) return;
    clearFailure();
    if (extraMinutesNum > 0 && servicesLoading) {
      toast.error("Please wait for treatment prices to load.");
      return;
    }
    if (durationMenu && Math.abs(sessionTotal - computedServiceTotal) > 0.01) {
      toast.error(`This ${totalDuration}-minute treatment costs $${computedServiceTotal.toFixed(2)}. Select Recalculate before checkout.`);
      return;
    }
    const paymentError = spaCheckoutPaymentError(paymentMethod, balanceDue, hasCardOnFile);
    if (paymentError) {
      showFailure(paymentError);
      return;
    }
    setIsProcessing(true);
    try {
      let paymentIntentId: string | null = null;

      const stripeCustomerId =
        customer?.stripe_customer_id || appointment.member?.stripe_customer_id || null;
      const isMemberCharge = customer?.type === "member" && !!appointment.member_id;

      if (paymentMethod === "card" && stripeCustomerId && balanceDue > 0) {
        // Charge saved card for the balance only (never re-charge a prepayment)
        const amountCents = Math.round(balanceDue * 100);
        if (amountCents < 50) {
          toast.error("Minimum charge amount is $0.50");
          setIsProcessing(false);
          return;
        }

        const addonDesc = chargedAddons.length
          ? ` + ${chargedAddons.map((a) => a.name).join(", ")}`
          : "";

        const chargeBody: Record<string, any> = {
          action: "charge_saved_card",
          amount: amountCents,
          description: `Spa${alreadyPaid > 0 ? " (balance)" : ""}: ${appointment.service_name}${addonDesc}${tipAmount > 0 ? ` + $${tipAmount.toFixed(2)} tip` : ""}`,
          payment_type: "spa_service",
          idempotencyKey: `spa-checkout-${appointment.id}-${amountCents}-${Math.round(alreadyPaid * 100)}`,
        };
        if (isMemberCharge) {
          chargeBody.memberId = appointment.member_id;
        } else {
          chargeBody.stripeCustomerId = stripeCustomerId;
        }

        const { data: chargeResult, error: chargeError } = await supabase.functions.invoke(
          "stripe-payment",
          { body: chargeBody }
        );

        if (chargeError) throw new Error(chargeError.message || "Payment failed");
        if (!chargeResult?.success) {
          throw new Error(chargeResult?.error || "Payment failed");
        }

        paymentIntentId = chargeResult.paymentIntentId;
        toast.success(
          alreadyPaid > 0
            ? `Charged $${balanceDue.toFixed(2)} extra (on top of $${alreadyPaid.toFixed(2)} already paid)`
            : `Charged $${balanceDue.toFixed(2)} to card on file`
        );
      }

      // Update the appointment record
      const prepaidKind = payState.kind === "prepaid_online" || payState.kind === "paid_card";
      const updateData: Record<string, any> = {
        ...spaCheckoutSettlement(appt, totalAmount, paymentMethod, balanceDue),
        tip_amount: tipAmount,
        tip_payment_method: tipAmount > 0 ? tipMethod : null,
        addons: chargedAddons,
        addons_total: addonsTotal,
        updated_at: new Date().toISOString(),
      };

      // Keep the session length in sync with any extended-time upgrade
      if (totalDuration !== appointment.duration_minutes) {
        updateData.duration_minutes = totalDuration;
      }


      // Persist an adjusted BASE service price (extended time stays itemized
      // separately) so records/reports match what was charged and reopening the
      // appointment doesn't add the extension twice.
      if (overrideValue !== null && servicePrice !== bookedPrice) {
        if (appointment.member_price != null) {
          updateData.member_price = servicePrice;
        } else {
          updateData.service_price = servicePrice;
        }
      }


      // Keep the original online payment reference; only set a new one if none existed
      if (paymentIntentId && !(prepaidKind && (appointment as any).payment_intent_id)) {
        updateData.payment_intent_id = paymentIntentId;
      }
      if (paymentIntentId && prepaidKind) {
        const note = `Extra $${balanceDue.toFixed(2)} charged at checkout (${paymentIntentId}) on top of $${alreadyPaid.toFixed(2)} prepaid.`;
        updateData.staff_notes = [staffNotes, note].filter(Boolean).join("\n");
      }

      if (staffNotes && !updateData.staff_notes) {
        updateData.staff_notes = staffNotes;
      }
      // The gift card step already wrote its note; don't drop it when saving.
      if (giftApplied?.staff_notes && !String(updateData.staff_notes || "").includes(giftApplied.staff_notes)) {
        updateData.staff_notes = [updateData.staff_notes, giftApplied.staff_notes].filter(Boolean).join("\n");
      }

      if (!retroactive) {
        updateData.status = "completed";
        updateData.completed_at = new Date().toISOString();
      }

      const { error: updateError } = await (supabase.from as any)("spa_appointments")
        .update(updateData)
        .eq("id", appointment.id);

      if (updateError) throw updateError;

      // Itemized receipt email
      const recipientEmail =
        customer?.email || appointment.member?.email || appointment.user?.email || null;

      if (sendReceipt && recipientEmail && paymentMethod !== "no_charge" && uncoveredTotal > 0) {
        try {
          const { error: emailError } = await supabase.functions.invoke("send-email", {
            body: {
              type: "spa_receipt",
              to: recipientEmail,
              data: {
                name: memberName,
                serviceName: appointment.service_name,
                durationMinutes: totalDuration,
                servicePrice: (servicePrice - coveredAmount).toFixed(2),
                addons: chargedAddons.map((a) => ({
                  name: a.name,
                  price: a.price.toFixed(2),
                })),

                subtotal: (subtotal - coveredAmount).toFixed(2),
                tip: tipAmount.toFixed(2),
                amount: uncoveredTotal.toFixed(2),
                paymentMethod,
                cardLabel:
                  paymentMethod === "card" && cardSource?.card_last4
                    ? `${cardSource?.card_brand || "Card"} •••• ${cardSource.card_last4}`
                    : null,
                therapistName: appointment.staff?.full_name || null,
                appointmentDate: appointment.appointment_date,
                appointmentTime: appointment.appointment_time,
              },
            },
          });
          if (emailError) throw emailError;
          toast.success("Receipt emailed");
        } catch (e: any) {
          console.error("Spa receipt email failed:", e);
          toast.error("Payment saved, but the receipt email failed to send");
        }
      }

      queryClient.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-appointments"] });

      toast.success(
        retroactive
          ? "Payment recorded for appointment"
          : "Appointment completed"
      );
      onOpenChange(false);

    } catch (err: any) {
      console.error("SpaCompletionDialog error:", err);
      showFailure(err.message || "Failed to process");
    } finally {
      setIsProcessing(false);
    }
  };

  const runGiftCard = async (apply: boolean) => {
    if (giftBusy) return;
    setGiftBusy(true);
    setGiftError(null);
    try {
      const { data, error } = await (supabase.rpc as any)("staff_apply_spa_gift_card", {
        p_appointment_id: appointment.id,
        p_code: giftCode.trim(),
        p_apply: apply,
      });
      if (error) throw error;
      if (!data?.ok) {
        setGiftPreview(null);
        setGiftError(data?.error || "That code can't be used.");
        return;
      }
      if (!apply) {
        setGiftPreview(data);
        return;
      }
      const note = `[Paid with gift card ${data.code}]`;
      setGiftApplied({
        payment_method: "gift_card",
        amount_paid: 0,
        staff_notes: note,
        covered_checkout: {
          service_amount: Number(data.covered),
          amount_paid: 0,
          payment_method: null,
          gift_card_code: data.code,
          massage_gift: !!data.massage_gift,
        },
      });
      setGiftPreview(null);
      setGiftCode("");
      queryClient.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      toast.success(data.massage_gift ? "Massage gift applied — the massage is fully paid" : `Gift card applied — $${Number(data.covered).toFixed(2)} covered`);
    } catch (e: any) {
      setGiftError(e?.message || "Couldn't check that code.");
    } finally {
      setGiftBusy(false);
    }
  };

  const cardSource = customer ?? appointment.member;
  const hasCardOnFile = !!(cardSource?.stripe_customer_id && cardSource?.card_last4);
  const cardLabel = hasCardOnFile
    ? `${cardSource?.card_brand || "Card"} •••• ${cardSource?.card_last4}`
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {alreadyPaid > 0
              ? "Edit Payment"
              : retroactive
              ? "Charge for Appointment"
              : "Complete Appointment"}
          </DialogTitle>
        </DialogHeader>
        <MothersDayArrivalNote appointment={appointment as any} />

        <div className="space-y-5">
          {/* Previous payment notice */}
          {isCovered ? (
            <div className="p-3 rounded-lg bg-success/10 border border-success/40 text-sm">
              <p className="font-medium text-success">{payState.label}</p>
              {alreadyPaid > 0 && <p className="text-xs text-muted-foreground">Extras already paid — ${alreadyPaid.toFixed(2)}</p>}
            </div>
          ) : payState.kind === "unpaid" ? (
            <div className="p-3 rounded-lg bg-muted border text-sm">
              <p className="font-medium">Not paid yet</p>
              <p className="text-xs text-muted-foreground">
                {hasCardOnFile ? "Card on file, but nothing has been charged." : "No payment recorded."}
              </p>
            </div>
          ) : alreadyPaid > 0 ? (
            <div className="p-3 rounded-lg bg-success/10 border border-success/40 text-sm">
              <p className="font-medium text-success">
                {payState.kind === "prepaid_online" ? "Already paid online" : payState.kind === "paid_card" ? "Already paid by card" : "Already paid at desk"}
                {" — "}${alreadyPaid.toFixed(2)}
                {(appointment as any).tip_amount > 0 ? ` (incl. $${Number((appointment as any).tip_amount).toFixed(2)} tip)` : ""}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Add-ons, tip or price changes only charge the difference. The original payment is kept.
              </p>
            </div>
          ) : null}

          {/* Appointment summary */}
          <div className="p-3 rounded-lg bg-secondary/50 space-y-1">
            <p className="font-medium">{memberName}</p>
            <p className="text-sm text-muted-foreground">{spaServiceLabel(appointment)}</p>
            <div className="flex items-center justify-between gap-2">
              {editingPrice ? (
                <div className="flex items-center gap-2">
                  <span className="text-sm">$</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    autoFocus
                    className="h-8 w-24"
                    value={priceOverride}
                    placeholder={computedServiceTotal.toFixed(2)}
                    onChange={(e) => {
                      setPriceManuallyEdited(true);
                      setPriceOverride(e.target.value);
                    }}
                  />
                  <span className="text-xs text-muted-foreground">
                    session price (incl. extended time)
                  </span>
                </div>
              ) : (
                <p className="text-sm font-semibold">
                  ${sessionTotal.toFixed(2)}
                  {sessionTotal !== bookedPrice && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground line-through">
                      ${bookedPrice.toFixed(2)}
                    </span>
                  )}
                </p>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => {
                  if (editingPrice) {
                    // Closing the editor without typing a new price must NOT freeze
                    // the total — clear the auto-filled value so later minute
                    // changes keep recalculating the session price.
                    if (!priceManuallyEdited) setPriceOverride("");
                    setEditingPrice(false);
                  } else {
                    setPriceOverride(computedServiceTotal.toFixed(2));
                    setEditingPrice(true);
                  }
                }}
              >
                {editingPrice ? "Done" : "Adjust price"}
              </Button>
            </div>
            {extraMinutesNum > 0 && (
              <p className="text-xs text-muted-foreground">
                ${bookedPrice.toFixed(2)} + {extraMinutesNum} min × $
                {extraRateNum.toFixed(2)} (${extendedCharge.toFixed(2)})
                {overrideValue !== null && overrideValue !== computedServiceTotal
                  ? ` — manually set to $${overrideValue.toFixed(2)}`
                  : ""}
              </p>
            )}
            {editingPrice && (
              <div className="flex flex-wrap items-center gap-3">
                {priceManuallyEdited && overrideValue !== computedServiceTotal && (
                  <button
                    type="button"
                    className="text-xs text-primary underline"
                    onClick={() => {
                      setPriceManuallyEdited(false);
                      setPriceOverride(computedServiceTotal.toFixed(2));
                    }}
                  >
                    Recalculate (${computedServiceTotal.toFixed(2)})
                  </button>
                )}
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline"
                  onClick={() => {
                    setPriceManuallyEdited(false);
                    setPriceOverride("");
                    setEditingPrice(false);
                  }}
                >
                  Reset to ${bookedPrice.toFixed(2)}
                </button>
              </div>
            )}

          </div>

          {/* Add-ons */}
          {availableAddons.length > 0 && (
            <div className="space-y-2">
              <Label className="font-medium">Add-Ons</Label>
              <div className="space-y-2 rounded-lg border p-3">
                {availableAddons.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={`addon-${a.id}`}
                        checked={selectedAddons.some((s) => s.id === a.id)}
                        onCheckedChange={() => toggleAddon(a)}
                      />
                      <Label htmlFor={`addon-${a.id}`} className="font-normal cursor-pointer">
                        {a.name}
                      </Label>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      ${Number(a.price).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Extended time (per-minute upgrade) */}
          <div className="space-y-2">
            <Label className="font-medium">Extended Time</Label>
            <div className="rounded-lg border p-3 space-y-2">
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Extra minutes</Label>
                  <Input
                    type="number"
                    min="0"
                    step="5"
                    className="w-28"
                    placeholder="0"
                    value={extraMinutes}
                    onChange={(e) => setExtraMinutes(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Rate ($/min)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.25"
                    className="w-24"
                    value={extraRate}
                    disabled={!!durationMenu}
                    onChange={(e) => setExtraRate(e.target.value)}
                  />
                </div>
                <div className="flex gap-1">
                  {[15, 30, 45].map((m) => (
                    <Button
                      key={m}
                      type="button"
                      size="sm"
                      variant={extraMinutesNum === m ? "default" : "outline"}
                      onClick={() =>
                        setExtraMinutes(extraMinutesNum === m ? "" : String(m))
                      }
                    >
                      +{m}
                    </Button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {extraMinutesNum > 0
                  ? durationMenu ? `${totalDuration}-minute menu price: $${computedServiceTotal.toFixed(2)} · upgrade $${extendedCharge.toFixed(2)}` : `Extended time — ${extraMinutesNum} min × $${extraRateNum.toFixed(2)} = $${extendedCharge.toFixed(2)} · session ${baseDuration} → ${totalDuration} min`
                  : `Booked at ${baseDuration} min. Add minutes to upgrade (e.g. 90 → 120 min).`}
              </p>
            </div>
          </div>



          {/* Intake form summary */}
          <div className="p-3 rounded-lg border bg-muted/20">
            <StaffIntakePanel
              appointmentId={appointment?.id}
              massageIntake={intake}
              serviceCategory={(appointment as any)?.service_category}
              serviceName={appointment?.service_name}
              clientName={appointment?.customer ? `${appointment.customer.first_name} ${appointment.customer.last_name}`.trim() : appointment?.member ? `${appointment.member.first_name} ${appointment.member.last_name}`.trim() : undefined}
              appointmentDate={appointment?.appointment_date}
              appointmentTime={appointment?.appointment_time}
            />
          </div>


          {/* Gift card code */}
          {payState.kind === "unpaid" && (
            <div className="space-y-2">
              <Label className="font-medium flex items-center gap-1"><Gift className="h-4 w-4" /> Gift card</Label>
              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex gap-2">
                  <Input
                    value={giftCode}
                    onChange={(e) => { setGiftCode(e.target.value.toUpperCase()); setGiftPreview(null); setGiftError(null); }}
                    placeholder="STORM-XXXX-XXXX"
                    className="uppercase tracking-wider"
                    disabled={giftBusy}
                  />
                  <Button type="button" variant="outline" onClick={() => runGiftCard(false)} disabled={giftBusy || !giftCode.trim()}>
                    {giftBusy && !giftPreview ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check"}
                  </Button>
                </div>
                {giftError && <p className="text-sm text-destructive">{giftError}</p>}
                {giftPreview && (
                  <div className="space-y-2 text-sm">
                    {giftPreview.massage_gift ? (
                      <p>Massage gift{giftPreview.recipient_name ? ` for ${giftPreview.recipient_name}` : ""} — pays for the whole massage (${Number(giftPreview.service_price).toFixed(2)}). Nothing is owed for the massage.</p>
                    ) : (
                      <p>
                        Gift card covers ${Number(giftPreview.covered).toFixed(2)} of ${Number(giftPreview.service_price).toFixed(2)}
                        {Number(giftPreview.still_due) > 0 ? ` — $${Number(giftPreview.still_due).toFixed(2)} still due` : " — nothing owed for the treatment"}
                        {Number(giftPreview.balance_after) > 0 ? `. $${Number(giftPreview.balance_after).toFixed(2)} stays on the card.` : "."}
                      </p>
                    )}
                    <Button type="button" size="sm" onClick={() => runGiftCard(true)} disabled={giftBusy}>
                      {giftBusy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Use this gift card
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Payment method */}
          <div className="space-y-2">
            <PaymentFailureNotice message={failure} onDismiss={clearFailure} />
            <Label className="font-medium">{isCovered ? "Payment for extras" : "Payment Method"}</Label>
            <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod}>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="card" id="pm-card" disabled={!hasCardOnFile} />
                <Label htmlFor="pm-card" className="flex items-center gap-1">
                  <CreditCard className="h-4 w-4" />
                  {cardLabel ? `Charge ${cardLabel}` : "Charge card on file"}
                  {!hasCardOnFile && (
                    <Badge variant="outline" className="ml-1 text-xs text-destructive">
                      No card
                    </Badge>
                  )}
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="cash" id="pm-cash" />
                <Label htmlFor="pm-cash" className="flex items-center gap-1">
                  <DollarSign className="h-4 w-4" />
                  Paid cash
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="other" id="pm-other" />
                <Label htmlFor="pm-other">Paid other</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="no_charge" id="pm-none" />
                <Label htmlFor="pm-none">No charge</Label>
              </div>
            </RadioGroup>
          </div>

          {/* Tip */}
          {paymentMethod !== "no_charge" && (
            <div className="space-y-2">
              <Label className="font-medium">Tip</Label>
              <div className="flex gap-2">
                {TIP_PRESETS.map((t) => (
                  <Button
                    key={t.label}
                    variant={tipPreset === t.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleSelectTipPreset(t.value)}
                  >
                    {t.label}
                  </Button>
                ))}
                <Input
                  placeholder="Custom $"
                  value={customTip}
                  onChange={(e) => handleCustomTipChange(e.target.value)}
                  className="w-24"
                  type="number"
                  min="0"
                  step="0.01"
                />
              </div>
              {tipAmount > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Tip: ${tipAmount.toFixed(2)}
                  </p>
                  <div className="flex items-center gap-2">
                    <Label className="text-sm">Tip paid by</Label>
                    <Select value={tipMethod} onValueChange={setTipMethod}>
                      <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="card">Card</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="clover">Clover</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* Staff notes */}
          <div className="space-y-2">
            <Label className="font-medium">Staff Notes (optional)</Label>
            <Textarea
              value={staffNotes}
              onChange={(e) => setStaffNotes(e.target.value)}
              placeholder="Session notes..."
              rows={2}
            />
          </div>

          {/* Breakdown */}
          {paymentMethod !== "no_charge" && (
            <div className="p-3 rounded-lg bg-primary/5 border space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{spaServiceLabel(appointment)}</span>
                <span>${servicePrice.toFixed(2)}</span>
              </div>
              {chargedAddons.map((a) => (
                <div key={a.id} className="flex justify-between">
                  <span className="text-muted-foreground">{a.name}</span>
                  <span>${a.price.toFixed(2)}</span>
                </div>
              ))}
              {addonsTotal > 0 && (
                <div className="flex justify-between border-t pt-1">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
              )}
              {tipAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tip</span>
                  <span>${tipAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between items-center border-t pt-2">
                <span className="font-medium">Total</span>
                <span className={alreadyPaid > 0 ? "font-semibold" : "text-lg font-bold"}>${totalAmount.toFixed(2)}</span>
              </div>
              {(alreadyPaid > 0 || isCovered) && (
                <>
                  {isCovered && (
                    <div className="flex justify-between text-success">
                      <span>Service covered</span>
                      <span>−${coveredAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {alreadyPaid > 0 && <div className="flex justify-between text-success">
                    <span>Already paid</span>
                    <span>−${alreadyPaid.toFixed(2)}</span>
                  </div>}
                  <div className="flex justify-between items-center border-t pt-2">
                    <span className="font-medium">Balance due</span>
                    <span className="text-lg font-bold">${balanceDue.toFixed(2)}</span>
                  </div>
                  {overpaid > 0 && (
                    <p className="text-xs text-destructive">
                      Overpaid by ${overpaid.toFixed(2)} — nothing is refunded automatically.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {/* Receipt email */}
          {paymentMethod !== "no_charge" && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="send-receipt"
                checked={sendReceipt}
                onCheckedChange={(v) => setSendReceipt(v === true)}
              />
              <Label htmlFor="send-receipt" className="font-normal cursor-pointer">
                Email an itemized receipt
              </Label>
            </div>
          )}


          {paymentMethod === "card" && !hasCardOnFile && balanceDue > 0 && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <p>This customer has no card on file. Select a different payment method.</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isProcessing}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isProcessing || !!spaCheckoutPaymentError(paymentMethod, balanceDue, hasCardOnFile)}
          >
            {isProcessing && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {paymentMethod === "card" && balanceDue > 0
              ? `Charge $${balanceDue.toFixed(2)}`
              : (alreadyPaid > 0 || isCovered) && balanceDue === 0
              ? (retroactive ? "Save" : "Mark Complete — nothing due")
              : retroactive
              ? "Record Payment"
              : "Mark Complete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
