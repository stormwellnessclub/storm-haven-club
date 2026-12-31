import { SPA_CANCELLATION_NOTICE, SPA_HOLD_NOTICE, SPA_FULL_PAYMENT_NOTICE, spaCancellationExempt } from '@/lib/spaChangeRequests';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { spaSeasonalClosure } from "@/lib/spaMenu";
import { bookingSourceCaptureId } from "@/lib/spaBookingSourceCapture";
import { memberPriceLabel } from "@/lib/spaPackages";
import { sessionMinutesText } from "@/lib/spaDuration";
import { useState, useEffect, useMemo, useRef } from "react";
import { type SpaService } from "@/hooks/useSpaManagement";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useSpaBookAppointment, useSpaBookedSlots, useSpaClosureSlots } from "@/hooks/useSpaBooking";
import { useUserMembership } from "@/hooks/useUserMembership";
import { useWellnessCredits } from "@/hooks/useWellnessCredits";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useNonMemberProfile } from "@/hooks/useNonMemberProfile";
import { usePhoneOnFile } from "@/hooks/usePhoneOnFile";
import { PhoneRequiredGate } from "@/components/booking/PhoneRequiredGate";

import { useAllAgreements } from "@/hooks/useAllAgreements";
import { useSpaServiceAvailability } from "@/hooks/useSpaManagement";
import { resolvePdfUrl } from "@/lib/pdfAssets";
import { getWellnessCreditType, getCreditTypeDisplayName, WellnessCreditType } from "@/lib/wellnessCategories";
import {
  generateAvailableStartTimes,
  hasCoverageOnDate,
  findNextAvailableSlot,
  findCoveringSlot,
  getServiceWindowForDate,
  latestStartTime,
} from "@/lib/spaAvailability";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, addDays, addMonths, startOfDay, isSameDay, addMinutes as addMinutesFn } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useSeasonalSpaOffers } from "@/hooks/useSeasonalSpaOffers";
import { CalendarIcon, Clock, CreditCard, User, Loader2, Sparkles, FileCheck, ExternalLink, Check, ArrowRight, ClipboardCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { formatTime12h } from "@/lib/timeFormat";
import { supabase } from "@/integrations/supabase/client";
import { calculateProcessingFeeFromDollars } from "@/lib/processingFee";
import { IntakeFormDialog } from "@/components/spa/IntakeFormDialog";
import { SpaIntakeForm } from "@/components/spa/SpaIntakeForm";
import { useIntakeForm, useSubmitIntakeForm } from "@/hooks/useSpaIntake";
import { useApplyMothersDayVoucher, redeemMothersDayVoucher } from "@/hooks/useApplyMothersDayVoucher";
import { Input } from "@/components/ui/input";
import { Heart, X } from "lucide-react";
import { isSeaweedRitual, SEAWEED_RITUAL_NAME, SEAWEED_RITUAL_PREPARATION } from "@/lib/seaweedRitual";
import { EXTENDED_WRAP_PREP_NOTE, isExtendedWrap } from "@/lib/bodyWrapArrival";
import { isBodyWrapService } from "@/hooks/useBodyWrapIntake";
import { SmsConsentCheckbox } from "@/components/SmsConsentCheckbox";
import { SpaGuestCheckout } from "./SpaGuestCheckout";
import { GuestSpaFollowUp } from "@/components/spa/GuestSpaFollowUp";
import { spaGuestContactSchema, newGuestCheckoutAccess, rememberGuestCheckout, type GuestCheckoutAccess } from "@/lib/spaGuestCheckout";
import { suggestEmailFix } from "@/lib/emailTypo";
import { readFunctionError } from "@/lib/functionError";
import { spaBookingNoticeMinutes } from "../../../supabase/functions/_shared/spaBookingNotice";


interface SpaBookingModalProps {
  service: SpaService | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialVoucherCode?: string | null;
  /** If set, parent owns the post-booking intake prompt. Receives appointment info. */
  onIntakeRequired?: (info: { appointmentId: string; memberId: string | null; serviceName: string }) => void;
}

type PaymentMethodType = "card" | "member_account" | "credit";

export function SpaBookingModal({ service, open, onOpenChange, initialVoucherCode, onIntakeRequired }: SpaBookingModalProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: membership } = useUserMembership();
  const { data: wellnessCredits, refetch: refetchCredits } = useWellnessCredits();
  const { profile, signWaiver, isSigningWaiver } = useUserProfile();
  const { profile: nonMemberProfile, signWaiver: signNonMemberWaiver, isSigningWaiver: isSigningNonMemberWaiver } = useNonMemberProfile();
  const { hasPhone, isLoading: phoneLoading } = usePhoneOnFile();

  const { data: agreements } = useAllAgreements();
  const { data: availability } = useSpaServiceAvailability();
  const bookAppointment = useSpaBookAppointment();
  const queryClient = useQueryClient();

  // Red Light and dry cryo need no advance notice; other treatments need two hours.
  const bookingNoticeMinutes = service ? spaBookingNoticeMinutes(service) : 120;
  const creditTypeForService = service ? getWellnessCreditType(service.name) : null;
  const isSameDayEligible = true;

  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    isSameDayEligible ? startOfDay(new Date()) : addDays(new Date(), 1)
  );
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [memberNotes, setMemberNotes] = useState("");
  const [showWaiverInline, setShowWaiverInline] = useState(false);
  const [waiverAcknowledged, setWaiverAcknowledged] = useState(false);
  const [paymentChoice,setPaymentChoice]=useState<'deposit'|'full'>('deposit');
  const policyApplies=!!service&&!spaCancellationExempt(service.name);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>("card");
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState<string | null>(null);
  const [savedPaymentMethods, setSavedPaymentMethods] = useState<any[]>([]);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestSms, setGuestSms] = useState(false);
  const [guestCode, setGuestCode] = useState("");
  const [guestCodeError, setGuestCodeError] = useState("");
  const [guestPayment, setGuestPayment] = useState<{access: GuestCheckoutAccess; clientSecret: string; amountCents: number; mode: 'payment' | 'setup'; coveredCents: number; couponKind: string | null;depositCents?:number;policyApplies?:boolean;remainingCents?:number} | null>(null);
  const [guestFollowUp, setGuestFollowUp] = useState<GuestCheckoutAccess | null>(null);

  // Hourly-rental services (e.g. Private Outdoor Sauna) — member picks how many hours
  const isHourly = !!service && /outdoor sauna/i.test(service.name || "");
  const [hours, setHours] = useState(1);
  const effectiveDuration = service
    ? (isHourly ? service.duration_minutes * hours : service.duration_minutes)
    : 0;

  useEffect(() => {
    setHours(1);
  }, [service?.id, open]);

  // Mother's Day voucher
  const [voucherInput, setVoucherInput] = useState("");
  const { apply: applyVoucher, clear: clearVoucher, applying: applyingVoucher, applied: appliedVoucher, error: voucherError } = useApplyMothersDayVoucher();
  const usingVoucher = !!appliedVoucher;

  const { data: bookedSlots } = useSpaBookedSlots(selectedDate);
  const { data: closureSlots, isLoading: closuresLoading, isError: closuresError } = useSpaClosureSlots();

  // Intake form follow-up state (legacy fallback only)
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [intakeAppointmentId, setIntakeAppointmentId] = useState<string | null>(null);
  const [intakeMemberId, setIntakeMemberId] = useState<string | null>(null);

  // Two-step wizard for intake-required services
  const [step, setStep] = useState<"details" | "intake">("details");
  const submitIntake = useSubmitIntakeForm();

  // In-modal booking confirmation
  type Confirmation = {
    serviceName: string;
    date: Date;
    time: string;
    durationMinutes: number;
    paymentSummary: string;
    appointmentId?: string | null;
    memberId?: string | null;
    needsIntake?: boolean;
  };
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const hasLiabilityWaiver = profile?.waiver_signed === true || nonMemberProfile?.waiver_signed === true;
  const liabilityWaiverPdf = agreements?.liability_waiver?.[0]?.pdf_url
    ? resolvePdfUrl(agreements.liability_waiver[0].pdf_url)
    : null;

  useEffect(() => {
    if (!open) {
      setGuestPayment(null);
      setGuestFollowUp(null);
      setShowWaiverInline(false);
      setWaiverAcknowledged(false);
      setConfirmation(null);
      setSelectedTime("");
      setMemberNotes("");
      setVoucherInput("");
      setGuestCode("");
      setGuestCodeError("");
      setStep("details");
      clearVoucher();
    }
  }, [open, clearVoucher]);

  // Auto-apply voucher when modal opens with a code (from ?voucher= param or member card)
  useEffect(() => {
    // Signed-out guests apply their code at checkout instead.
    if (open && initialVoucherCode && !user) { setGuestCode(initialVoucherCode.trim().toUpperCase()); return; }
    // Gift cards are applied when the client presses Apply after picking a time.
    if (open && initialVoucherCode && !initialVoucherCode.trim().toUpperCase().startsWith("MOM-")) { setVoucherInput(initialVoucherCode.trim().toUpperCase()); return; }
    if (open && initialVoucherCode && !appliedVoucher && !applyingVoucher) {
      const code = initialVoucherCode.trim().toUpperCase();
      setVoucherInput(code);
      applyVoucher(code).then((res) => {
        if (res.ok) toast.success("Mother's Day voucher applied — $0 due");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialVoucherCode]);

  const handleApplyVoucher = async () => {
    const code = voucherInput.trim().toUpperCase();
    if (code && !code.startsWith("MOM-")) {
      // Storm gift card: applied by the secure checkout so the card is charged only for what it doesn't cover.
      const p = profile ?? nonMemberProfile;
      const name = `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.trim();
      await startGuestCheckout({ name, email: user?.email ?? p?.email ?? "", phone: p?.phone ?? "", code });
      return;
    }
    const res = await applyVoucher(code);
    if (res.ok) toast.success("Mother's Day voucher applied — $0 due");
  };

  const handleSignWaiverInline = async () => {
    if (profile) {
      await signWaiver();
    } else {
      await signNonMemberWaiver();
    }
    setShowWaiverInline(false);
    setWaiverAcknowledged(false);
  };

  const creditType = service ? getWellnessCreditType(service.name) : null;
  const availableCredit = creditType && wellnessCredits ? wellnessCredits[creditType] : null;
  const canUseCredit = !!availableCredit && availableCredit.credits_remaining > 0;

  useEffect(() => {
    if (canUseCredit && paymentMethod === "card") {
      setPaymentMethod("credit");
    }
  }, [canUseCredit]);

  const [cardsLoaded, setCardsLoaded] = useState(false);
  useEffect(() => {
    if (user && open) {
      supabase.functions.invoke("stripe-payment", {
        body: { action: "list_payment_methods" },
      }).then(({ data, error }) => {
        if (!error && data?.paymentMethods) {
          setSavedPaymentMethods(data.paymentMethods);
          if (data.paymentMethods.length > 0) {
            setSelectedPaymentMethodId((cur) => cur || data.paymentMethods[0].id);
          }
          setCardsLoaded(true);
        }
      });
    }
  }, [user, open]);

  // Reset selected time whenever date, service, or requested hours change
  useEffect(() => {
    setSelectedTime("");
  }, [selectedDate, service?.id, hours]);

  // Compute available start times for this date/service from availability config,
  // filtering out slots already booked (including 15-min cleanup buffer).
  const availableStartTimes = useMemo(() => {
    if (!service || !selectedDate || closuresLoading || closuresError) return [];
    // Exclude past times, adding notice only for treatments that require it.
    let minStartTime: string | undefined;
    if (isSameDayEligible && isSameDay(selectedDate, new Date())) {
      const cutoff = addMinutesFn(new Date(), bookingNoticeMinutes);
      if (!isSameDay(cutoff, selectedDate)) return [];
      minStartTime = format(cutoff, "HH:mm:ss");
    }
    return generateAvailableStartTimes(
      availability,
      service.id,
      selectedDate,
      effectiveDuration,
      service.cleanup_minutes,
      [...(bookedSlots || []), ...(closureSlots || []).filter(c => c.closure_date === format(selectedDate, "yyyy-MM-dd"))],
      undefined,
      minStartTime
    );
  }, [availability, service, selectedDate, bookedSlots, closureSlots, closuresLoading, closuresError, isSameDayEligible, effectiveDuration, bookingNoticeMinutes]);

  const coverageOnDate = useMemo(() => {
    if (!service || !selectedDate) return false;
    return hasCoverageOnDate(availability, service.id, selectedDate);
  }, [availability, service, selectedDate]);

  // Next available slot if current date has none
  const nextAvailable = useMemo(() => {
    if (!service || !selectedDate || closuresLoading || closuresError) return null;
    if (availableStartTimes.length > 0) return null;
    return findNextAvailableSlot(
      availability,
      service.id,
      addDays(selectedDate, 1),
      effectiveDuration,
      service.cleanup_minutes,
      60,
      closureSlots || []
    );
  }, [availability, service, selectedDate, availableStartTimes, effectiveDuration, closureSlots, closuresLoading, closuresError]);

  // Window hint for selected date
  const windowHint = useMemo(() => {
    if (!service || !selectedDate) return null;
    const w = getServiceWindowForDate(availability, service.id, selectedDate);
    if (!w) return null;
    if (closureSlots?.some(c => c.closure_date === format(selectedDate, "yyyy-MM-dd"))) {
      if (!availableStartTimes.length) return null;
      const last = availableStartTimes[availableStartTimes.length - 1];
      const treatmentEnd = addMinutesFn(new Date(`${format(selectedDate, "yyyy-MM-dd")}T${last}:00`), effectiveDuration);
      return { start: availableStartTimes[0], end: format(treatmentEnd, "HH:mm"), latestStart: last };
    }
    const last = latestStartTime(w.end, effectiveDuration, service.cleanup_minutes);
    return {
      start: w.start,
      end: w.end,
      latestStart: last,
    };
  }, [availability, service, selectedDate, effectiveDuration, closureSlots, availableStartTimes]);

  // Must stay above the early return below (hooks order).
  const [isProcessing, setIsProcessing] = useState(false);
  const processingRef = useRef(false);
  const typoWarnedRef = useRef<string | null>(null);

  // When no service is selected the booking dialog is hidden, but we still need
  // to keep the IntakeFormDialog mounted so the post-booking intake prompt can
  // appear after the parent clears `selectedService`.
  const { offerFor } = useSeasonalSpaOffers();
  if (!service) {
    return (
      <IntakeFormDialog
        open={intakeOpen}
        onOpenChange={setIntakeOpen}
        appointmentId={intakeAppointmentId}
        memberId={intakeMemberId}
      />
    );
  }

  const closure = spaSeasonalClosure(service);
  if (closure) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{service.name}</DialogTitle>
            <DialogDescription>{closure}</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    );
  }

  const durationMinutes = effectiveDuration;
  // Signed-out guests use their typed details; signed-in clients paying with a gift card use their account details.
  const startGuestCheckout = async (override?: {name:string;email:string;phone:string;code:string}) => {
    if (processingRef.current) return;
    if (!selectedDate || !selectedTime) { toast.error("Please select a date and time first"); return; }
    const details = override ?? {name:guestName,email:guestEmail,phone:guestPhone,code:guestCode};
    const contact = spaGuestContactSchema.safeParse({name:details.name,email:details.email,phone:details.phone,smsOptIn:override ? false : guestSms});
    if (!contact.success) {toast.error(contact.error.issues[0]?.message || "Check your contact information");return;}
    const emailFix = override ? null : suggestEmailFix(contact.data.email);
    if (emailFix && typoWarnedRef.current !== contact.data.email) {
      // Ask once; tapping Continue again keeps what they typed.
      typoWarnedRef.current = contact.data.email;
      toast.warning(`Did you mean ${emailFix}?`, { description: "Your confirmation is sent to this email.", action: { label: "Use it", onClick: () => setGuestEmail(emailFix) }, duration: 10000 });
      return;
    }
    if (override) { setGuestName(override.name); setGuestEmail(override.email); setGuestPhone(override.phone); setGuestSms(false); }
    processingRef.current = true; setIsProcessing(true); setGuestCodeError('');
    try {
      const access = newGuestCheckoutAccess(); rememberGuestCheckout(access);
      const {data,error} = await supabase.functions.invoke('spa-guest-checkout',{body:{action:'create',paymentChoice:policyApplies?paymentChoice:'full',bookingSourceCaptureId:await bookingSourceCaptureId(),...access,...contact.data,serviceId:service.id,date:format(selectedDate,'yyyy-MM-dd'),time:selectedTime,hours,notes:memberNotes,couponCode:details.code.trim()}});
      // Refusals arrive as non-2xx responses; read the club's actual reason instead of a generic message.
      let reply = data as { error?: string; field?: string; clientSecret?: string; amountCents?: number; mode?: string; coveredCents?: number; couponKind?: string | null } | null;
      if (error && !reply) reply = await readFunctionError(error);
      if (reply?.field === 'coupon') { setGuestCodeError(reply.error ?? ''); toast.error(reply.error); return; }
      if (!reply?.clientSecret) throw new Error(reply?.error || 'We could not reach the booking system. Check your connection and try again, or call the club.');
      setGuestPayment({access,clientSecret:reply.clientSecret,amountCents:reply.amountCents ?? 0,mode:reply.mode === 'setup' ? 'setup' : 'payment',coveredCents:reply.coveredCents ?? 0,couponKind:reply.couponKind ?? null,...{depositCents:(reply as any).depositCents,policyApplies:(reply as any).policyApplies,remainingCents:(reply as any).remainingCents}});
    } catch(e) {toast.error(e instanceof Error ? e.message : 'Unable to start payment.', { duration: 10000 });}
    finally {processingRef.current=false;setIsProcessing(false);}
  };
  const cleanupMinutes = service.cleanup_minutes;
  // Base (pre-discount) price — hourly services multiply by the hours selected
  // Seasonal Edit massages book at the Seasonal Edit price while the offer runs (members still get their tier discount on top).
  const seasonalOffer = isHourly ? null : offerFor(service.id);
  const listedPrice = isHourly ? Math.round(service.price * hours * 100) / 100 : service.price;
  const basePrice = seasonalOffer ? seasonalOffer.price_cents / 100 : listedPrice;

  // Treat massage/body services as intake-required even if the DB flag is off.
  const categoryLower = (service.category || "").toLowerCase();
  // Massage/body services need a card on file to hold the time (no-show policy).
  const needsCardHold = !!user && cardsLoaded && savedPaymentMethods.length === 0 && categoryLower !== "recovery";
  const nameLower = (service.name || "").toLowerCase();
  // Body wraps use their own signed wrap intake (sent by the confirmation email and
  // shown on the client's bookings), not this inline massage intake.
  const isWrap = /wrap/.test(`${categoryLower} ${nameLower}`);
  const needsIntake = !isWrap && (
    service.requires_intake_form === true ||
    categoryLower.includes("massage") ||
    categoryLower.includes("body") ||
    nameLower.includes("massage"));

  const triggerIntake = (appointmentId: string, memberId: string | null) => {
    // Always remember so the confirmation screen can offer an "Open Intake Form" CTA.
    setIntakeAppointmentId(appointmentId);
    setIntakeMemberId(memberId);
  };

  let finalPrice = basePrice;
  if (membership) {
    const tier = membership.membership_type?.toLowerCase() || "";
    let discount = 0;
    if (tier.includes("diamond")) discount = 0.12;
    else if (tier.includes("platinum")) discount = 0.10;
    else if (tier.includes("gold")) discount = 0.08;
    else if (tier.includes("silver")) discount = 0.05;

    if (discount > 0) {
      finalPrice = Math.round(basePrice * (1 - discount) * 100) / 100;
    }
  }


  const handleBook = async (
    intakeValues?: Omit<Parameters<typeof submitIntake.mutateAsync>[0], "appointment_id" | "member_id">,
  ) => {
    if(user&&policyApplies&&!usingVoucher&&paymentMethod==='card'){
      const p=profile ?? nonMemberProfile;
      await startGuestCheckout({name:`${p?.first_name ?? ''} ${p?.last_name ?? ''}`.trim(),email:user.email ?? p?.email ?? '',phone:p?.phone ?? '',code:''});
      return;
    }
    // Block repeat taps for the whole charge + booking, not just the booking step.
    if (processingRef.current) return;
    processingRef.current = true;
    setIsProcessing(true);
    const attemptKey = crypto.randomUUID();
    try {
      await handleBookInner(intakeValues, attemptKey);
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  };

  const handleBookInner = async (
    intakeValues: Omit<Parameters<typeof submitIntake.mutateAsync>[0], "appointment_id" | "member_id"> | undefined,
    attemptKey: string,
  ) => {
    let chargedIntentId: string | null = null;
    const onCharged = (id: string) => { chargedIntentId = id; };
    // Card was charged but the booking didn't go through: refund it right away.
    const refundIfCharged = async () => {
      if (!chargedIntentId) return;
      const { data: r } = await supabase.functions.invoke("stripe-payment", {
        body: { action: "refund_own_unbooked_charge", paymentIntentId: chargedIntentId },
      });
      if (r?.refunded) toast.info("Your card charge was refunded because the booking didn't complete.");
      else toast.error("Your booking didn't complete. Please contact the front desk about the card charge.");
    };
    // Persist intake form against a newly-created appointment.
    // Returns true if saved successfully (so confirmation can hide the fallback block).
    const persistIntake = async (
      appointmentId: string | null | undefined,
      memberId: string | null | undefined,
    ): Promise<boolean> => {
      if (!intakeValues || !appointmentId) return false;
      try {
        await submitIntake.mutateAsync({
          ...intakeValues,
          appointment_id: appointmentId,
          member_id: memberId ?? null,
        });
        return true;
      } catch (e: any) {
        console.error("Intake save failed:", e);
        toast.error("Booking confirmed, but the intake form did not save. You can complete it below.");
        return false;
      }
    };

    if (!user) {
      navigate("/auth");
      onOpenChange(false);
      return;
    }

    if (!selectedDate || !selectedTime) {
      toast.error("Please select a date and time");
      return;
    }

    if (!usingVoucher && paymentMethod === "card" && !selectedPaymentMethodId) {
      toast.error("Please add and select a card before booking.");
      return;
    }

    // Resolve therapist + room from availability so the booking is properly assigned
    const { data: chosenWindow, error: assignmentError } = await supabase.rpc("spa_online_assignment", {
      p_service_id: service.id, p_date: format(selectedDate, "yyyy-MM-dd"), p_time: selectedTime, p_duration: durationMinutes,
    });
    if (assignmentError) { toast.error("Could not check that time. Please try again."); return; }
    const slot = availability?.find(w => w.id === chosenWindow);

    if (!slot) {
      toast.error("That time is no longer available. Please pick another.");
      return;
    }

    try {
      let paymentIntentId: string | undefined;

      if (usingVoucher) {
        const appt = await bookAppointment.mutateAsync({
          serviceId: service.id,
          serviceName: service.name,
          serviceCategory: service.category,
          servicePrice: basePrice,
          appointmentDate: selectedDate,
          appointmentTime: selectedTime,
          durationMinutes,
          cleanupMinutes,
          memberNotes: memberNotes || undefined,
          paymentMethod: "mothers_day_voucher",
          voucherCode: appliedVoucher!.code,
          staffId: slot.therapist_id || undefined,
          roomId: slot.room_id || undefined,
        });

        try {
          await redeemMothersDayVoucher(appliedVoucher!.code, appt?.id || null);
        } catch (e: any) {
          toast.error(`Voucher redeem failed: ${e.message}. Please contact the front desk.`);
        }

        if (needsIntake && appt?.id) {
          triggerIntake(appt.id, appt.member_id || null);
        }

        const intakeSaved = await persistIntake(appt?.id, appt?.member_id);

        setConfirmation({
          serviceName: service.name,
          date: selectedDate,
          time: selectedTime,
          durationMinutes,
          paymentSummary: `Prepaid with Mother's Day Voucher (${appliedVoucher!.code})`,
          appointmentId: appt?.id ?? null,
          memberId: appt?.member_id ?? null,
          needsIntake: needsIntake && !!appt?.id && !intakeSaved,
        });
        return;
      }

      if (paymentMethod === "credit" && creditType) {
        const { data: rpcResult, error: rpcError } = await supabase.rpc(
          "book_wellness_appointment" as any,
          {
            p_service_id: service.id,
            p_service_name: service.name,
            p_service_category: service.category,
            p_service_price: basePrice,
            p_appointment_date: format(selectedDate, "yyyy-MM-dd"),
            p_appointment_time: selectedTime,
            p_duration_minutes: durationMinutes,
            p_cleanup_minutes: cleanupMinutes,
            p_credit_type: creditType,
            p_member_notes: memberNotes || null,
          }
        );

        if (rpcError) throw new Error(rpcError.message || "Failed to book with wellness credit");
        const result = rpcResult as any;
        if (!result?.success) throw new Error(result?.error || "Failed to book with wellness credit");

        refetchCredits();
        // Refresh credit history list immediately
        queryClient.invalidateQueries({ queryKey: ["member-credit-history"] });
        queryClient.invalidateQueries({ queryKey: ["spa-appointments"] });
        toast.success(
          `Booked! 1 ${getCreditTypeDisplayName(creditType)} credit used · ${result?.credits_remaining ?? "—"} remaining`
        );

        // Capture appointment id for intake follow-up (RPC returns it as appointment_id)
        const newAppointmentId = result?.appointment_id || result?.id || null;
        if (needsIntake && newAppointmentId) {
          triggerIntake(newAppointmentId, null);
        }

        const intakeSaved = await persistIntake(newAppointmentId, null);

        // Show in-modal confirmation
        setConfirmation({
          serviceName: service.name,
          date: selectedDate,
          time: selectedTime,
          durationMinutes,
          paymentSummary: `Paid with 1 ${getCreditTypeDisplayName(creditType)} Credit · ${result?.credits_remaining ?? 0} remaining`,
          appointmentId: newAppointmentId,
          memberId: null,
          needsIntake: needsIntake && !!newAppointmentId && !intakeSaved,
        });
        return;
      } else {
        if (paymentMethod === "card" && selectedPaymentMethodId) {
          // Find a Stripe customer — member first, fall back to non-member profile
          const { data: memberData } = await supabase
            .from("members")
            .select("id, stripe_customer_id")
            .eq("user_id", user.id)
            .maybeSingle();

          let stripeCustomerId: string | null = memberData?.stripe_customer_id ?? null;

          if (!stripeCustomerId) {
            const { data: nonMember } = await supabase
              .from("non_member_profiles")
              .select("stripe_customer_id")
              .eq("user_id", user.id)
              .maybeSingle();
            stripeCustomerId = nonMember?.stripe_customer_id ?? null;
          }

          if (!stripeCustomerId) {
            throw new Error("No payment method on file. Please add a payment method first.");
          }

          const totalAmountCents = Math.round(finalPrice * 100);

          const { data: chargeData, error: chargeError } = await supabase.functions.invoke("stripe-payment", {
            body: {
              action: "charge_saved_card",
              amount: totalAmountCents,
              description: `Spa Service: ${service.name}`,
              stripeCustomerId,
              paymentMethodId: selectedPaymentMethodId,
              idempotencyKey: attemptKey,
            },
          });

          if (chargeError) throw chargeError;
          if (!chargeData?.success) throw new Error(chargeData?.error || "Payment failed");

          paymentIntentId = chargeData?.paymentIntentId || chargeData?.id;
          if (!paymentIntentId) throw new Error("Payment could not be confirmed. Please contact the front desk.");
          if (paymentIntentId) onCharged(paymentIntentId);
        }

        const appt = await bookAppointment.mutateAsync({
          serviceId: service.id,
          serviceName: service.name,
          serviceCategory: service.category,
          servicePrice: basePrice,
          appointmentDate: selectedDate,
          appointmentTime: selectedTime,
          durationMinutes,
          cleanupMinutes,
          memberNotes: memberNotes || undefined,
          paymentMethod,
          paymentIntentId,
          staffId: slot.therapist_id || undefined,
          roomId: slot.room_id || undefined,
        });

        if (needsIntake && appt?.id) {
          triggerIntake(appt.id, appt.member_id || null);
        }

        const intakeSaved = await persistIntake(appt?.id, appt?.member_id);

        // Build payment summary for confirmation
        let paymentSummary = "Booking confirmed";
        if (paymentMethod === "card") {
          const pm = savedPaymentMethods.find((m) => m.id === selectedPaymentMethodId);
          const last4 = pm?.card?.last4 || pm?.last4;
          const brand = pm?.card?.brand || pm?.brand || "card";
          const total = finalPrice + calculateProcessingFeeFromDollars(finalPrice);
          paymentSummary = last4
            ? `$${total.toFixed(2)} charged to ${brand} •••• ${last4}`
            : `$${total.toFixed(2)} charged to your card`;
        } else if (paymentMethod === "member_account") {
          paymentSummary = `$${finalPrice.toFixed(2)} due at checkout — not charged yet`;
        }

        setConfirmation({
          serviceName: service.name,
          date: selectedDate,
          time: selectedTime,
          durationMinutes,
          paymentSummary,
          appointmentId: appt?.id ?? null,
          memberId: appt?.member_id ?? null,
          needsIntake: needsIntake && !!appt?.id && !intakeSaved,
        });
      }
    } catch (error: any) {
      console.error("Booking error:", error);
      await refundIfCharged();
      const msg: string = error?.message || "Failed to book appointment";
      if (/already booked|no longer available/i.test(msg)) {
        // Someone took this slot first — refresh the grid and clear the selection.
        setSelectedTime("");
        setStep("details");
        queryClient.invalidateQueries({ queryKey: ["spa-booked-slots"] });
        toast.error("Sorry — that time was just taken. Please pick another time.");
        return;
      }
      toast.error(msg);
    }

  };

  const minDate = isSameDayEligible ? startOfDay(new Date()) : addDays(new Date(), 1);
  const maxDate = addMonths(new Date(), 3);

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        {guestFollowUp ? (
          <><DialogHeader><DialogTitle>Your spa booking</DialogTitle><DialogDescription>Confirmation and pre-visit forms</DialogDescription></DialogHeader><GuestSpaFollowUp access={guestFollowUp} onDone={()=>onOpenChange(false)} /></>
        ) : guestPayment ? (
          <><DialogHeader><DialogTitle>Confirm your appointment</DialogTitle><DialogDescription>{service.name} · {selectedDate ? format(selectedDate,'EEE, MMM d') : ''} · {formatTime12h(selectedTime)}</DialogDescription></DialogHeader><SpaGuestCheckout {...guestPayment} contact={{name:guestName,email:guestEmail,phone:guestPhone,smsOptIn:guestSms}} onBack={()=>setGuestPayment(null)} onComplete={access=>{setGuestPayment(null);setGuestFollowUp(access);queryClient.invalidateQueries({queryKey:['spa-booked-slots']});}} /></>
        ) : confirmation ? (
          <>
            <DialogHeader>
              <DialogTitle className="sr-only">Booking Confirmed</DialogTitle>
              <DialogDescription className="sr-only">
                Your {confirmation.serviceName} booking is confirmed.
              </DialogDescription>
            </DialogHeader>
            <div className="py-6 flex flex-col items-center text-center">
              <div className="w-16 h-16 rounded-full bg-accent/15 flex items-center justify-center mb-4">
                <Check className="w-8 h-8 text-accent" />
              </div>
              <h2 className="text-2xl font-semibold mb-1">Booking Confirmed</h2>
              <p className="text-sm text-muted-foreground mb-6">
                We've added this to your schedule.
              </p>

              <div className="w-full max-w-md border rounded-lg divide-y">
                <div className="px-4 py-3 flex justify-between items-start gap-4">
                  <span className="text-sm text-muted-foreground">Service</span>
                  <span className="text-sm font-medium text-right">{confirmation.serviceName}</span>
                </div>
                <div className="px-4 py-3 flex justify-between items-start gap-4">
                  <span className="text-sm text-muted-foreground">Date</span>
                  <span className="text-sm font-medium text-right">
                    {format(confirmation.date, "EEEE, MMMM d, yyyy")}
                  </span>
                </div>
                <div className="px-4 py-3 flex justify-between items-start gap-4">
                  <span className="text-sm text-muted-foreground">Time</span>
                  <span className="text-sm font-medium text-right">
                    {formatTime12h(confirmation.time)} · {confirmation.durationMinutes} min
                  </span>
                </div>
                <div className="px-4 py-3 flex justify-between items-start gap-4">
                  <span className="text-sm text-muted-foreground">Payment</span>
                  <span className="text-sm font-medium text-right">{confirmation.paymentSummary}</span>
                </div>
              </div>

              {confirmation.needsIntake && confirmation.appointmentId && (
                <div className="w-full mt-6 rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 text-left">
                  <div className="flex items-start gap-3 mb-4">
                    <ClipboardCheck className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">Complete your intake form</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Please fill this out now so your therapist can prepare. Takes about a minute.
                      </p>
                    </div>
                  </div>
                  <InlineIntakeForm
                    appointmentId={confirmation.appointmentId}
                    memberId={confirmation.memberId ?? null}
                    onDone={() => {
                      setConfirmation((c) => c ? { ...c, needsIntake: false } : c);
                      toast.success("Intake form saved");
                    }}
                  />
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 w-full max-w-md mt-6">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => onOpenChange(false)}
                >
                  Done
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    onOpenChange(false);
                    navigate(membership ? "/member/wellness" : "/portal/bookings");
                  }}
                >
                  View My Appointments
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </div>
          </>

        ) : step === "intake" && needsIntake ? (
          <>
            <DialogHeader>
              <DialogTitle>Intake Form — {service.name}</DialogTitle>
              <DialogDescription>
                Last step. Share a few details so your therapist can tailor your session.
              </DialogDescription>
            </DialogHeader>
            <div className="py-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mb-2 -ml-2"
                onClick={() => setStep("details")}
                disabled={isProcessing || bookAppointment.isPending || submitIntake.isPending}
              >
                ← Back to booking details
              </Button>
              <SpaIntakeForm
                showHeader={false}
                isSubmitting={isProcessing || bookAppointment.isPending || submitIntake.isPending}
                submitLabel={
                  usingVoucher
                    ? "Confirm & Book with Voucher"
                    : paymentMethod === "credit"
                    ? "Confirm & Book with Credit"
                    : `Confirm & Book $${(paymentMethod === "card"
                        ? finalPrice + calculateProcessingFeeFromDollars(finalPrice)
                        : finalPrice
                      ).toFixed(2)}`
                }
                onSubmit={async (values) => {
                  await handleBook(values);
                }}
              />
            </div>
          </>
        ) : (
          <>
        <DialogHeader>
          <DialogTitle>Book {isSeaweedRitual(service) ? SEAWEED_RITUAL_NAME : service.name}</DialogTitle>
          <DialogDescription>
            {isHourly
              ? `Choose how many hours you'd like, then pick your date and time. $${service.price.toFixed(0)} per hour.`
              : `Select your preferred date and time for this ${sessionMinutesText(service)} min service.`}
          </DialogDescription>
        </DialogHeader>


        <div className="space-y-6 py-4">
          {/* Service Details */}
          <div className="p-4 bg-secondary/50 rounded-md">
            <div className="flex justify-between items-start mb-2">
              <div>
                <h4 className="font-semibold">{isSeaweedRitual(service) ? SEAWEED_RITUAL_NAME : service.name}</h4>
                <p className="text-sm text-muted-foreground">{service.category}</p>
              </div>
              <div className="text-right">
                {paymentMethod === "credit" ? (
                  <>
                    <p className="text-sm text-muted-foreground line-through">${basePrice.toFixed(2)}</p>
                    <p className="text-lg font-semibold text-accent">Covered</p>
                    <p className="text-xs text-muted-foreground">Using Member Credit</p>
                  </>
                ) : (membership && finalPrice < basePrice) || seasonalOffer ? (
                  <>
                    <p className="text-sm text-muted-foreground line-through">${listedPrice.toFixed(2)}</p>
                    {seasonalOffer && <p className="text-xs text-muted-foreground">Seasonal Edit · ${basePrice.toFixed(2)}</p>}
                    <p className="text-lg font-semibold text-accent">${finalPrice.toFixed(2)}</p>
                    {membership && finalPrice < basePrice && <p className="text-xs text-muted-foreground">{memberPriceLabel(membership?.membership_type)}</p>}
                  </>
                ) : (
                  <p className="text-lg font-semibold">${basePrice.toFixed(2)}</p>
                )}
                {isHourly && (
                  <p className="text-xs text-muted-foreground">
                    ${service.price.toFixed(0)}/hr × {hours} {hours === 1 ? "hour" : "hours"}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {effectiveDuration} min
              </span>
              <span className="text-xs">+ {service.cleanup_minutes} min cleanup</span>
            </div>
            {isSeaweedRitual(service) && <p className="text-xs text-muted-foreground mt-3 leading-relaxed">{SEAWEED_RITUAL_PREPARATION}</p>}
            {!isSeaweedRitual(service) && isBodyWrapService(service.category, service.name) && isExtendedWrap(service.name) && <p className="text-xs text-muted-foreground mt-3 leading-relaxed">{EXTENDED_WRAP_PREP_NOTE}</p>}
          </div>

          {/* Hours selector for hourly rentals */}
          {isHourly && (
            <div className="space-y-2">
              <Label>How many hours?</Label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHours(h)}
                    className={cn(
                      "px-3 py-2 text-sm rounded-md border transition-colors",
                      hours === h
                        ? "bg-accent text-accent-foreground border-accent"
                        : "hover:bg-secondary border-border"
                    )}
                  >
                    {h} {h === 1 ? "hr" : "hrs"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Total: ${finalPrice.toFixed(2)} for {effectiveDuration / 60} {effectiveDuration === 60 ? "hour" : "hours"}
              </p>
            </div>
          )}

          {/* Date Selection */}
          <div className="space-y-2">
            <Label>Select Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !selectedDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  disabled={(date) => {
                    if (date < minDate || date > maxDate) return true;
                    if (closuresLoading || closuresError) return true;
                    if (closureSlots?.some(c => c.closure_date === format(date, "yyyy-MM-dd") && !c.staff_id && !c.room_id && c.duration_minutes === 1440)) return true;
                    // Disable dates with no therapist coverage for this service
                    return !hasCoverageOnDate(availability, service.id, date);
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            {windowHint && (
              <p className="text-xs text-muted-foreground">
                Available: {formatTime12h(windowHint.start)} – {formatTime12h(windowHint.end)} (last booking {formatTime12h(windowHint.latestStart)})
              </p>
            )}
          </div>

          {/* Time Selection */}
          {selectedDate && (
            <div className="space-y-2">
              <Label>Select Time</Label>
              {!coverageOnDate ? (
                <div className="rounded-md border bg-muted/30 p-4 space-y-3">
                  <p className="text-sm font-medium">
                    No appointments available on {format(selectedDate, "EEEE, MMMM d")}.
                  </p>
                  {nextAvailable ? (
                    <Button
                      variant="outline"
                      className="w-full justify-between"
                      onClick={() => {
                        setSelectedDate(nextAvailable.date);
                        setSelectedTime(nextAvailable.time);
                      }}
                    >
                      <span>
                        Next available: {format(nextAvailable.date, "EEEE, MMM d")} at {formatTime12h(nextAvailable.time)}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No availability found in the next 60 days. Please contact the front desk.
                    </p>
                  )}
                </div>
              ) : availableStartTimes.length === 0 ? (
                <div className="rounded-md border bg-muted/30 p-4 space-y-3">
                  <p className="text-sm font-medium">
                    No openings on {format(selectedDate, "EEEE, MMMM d")} that fit this service.
                  </p>
                  {bookingNoticeMinutes > 0 && isSameDay(selectedDate, new Date()) && (
                    <p className="text-xs text-muted-foreground">
                      Online bookings need at least 2 hours' notice. Members can message us to request a time sooner today.
                    </p>
                  )}
                  {nextAvailable && (
                    <Button
                      variant="outline"
                      className="w-full justify-between"
                      onClick={() => {
                        setSelectedDate(nextAvailable.date);
                        setSelectedTime(nextAvailable.time);
                      }}
                    >
                      <span>
                        Next available: {format(nextAvailable.date, "EEEE, MMM d")} at {formatTime12h(nextAvailable.time)}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto p-2 border rounded-md">
                  {availableStartTimes.map((time) => {
                    const isSelected = selectedTime === time;
                    return (
                      <button
                        key={time}
                        type="button"
                        onClick={() => setSelectedTime(time)}
                        className={cn(
                          "px-3 py-2 text-sm rounded-md border transition-colors",
                          isSelected && "bg-accent text-accent-foreground border-accent",
                          !isSelected && "hover:bg-secondary border-border"
                        )}
                      >
                        {formatTime12h(time)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!user && selectedTime && (
            <section className="space-y-4 border-t border-border pt-4">
              <h3 className="font-semibold">Your details</h3>
              <div className="space-y-2"><Label htmlFor="spa-guest-name">Full name</Label><Input id="spa-guest-name" autoComplete="name" value={guestName} onChange={e=>setGuestName(e.target.value)} maxLength={120} required /></div>
              <div className="space-y-2"><Label htmlFor="spa-guest-email">Email</Label><Input id="spa-guest-email" type="email" autoComplete="email" value={guestEmail} onChange={e=>setGuestEmail(e.target.value)} maxLength={255} required /></div>
              <div className="space-y-2"><Label htmlFor="spa-guest-phone">Mobile number</Label><Input id="spa-guest-phone" type="tel" autoComplete="tel" value={guestPhone} onChange={e=>setGuestPhone(e.target.value)} maxLength={30} required /></div>
              <SmsConsentCheckbox id="spa-guest-sms" checked={guestSms} onCheckedChange={setGuestSms} />
              <div className="space-y-2 rounded-md border border-border p-3">
                <Label htmlFor="spa-guest-code" className="flex items-center gap-2"><Heart className="h-4 w-4 text-accent" />Voucher or gift card (optional)</Label>
                <Input id="spa-guest-code" placeholder="MOM-XXXXXX or STORM-XXXX-XXXX" value={guestCode} onChange={e=>{setGuestCode(e.target.value.toUpperCase());setGuestCodeError('');}} maxLength={40} className="font-mono tracking-wider" autoComplete="off" />
                {guestCodeError ? <p role="alert" className="text-xs text-destructive">{guestCodeError}</p> : <p className="text-xs text-muted-foreground">Enter your voucher or gift card code here — not in the card number box. Your card is only charged for anything the code doesn't cover.</p>}
              </div>
            </section>
          )}

          {/* Mother's Day Voucher */}
          {user && <>
          <div className="rounded-md border p-3 space-y-2" style={{ borderColor: "#c9a86a", background: "#fdfaf3" }}>
            <Label className="flex items-center gap-2 text-sm" style={{ color: "#a17e3a" }}>
              <Heart className="h-4 w-4" /> Voucher or gift card
            </Label>
            {appliedVoucher ? (
              <div className="flex items-center justify-between gap-2 p-2 rounded bg-emerald-50 border border-emerald-200">
                <div className="text-sm">
                  <div className="font-medium text-emerald-900">{appliedVoucher.code} applied · $0 due</div>
                  <div className="text-xs text-emerald-700">
                    {appliedVoucher.massage_choice} · {appliedVoucher.massage_duration} min · prepaid
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => { clearVoucher(); setVoucherInput(""); }}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <Input
                    placeholder="MOM-XXXXXX or STORM-XXXX-XXXX"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    className="font-mono tracking-wider"
                  />
                  <Button size="sm" onClick={handleApplyVoucher} disabled={applyingVoucher || !voucherInput.trim()}>
                    {applyingVoucher ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
                  </Button>
                </div>
                {voucherError && (
                  <p className="text-xs text-destructive">{voucherError}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Have a voucher or gift card code? Enter it here (not in the card number box) — your card is only charged for anything it doesn't cover.
                </p>
              </>
            )}
          </div>

          {/* Payment Method */}
          {!usingVoucher && (
          <div className="space-y-2">
            <Label>Payment Method</Label>
            <Select value={paymentMethod} onValueChange={(value: PaymentMethodType) => setPaymentMethod(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {canUseCredit && creditType && (
                  <SelectItem value="credit">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-accent" />
                      Use {getCreditTypeDisplayName(creditType)} Credit ({availableCredit?.credits_remaining} remaining)
                    </div>
                  </SelectItem>
                )}
                <SelectItem value="card">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4" />
                    Credit/Debit Card
                  </div>
                </SelectItem>
                {membership && !policyApplies && (
                  <SelectItem value="member_account">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4" />
                      Charge to Member Account
                    </div>
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          )}

          {!usingVoucher && paymentMethod === "credit" && availableCredit && creditType && (
            <div className="p-3 bg-accent/10 border border-accent/20 rounded-md">
              <div className="flex items-center gap-2 text-accent">
                <Sparkles className="w-4 h-4" />
                <span className="font-medium">Using Member Credit</span>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                1 {getCreditTypeDisplayName(creditType)} credit will be deducted.
                You have {availableCredit.credits_remaining} credit{availableCredit.credits_remaining > 1 ? "s" : ""} remaining.
              </p>
            </div>
          )}

          {!usingVoucher && paymentMethod === "card" && savedPaymentMethods.length > 0 && (
            <div className="space-y-2">
              <Label>Select Card</Label>
              <Select value={selectedPaymentMethodId || ""} onValueChange={setSelectedPaymentMethodId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a card" />
                </SelectTrigger>
                <SelectContent>
                  {savedPaymentMethods.map((pm) => (
                    <SelectItem key={pm.id} value={pm.id}>
                      {pm.card?.brand?.toUpperCase()} •••• {pm.card?.last4} (Expires {pm.card?.exp_month}/{pm.card?.exp_year})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          </>}

          {/* Member Notes */}
          <div className="space-y-2">
            <Label>Special Requests or Notes (Optional)</Label>
            <Textarea
              placeholder="Any preferences, concerns, or special requests..."
              value={memberNotes}
              onChange={(e) => setMemberNotes(e.target.value)}
              rows={3}
            />
          </div>

          {policyApplies&&<section className="space-y-2 border-t pt-4">
            {!usingVoucher&&paymentMethod==='card'&&<RadioGroup aria-label="Booking payment" value={paymentChoice} onValueChange={v=>setPaymentChoice(v as 'deposit'|'full')}>
              <label className="flex items-start gap-3 py-2"><RadioGroupItem value="deposit"/><span>{SPA_HOLD_NOTICE}</span></label>
              <label className="flex items-start gap-3 py-2"><RadioGroupItem value="full"/><span>{SPA_FULL_PAYMENT_NOTICE}</span></label>
            </RadioGroup>}
            <p className="text-sm text-muted-foreground">{SPA_CANCELLATION_NOTICE}</p>
          </section>}
          {/* Total */}
          <div className="border-t pt-4 space-y-1">
            {usingVoucher ? (
              <div className="flex justify-between items-center text-lg font-semibold">
                <span>Total</span>
                <span className="text-accent">Covered (Mother's Day Voucher)</span>
              </div>
            ) : paymentMethod === "credit" ? (
              <div className="flex justify-between items-center text-lg font-semibold">
                <span>Total</span>
                <span className="text-accent">Covered (1 Credit)</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-sm">
                  <span>Service</span>
                  <span>${finalPrice.toFixed(2)}</span>
                </div>
                {paymentMethod === "card" && (
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Processing Fee</span>
                    <span>+${(policyApplies&&paymentChoice==="deposit"?0:calculateProcessingFeeFromDollars(finalPrice)).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-lg font-semibold">
                  <span>Total</span>
                  <span className="text-accent">
                    ${paymentMethod === "card"
                      ? (policyApplies&&paymentChoice==="deposit"?Math.min(finalPrice,50):finalPrice + calculateProcessingFeeFromDollars(finalPrice)).toFixed(2)
                      : finalPrice.toFixed(2)}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Waiver — asked only once they've picked a time */}
          {user && !hasLiabilityWaiver && selectedTime && (
            <div className="space-y-3 border rounded-lg p-4 bg-muted/30">
              <div className="flex items-start gap-2">
                <FileCheck className="h-4 w-4 mt-0.5 text-gold" />
                <div>
                  <p className="text-sm font-medium">One last thing: our liability waiver</p>
                  <p className="text-xs text-muted-foreground">Sign once and you're set for every future visit.</p>
                </div>
              </div>
              {liabilityWaiverPdf && (
                <Button variant="outline" size="sm" className="w-full gap-2" asChild>
                  <a href={liabilityWaiverPdf} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                    Open & Review Waiver PDF
                  </a>
                </Button>
              )}
              <div className="flex items-start gap-3">
                <Checkbox
                  id="spa-waiver-inline"
                  checked={waiverAcknowledged}
                  onCheckedChange={(v) => setWaiverAcknowledged(v === true)}
                />
                <label htmlFor="spa-waiver-inline" className="text-sm leading-snug cursor-pointer">
                  I have reviewed the Liability Waiver and agree to its terms
                </label>
              </div>
              <Button
                onClick={handleSignWaiverInline}
                disabled={!waiverAcknowledged || isSigningWaiver || isSigningNonMemberWaiver}
                className="w-full"
              >
                {(isSigningWaiver || isSigningNonMemberWaiver) ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Signing...</>
                ) : (
                  <><Check className="h-4 w-4 mr-2" />I Agree — Sign Waiver</>
                )}
              </Button>
            </div>
          )}

          {/* Card to hold the appointment (no-show policy) */}
          {!policyApplies && needsCardHold && selectedTime && (
            <Alert>
              <CreditCard className="h-4 w-4" />
              <AlertTitle>Add a card to hold this time</AlertTitle>
              <AlertDescription className="mt-1 space-y-2">
                <p className="text-sm">We keep a card on file for late cancellations and no-shows.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onOpenChange(false);
                    navigate(membership ? "/member/payment-methods" : "/portal/payment-methods");
                  }}
                >
                  Add a card
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </div>

        {user && !phoneLoading && !hasPhone && (
          <div className="mt-2">
            <PhoneRequiredGate reason="We use it for spa appointment reminders and last-minute schedule changes. Required to book." />
          </div>
        )}
        <div className="flex gap-2 justify-end">

          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!user) { void startGuestCheckout(); return; }
              if(policyApplies&&!usingVoucher&&paymentMethod==='card'){void handleBook();return;}
              if (needsIntake) {
                // Validate prerequisites before advancing to intake step
                if (!selectedDate || !selectedTime) {
                  toast.error("Please select a date and time");
                  return;
                }
                if (
                  !usingVoucher &&
                  paymentMethod === "card" &&
                  !selectedPaymentMethodId &&
                  savedPaymentMethods.length > 0
                ) {
                  toast.error("Please select a payment method");
                  return;
                }
                setStep("intake");
                return;
              }
              void handleBook();
            }}
            disabled={
              !selectedDate ||
              !selectedTime ||
              bookAppointment.isPending ||
              isProcessing ||
              (!policyApplies && !usingVoucher && paymentMethod === "card" && !selectedPaymentMethodId && savedPaymentMethods.length > 0) ||
              (!!user && !hasPhone) ||
              (!!user && !hasLiabilityWaiver) ||
              (!policyApplies && needsCardHold)
            }

          >
            {isProcessing || bookAppointment.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {paymentMethod === "card" && !usingVoucher ? "Processing payment…" : "Booking..."}
              </>
            ) : !user || (policyApplies&&!usingVoucher&&paymentMethod==="card") ? (
              <>Continue to Payment <ArrowRight className="w-4 h-4 ml-2" /></>
            ) : needsIntake ? (
              <>Continue to Intake <ArrowRight className="w-4 h-4 ml-2" /></>
            ) : usingVoucher ? (
              "Book with Voucher"
            ) : paymentMethod === "credit" ? (
              "Book with Credit"
            ) : (
              policyApplies&&paymentChoice==='deposit' ? 'Hold my appointment for $50' : `Book for $${finalPrice.toFixed(2)}`
            )}
          </Button>
        </div>

        </>
        )}
      </DialogContent>
    </Dialog>

    <IntakeFormDialog
      open={intakeOpen}
      onOpenChange={setIntakeOpen}
      appointmentId={intakeAppointmentId}
      memberId={intakeMemberId}
      serviceName={service?.name}
    />
    </>
  );
}

function InlineIntakeForm({
  appointmentId,
  memberId,
  onDone,
}: {
  appointmentId: string;
  memberId: string | null;
  onDone: () => void;
}) {
  const { data: existing } = useIntakeForm(appointmentId);
  const submit = useSubmitIntakeForm();
  return (
    <SpaIntakeForm
      initial={existing}
      isSubmitting={submit.isPending}
      submitLabel={existing ? "Update Intake Form" : "Submit Intake Form"}
      showHeader={false}
      onSubmit={async (values) => {
        await submit.mutateAsync({
          ...values,
          appointment_id: appointmentId,
          member_id: memberId,
        });
        onDone();
      }}
    />
  );
}
