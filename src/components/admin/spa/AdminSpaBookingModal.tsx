import { useState, useMemo, useCallback, useEffect } from "react";
import { CardLinkStatus, cardLinkStatusKey } from "@/components/admin/CardLinkStatus";

const BODY_WRAP_ROOMS = ["Spa Room 6"];
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, AlertTriangle, Search, FileCheck, ArrowRight, Info, CreditCard, Heart, X } from "lucide-react";
import { useApplyMothersDayVoucher, redeemMothersDayVoucher } from "@/hooks/useApplyMothersDayVoucher";
import { useSpaServices, useSpaTherapists, useSpaRooms, useSpaServiceAvailability } from "@/hooks/useSpaManagement";
import { useCheckSpaAvailability, useSpaBookedSlots, sendSpaNotifications } from "@/hooks/useSpaBooking";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format, addDays } from "date-fns";
import { formatTime12h } from "@/lib/timeFormat";
import { useSpaTreatmentZones } from "@/hooks/useSpaTreatmentZones";
import { activeZones, zoneTakesRequests } from "@/lib/spaZones";
import { parseTimeInput } from "@/lib/parseTimeInput";
import { useSpaAssignmentOptions } from "@/hooks/useSpaAssignment";
import { seasonalOfferForService, seasonalSpaPrice, type SeasonalSpaOffer } from "@/lib/seasonalSpaPrice";
import {
  findCoveringSlot,
  hasCoverageOnDate,
  findNextAvailableSlot,
  getServiceWindowForDate,
  latestStartTime,
  generateAvailableStartTimes,
} from "@/lib/spaAvailability";

export interface SpaBookingPrefill {
  therapistId?: string | null;
  serviceName?: string | null;
  date?: string | null; // yyyy-MM-dd
  time?: string | null; // HH:mm
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
}

interface AdminSpaBookingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: Date;
  /** Fill the form from a client request */
  prefill?: SpaBookingPrefill;
  onBooked?: (appointmentId: string | null, notified?: boolean) => void;
}

export function AdminSpaBookingModal({ open, onOpenChange, defaultDate, prefill, onBooked }: AdminSpaBookingModalProps) {
  const queryClient = useQueryClient();
  const { user: adminUser } = useAuth();
  const { data: services } = useSpaServices();
  const { data: therapists } = useSpaTherapists();
  const { data: rooms } = useSpaRooms();
  const { data: availability } = useSpaServiceAvailability();

  type CustomerType = "member" | "non_member" | "guest";
  interface SelectedCustomer {
    type: CustomerType;
    memberId: string | null;
    userId: string | null;
    stripeCustomerId: string | null;
    name: string;
    email: string | null;
    phone?: string | null;
    waiverSigned: boolean;
    cardBrand: string | null;
    cardLast4: string | null;
    membershipType?: string | null;
  }

  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<SelectedCustomer | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInName, setWalkInName] = useState("");
  const [walkInEmail, setWalkInEmail] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [visitType, setVisitType] = useState<"first" | "returning">("first");
  const [appointmentDate, setAppointmentDate] = useState(
    defaultDate ? format(defaultDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd")
  );
  const [appointmentTime, setAppointmentTime] = useState(""); // HH:mm internal
  const [timeInputDisplay, setTimeInputDisplay] = useState(""); // what user sees/types
  const [timeError, setTimeError] = useState<string | null>(null);
  const [therapistId, setTherapistId] = useState<string>("auto");
  const { data: assignmentOptions, error: assignmentError } = useSpaAssignmentOptions(serviceId || undefined, appointmentDate, appointmentTime || null);
  const [roomId, setRoomId] = useState<string>("auto");
  const [allowOutsideWindow, setAllowOutsideWindow] = useState(false);
  const [staffNotes, setStaffNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("in_person");
  const [conflict, setConflict] = useState<string | null>(null);
  const [resolvedTherapistId, setResolvedTherapistId] = useState<string | null>(null);
  const [resolvedRoomId, setResolvedRoomId] = useState<string | null>(null);

  // Mother's Day voucher
  const [voucherInput, setVoucherInput] = useState("");
  const { apply: applyVoucher, clear: clearVoucher, applying: applyingVoucher, applied: appliedVoucher, error: voucherError } = useApplyMothersDayVoucher();
  const [reminderSending, setReminderSending] = useState(false);
  const [sendConfirmation, setSendConfirmation] = useState(true);
  const [textConsent, setTextConsent] = useState(false);
  const [verbalWaiver, setVerbalWaiver] = useState(false);

  // Prefill from a client request (service, day/time, contact, notes)
  useEffect(() => {
    if (!open || !prefill) return;
    if (prefill.serviceName && services?.length) {
      const s = services.find((x: any) => x.name === prefill.serviceName);
      if (s) setServiceId(s.id);
    }
    if (prefill.date) setAppointmentDate(prefill.date);
    if (prefill.therapistId) setTherapistId(prefill.therapistId);
    if (prefill.time) {
      setAppointmentTime(prefill.time);
      setTimeInputDisplay(formatTime12h(prefill.time));
    }
    if (prefill.email) setCustomerSearch(prefill.email);
    setWalkInName(prefill.name || "");
    setWalkInEmail(prefill.email || "");
    setWalkInPhone(prefill.phone || "");
    if (prefill.name) setWalkInOpen(true);
    if (prefill.notes) setStaffNotes(`Client request: ${prefill.notes}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill?.serviceName, prefill?.date, prefill?.time, prefill?.email, services?.length]);

  const handleApplyVoucher = async () => {
    const res = await applyVoucher(voucherInput);
    if (res.ok && res.voucher) {
      // Auto-pick the matching massage service if not already chosen
      const matched = (services || []).find(
        (s) => (s.category || "").toLowerCase().includes("massage") &&
          (s.duration_minutes === res.voucher!.massage_duration)
      );
      if (matched) {
        setServiceId(matched.id);
      }
      setPaymentMethod("comp");
      toast.success("Voucher applied — $0 due");
    }
  };

  const handleSendReminder = async () => {
    // Need voucher_id; do a fresh lookup since blocked state clears applied
    setReminderSending(true);
    try {
      const code = voucherInput.trim().toUpperCase();
      const { data: lookup } = await supabase.rpc("lookup_mothers_day_voucher", { p_code: code });
      const v = lookup as any;
      if (!v?.found || !v?.id) { toast.error("Voucher not found"); return; }
      const { error } = await supabase.functions.invoke("send-mothers-day-checkout-reminder", {
        body: { voucher_id: v.id },
      });
      if (error) throw error;
      toast.success("Checkout reminder sent");
    } catch (e: any) {
      toast.error(e.message || "Could not send reminder");
    } finally {
      setReminderSending(false);
    }
  };

  // Unified customer search across members, non-members, and saved guests
  const { data: customerResults } = useQuery({
    queryKey: ["spa-customer-search", customerSearch],
    queryFn: async () => {
      if (customerSearch.length < 2) return [];
      const term = `%${customerSearch}%`;

      const [membersRes, nonMembersRes, guestsRes] = await Promise.all([
        supabase
          .from("members")
          .select("id, first_name, last_name, email, membership_type, user_id, stripe_customer_id, card_brand, card_last4")
          .or(`first_name.ilike.${term},last_name.ilike.${term},email.ilike.${term}`)
          .limit(8),
        (supabase.from as any)("non_member_profiles")
          .select("user_id, first_name, last_name, email, stripe_customer_id, card_brand, card_last4, waiver_signed")
          .or(`first_name.ilike.${term},last_name.ilike.${term},email.ilike.${term}`)
          .limit(8),
        supabase
          .from("guest_passes")
          .select("id, guest_name, guest_email, user_id, stripe_customer_id, card_brand, card_last4")
          .not("stripe_customer_id", "is", null)
          .or(`guest_name.ilike.${term},guest_email.ilike.${term}`)
          .limit(8),
      ]);

      const results: Array<{
        key: string;
        type: CustomerType;
        memberId: string | null;
        userId: string | null;
        stripeCustomerId: string | null;
        name: string;
        email: string | null;
        cardBrand: string | null;
        cardLast4: string | null;
        waiverSigned: boolean | null;
        badgeLabel: string;
      }> = [];

      (membersRes.data || []).forEach((m: any) => {
        results.push({
          key: `m-${m.id}`,
          type: "member",
          memberId: m.id,
          userId: m.user_id || null,
          stripeCustomerId: m.stripe_customer_id || null,
          name: `${m.first_name} ${m.last_name}`.trim(),
          email: m.email || null,
          cardBrand: m.card_brand || null,
          cardLast4: m.card_last4 || null,
          waiverSigned: null,
          badgeLabel: m.membership_type || "Member",
        });
      });

      const seenUserIds = new Set(
        (membersRes.data || []).map((m: any) => m.user_id).filter(Boolean)
      );

      (nonMembersRes.data || []).forEach((nm: any) => {
        if (nm.user_id && seenUserIds.has(nm.user_id)) return; // de-dupe
        results.push({
          key: `nm-${nm.user_id}`,
          type: "non_member",
          memberId: null,
          userId: nm.user_id,
          stripeCustomerId: nm.stripe_customer_id || null,
          name: `${nm.first_name || ""} ${nm.last_name || ""}`.trim() || nm.email || "Non-member",
          email: nm.email || null,
          cardBrand: nm.card_brand || null,
          cardLast4: nm.card_last4 || null,
          waiverSigned: nm.waiver_signed === true,
          badgeLabel: "Non-Member",
        });
      });

      const seenGuestEmails = new Set(
        results.map((r) => (r.email || "").toLowerCase()).filter(Boolean)
      );

      (guestsRes.data || []).forEach((g: any) => {
        const email = (g.guest_email || "").toLowerCase();
        if (email && seenGuestEmails.has(email)) return; // already covered as member/non-member
        results.push({
          key: `g-${g.id}`,
          type: "guest",
          memberId: null,
          userId: g.user_id || null,
          stripeCustomerId: g.stripe_customer_id || null,
          name: g.guest_name || g.guest_email || "Guest",
          email: g.guest_email || null,
          cardBrand: g.card_brand || null,
          cardLast4: g.card_last4 || null,
          waiverSigned: null,
          badgeLabel: "Guest",
        });
      });

      return results.slice(0, 15);
    },
    enabled: customerSearch.length >= 2,
  });

  const checkCustomerWaiver = async (
    type: CustomerType,
    userId: string | null,
    knownWaiver: boolean | null
  ): Promise<boolean> => {
    if (type === "guest") return false; // walk-in guest, no portal account
    if (knownWaiver === true) return true;
    if (!userId) return false;
    const { data: profileData } = await supabase
      .from("profiles")
      .select("waiver_signed")
      .eq("user_id", userId)
      .maybeSingle();
    if (profileData?.waiver_signed) return true;
    const { data: nonMemberData } = await (supabase.from as any)("non_member_profiles")
      .select("waiver_signed")
      .eq("user_id", userId)
      .maybeSingle();
    return nonMemberData?.waiver_signed === true;
  };

  const handleSelectCustomer = async (
    candidate: NonNullable<typeof customerResults>[number]
  ) => {
    const waiver = await checkCustomerWaiver(candidate.type, candidate.userId, candidate.waiverSigned);
    setSelectedCustomer({
      type: candidate.type,
      memberId: candidate.memberId,
      userId: candidate.userId,
      stripeCustomerId: candidate.stripeCustomerId,
      name: candidate.name,
      email: candidate.email,
      waiverSigned: waiver,
      cardBrand: candidate.cardBrand,
      cardLast4: candidate.cardLast4,
      membershipType: candidate.type === "member" ? candidate.badgeLabel : null,
    });
    setCustomerSearch("");
  };

  const selectedService = useMemo(
    () => services?.find((s) => s.id === serviceId),
    [services, serviceId]
  );
  // Zone-based services (Aella Sculpt) need exactly one treatment area per appointment.
  const { data: seasonalOffers = [] } = useQuery({
    queryKey: ["seasonal-spa-offers-admin"],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("gift_card_offers")
        .select("id, label, price_cents, covers_service_ids, starts_at, ends_at, is_active")
        .is("class_offer_key", null)
        .eq("is_active", true);
      return (data ?? []) as SeasonalSpaOffer[];
    },
  });
  const seasonalOffer = seasonalOfferForService(seasonalOffers, serviceId);
  const [useSeasonalPrice, setUseSeasonalPrice] = useState(false);
  useEffect(() => { setUseSeasonalPrice(false); }, [serviceId]);
  const seasonalMemberType = selectedCustomer?.type === "member" ? selectedCustomer.membershipType ?? null : null;
  const seasonalPrice = seasonalOffer ? seasonalSpaPrice(seasonalOffer, seasonalMemberType) : null;
  const applySeasonal = !!seasonalOffer && useSeasonalPrice && seasonalPrice !== null;
  const { data: zoneRows = [] } = useSpaTreatmentZones();
  const serviceKey = (selectedService as { service_key?: string | null } | undefined)?.service_key ?? null;
  const serviceZones = serviceKey ? activeZones(zoneRows, serviceKey) : [];
  useEffect(() => { setZoneId(""); setVisitType("first"); }, [serviceId]);

  // Body Wraps have no posted hours: staff book any time in the dedicated wrap room.
  useEffect(() => {
    if (selectedService?.category !== "Body Wraps") return;
    setAllowOutsideWindow(true);
    const wrapRooms = (rooms || []).filter((r) => r.is_active && BODY_WRAP_ROOMS.includes(r.name));
    setRoomId((cur) => (wrapRooms.some((r) => r.id === cur) ? cur : wrapRooms[0]?.id || "auto"));
  }, [selectedService?.id, rooms]);

  const dateObj = useMemo(() => new Date(appointmentDate + "T12:00:00"), [appointmentDate]);

  // Existing bookings on this date — used to filter booked slots out of the grid hint
  const { data: bookedSlots } = useSpaBookedSlots(dateObj);

  // Day-level coverage info for the selected service+date
  const coverageOnDate = useMemo(() => {
    if (!serviceId) return false;
    return hasCoverageOnDate(availability, serviceId, dateObj);
  }, [availability, serviceId, dateObj]);

  // Window hint with last-booking time
  const windowHint = useMemo(() => {
    if (!selectedService) return null;
    const w = getServiceWindowForDate(availability, serviceId, dateObj);
    if (!w) return null;
    const last = latestStartTime(w.end, selectedService.duration_minutes, selectedService.cleanup_minutes);
    return { start: w.start, end: w.end, latestStart: last };
  }, [availability, selectedService, serviceId, dateObj]);

  // Available start times remaining on this date for the selected service & resources.
  // Used to show a "X slots already booked" hint.
  const availableStartTimes = useMemo(() => {
    if (!selectedService || !serviceId) return [];
    return generateAvailableStartTimes(
      availability,
      serviceId,
      dateObj,
      selectedService.duration_minutes,
      selectedService.cleanup_minutes,
      bookedSlots,
      {
        therapistId: therapistId !== "auto" ? therapistId : undefined,
        roomId: roomId !== "auto" ? roomId : undefined,
      },
      undefined,
      allowOutsideWindow
    );
  }, [availability, selectedService, serviceId, dateObj, bookedSlots, therapistId, roomId, allowOutsideWindow]);

  const totalPossibleStartTimes = useMemo(() => {
    if (!selectedService || !serviceId) return 0;
    return generateAvailableStartTimes(
      availability,
      serviceId,
      dateObj,
      selectedService.duration_minutes,
      selectedService.cleanup_minutes,
      undefined,
      undefined,
      undefined,
      allowOutsideWindow
    ).length;
  }, [availability, selectedService, serviceId, dateObj, allowOutsideWindow]);

  // Next-available helper for empty days
  const nextAvailable = useMemo(() => {
    if (!selectedService) return null;
    if (coverageOnDate) return null;
    return findNextAvailableSlot(
      availability,
      serviceId,
      dateObj,
      selectedService.duration_minutes,
      selectedService.cleanup_minutes
    );
  }, [availability, selectedService, serviceId, dateObj, coverageOnDate]);

  const checkAvail = useCheckSpaAvailability();

  const runConflictCheck = useCallback(
    async (time: string) => {
      setConflict(null);
      setResolvedTherapistId(null);
      setResolvedRoomId(null);
      if (!selectedService) return;

      const slot = findCoveringSlot(
        availability,
        serviceId,
        dateObj,
        time,
        selectedService.duration_minutes,
        selectedService.cleanup_minutes,
        allowOutsideWindow
      );

      const hasManualTherapist = therapistId !== "auto";
      const hasManualRoom = roomId !== "auto";

      if (!slot && (!hasManualTherapist || !hasManualRoom)) {
        setConflict(
          "That time is outside the configured therapist or room availability for this service. Pick another time, turn on \"Allow time outside posted hours\", or assign a therapist and room manually."
        );
        return;
      }


      const { data: choices, error: choiceError } = await supabase.rpc("staff_spa_assignment_options", {
        p_service_id: serviceId, p_date: appointmentDate, p_time: time,
      });
      if (choiceError) { setConflict(choiceError.message); return; }
      const hasApproved = choices?.some(c => c.approved);
      const auto = choices?.find(c => c.approved && c.available);
      const manual = choices?.find(c => c.therapist_id === therapistId);
      if (hasManualTherapist && hasApproved && !manual?.approved) {
        setConflict("This therapist is not approved for this treatment."); return;
      }
      if (!hasManualTherapist && hasApproved && !auto && !allowOutsideWindow) {
        setConflict("No approved therapist is available at this time."); return;
      }
      const resolvedTherapist = hasManualTherapist ? therapistId : auto?.therapist_id || slot?.therapist_id || null;
      const resolvedRoom = hasManualRoom ? roomId : auto?.room_id || slot?.room_id || null;
      setResolvedTherapistId(resolvedTherapist);
      setResolvedRoomId(resolvedRoom);

      if (!resolvedTherapist && !resolvedRoom) {
        setConflict("Please assign a therapist or room to book this appointment.");
        return;
      }

      try {
        const result = await checkAvail.mutateAsync({
          appointmentDate: dateObj,
          appointmentTime: time,
          durationMinutes: selectedService.duration_minutes,
          cleanupMinutes: selectedService.cleanup_minutes,
          staffId: resolvedTherapist || undefined,
          roomId: resolvedRoom || undefined,
        });
        if (!result.available) {
          const types = new Set(result.conflictingAppointments.map((c: any) => c._conflictType));
          if (types.has("staff") && types.has("room")) {
            setConflict("Both the therapist and treatment room are already booked at this time. Choose another time, therapist, or room.");
          } else if (types.has("room")) {
            setConflict("This treatment room is already booked at that time. Choose another time or room.");
          } else {
            setConflict("This therapist already has a booking at this time. Choose a different time or therapist.");
          }
        }
      } catch {
        // ignore — fail-soft, server will reject if needed
      }
    },
    [selectedService, dateObj, appointmentDate, availability, serviceId, therapistId, roomId, checkAvail, allowOutsideWindow]
  );

  // Re-run conflict check when therapist/room/date/override change after a time was set
  useEffect(() => {
    if (appointmentTime) void runConflictCheck(appointmentTime);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [therapistId, roomId, appointmentDate, allowOutsideWindow, serviceId, availability, selectedService]);

  const handleTimeInputBlur = () => {
    if (!timeInputDisplay.trim()) {
      setAppointmentTime("");
      setTimeError(null);
      return;
    }
    const parsed = parseTimeInput(timeInputDisplay);
    if (!parsed) {
      setTimeError("Invalid time. Try e.g. 10:00 AM or 2:30 PM");
      setAppointmentTime("");
      return;
    }
    setTimeError(null);
    setAppointmentTime(parsed);
    setTimeInputDisplay(formatTime12h(parsed));
    runConflictCheck(parsed);
  };

  const handleTimeKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      (e.target as HTMLInputElement).blur();
    }
  };

  const bookMutation = useMutation({
    mutationFn: async () => {
      if (!selectedService || !appointmentTime) throw new Error("Missing required fields");
      if (serviceZones.length > 0 && !zoneId) throw new Error("Choose a treatment area for this appointment.");
      if (conflict) throw new Error(conflict);

      // Auto-apply walk-in guest if the subform is open with a name typed but
      // the admin forgot to click "Use this guest".
      let effectiveCustomer = selectedCustomer;
      if (!effectiveCustomer && walkInOpen && walkInName.trim()) {
        effectiveCustomer = {
          type: "guest",
          memberId: null,
          userId: null,
          stripeCustomerId: null,
          name: walkInName.trim(),
          email: walkInEmail.trim() || null,
          phone: walkInPhone.trim() || null,
          waiverSigned: false,
          cardBrand: null,
          cardLast4: null,
        } as any;
        setSelectedCustomer(effectiveCustomer);
      }

      if (!effectiveCustomer) {
        throw new Error("Select a customer or add a walk-in guest before booking.");
      }


      const resolvedTherapist = therapistId !== "auto" ? therapistId : resolvedTherapistId || null;
      const resolvedRoom = roomId !== "auto" ? roomId : resolvedRoomId || null;

      if (!resolvedTherapist && !resolvedRoom) {
        throw new Error("Please assign a therapist or room before booking.");
      }

      const { data: finalChoices, error: choiceError } = await supabase.rpc("staff_spa_assignment_options", { p_service_id: serviceId, p_date: appointmentDate, p_time: appointmentTime });
      if (choiceError) throw choiceError;
      if (finalChoices?.some(c => c.approved) && !finalChoices.some(c => c.therapist_id === resolvedTherapist && c.approved)) throw new Error("Choose a therapist approved for this treatment.");
      // Final check via server RPC
      const result = await checkAvail.mutateAsync({
        appointmentDate: dateObj,
        appointmentTime,
        durationMinutes: selectedService.duration_minutes,
        cleanupMinutes: selectedService.cleanup_minutes,
        staffId: resolvedTherapist || undefined,
        roomId: resolvedRoom || undefined,
      });

      if (!result.available) {
        throw new Error("That therapist or room is already blocked for the full service plus cleanup time.");
      }

      // No waiver yet: booking is allowed, but we need a way to send them the sign-up/waiver link.
      const waiverPending = !!effectiveCustomer && !effectiveCustomer.waiverSigned;
      if (waiverPending && effectiveCustomer.type === "guest" && !effectiveCustomer.userId
          && !effectiveCustomer.email && !effectiveCustomer.phone) {
        throw new Error("Add an email or phone number so we can send them the waiver and intake link.");
      }

      const memberIdToInsert = effectiveCustomer?.type === "member" ? effectiveCustomer.memberId : null;
      const userIdToInsert = effectiveCustomer?.userId || null;

      // For walk-in guests with no user account, store name/email/phone in staff_notes header lines
      let finalNotes = staffNotes || "";
      if (effectiveCustomer && effectiveCustomer.type === "guest" && !effectiveCustomer.userId) {
        const lines: string[] = [];
        lines.push(`Guest: ${effectiveCustomer.name}${effectiveCustomer.email ? ` <${effectiveCustomer.email}>` : ""}`);
        if (effectiveCustomer.phone) lines.push(`Phone: ${effectiveCustomer.phone}`);
        const header = lines.join("\n");
        finalNotes = finalNotes ? `${header}\n${finalNotes}` : header;
      }


      // Resolve current admin's display name for booking attribution snapshot
      let adminDisplayName: string | null = null;
      if (adminUser?.id) {
        const { data: adminProfile } = await supabase
          .from("profiles")
          .select("first_name, last_name, email")
          .eq("user_id", adminUser.id)
          .maybeSingle();
        if (adminProfile) {
          const fn = (adminProfile as any).first_name || "";
          const ln = (adminProfile as any).last_name || "";
          const composed = `${fn} ${ln}`.trim();
          adminDisplayName = composed || (adminProfile as any).email || adminUser.email || null;
        } else {
          adminDisplayName = adminUser.email || null;
        }
      }

      const isWalkIn = !userIdToInsert;
      if (waiverPending) {
        const stamp = new Date().toLocaleString("en-US", { timeZone: "America/Detroit", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
        const line = verbalWaiver
          ? `Waiver pending — client verbally agreed to waiver terms (taken by ${adminDisplayName || "staff"}, ${stamp}). Signed waiver still required.`
          : "Waiver pending — sign-up/waiver link sent; have them sign on arrival if not done.";
        finalNotes = finalNotes ? `${line}\n${finalNotes}` : line;
      }
      const phoneForText = effectiveCustomer?.phone || null;
      if (textConsent && phoneForText) {
        try { await (supabase.rpc as any)("staff_record_spa_sms_consent", { _phone: phoneForText }); } catch (e) { console.warn("consent record failed", e); }
      }

      const usingVoucher = !!appliedVoucher;
      const seasonalNow = !usingVoucher && applySeasonal;
      const notesBase = seasonalNow
        ? `${finalNotes ? finalNotes + "\n" : ""}Seasonal Edit price: $${seasonalPrice!.toFixed(2)}${seasonalMemberType ? ` (${seasonalMemberType} tier discount)` : ""}`
        : finalNotes;
      const finalNotesWithVoucher = usingVoucher
        ? `${notesBase ? notesBase + "\n" : ""}Mother's Day Voucher: ${appliedVoucher!.code}`
        : notesBase;

      const { data: inserted, error } = await (supabase.from as any)("spa_appointments").insert({
        member_id: memberIdToInsert,
        user_id: userIdToInsert,
        service_id: selectedService.id,
        service_name: selectedService.name,
        service_category: selectedService.category,
        service_price: usingVoucher ? 0 : seasonalNow ? (seasonalMemberType ? seasonalOffer!.price_cents / 100 : seasonalPrice) : selectedService.price,
        member_price: usingVoucher ? 0 : seasonalNow ? seasonalPrice : selectedService.member_price,
        appointment_date: appointmentDate,
        appointment_time: appointmentTime + ":00",
        duration_minutes: selectedService.duration_minutes,
        cleanup_minutes: selectedService.cleanup_minutes,
        status: "confirmed",
        staff_id: resolvedTherapist,
        room_id: resolvedRoom,
        staff_notes: finalNotesWithVoucher || null,
        payment_method: usingVoucher ? "mothers_day_voucher" : (paymentMethod === "comp" ? "comp" : null),
        amount_paid: usingVoucher ? 0 : (paymentMethod === "comp" ? 0 : null),
        // Booking attribution: admin booked on behalf
        created_by_user_id: adminUser?.id || null,
        created_via: isWalkIn ? "walk_in_guest" : "admin_booking",
        created_by_admin_name: adminDisplayName,
        guest_name: isWalkIn ? effectiveCustomer?.name || null : null,
        guest_email: isWalkIn ? effectiveCustomer?.email?.toLowerCase().trim() || null : null,
        guest_phone: isWalkIn ? effectiveCustomer?.phone || null : null,
        ...(serviceZones.length > 0 ? { treatment_zone_id: zoneId, visit_type: visitType } : {}),
      }).select("id").single();
      if (error) throw error;

      // Confirmation email + SMS (best-effort). Clients without an account get the
      // "create account & sign waiver" version at the email/phone they gave.
      const guestContact = isWalkIn ? { email: effectiveCustomer?.email, phone: effectiveCustomer?.phone } : null;
      if (sendConfirmation && inserted?.id && (userIdToInsert || guestContact?.email || guestContact?.phone)) {
        try {
          await sendSpaNotifications({
            appointment: {
              id: inserted.id,
              user_id: userIdToInsert,
              service_name: [selectedService.name, serviceZones.find((z) => z.id === zoneId)?.name].filter(Boolean).join(" · "),
              service_category: selectedService.category,
              appointment_date: appointmentDate,
              appointment_time: appointmentTime + ":00",
              duration_minutes: selectedService.duration_minutes,
              staff_id: resolvedTherapist,
            } as any,
            kind: "confirmation",
            guest: guestContact,
            waiverPending,
            textConsent: textConsent && !!phoneForText,
          });
          (inserted as any).notified = true;
        } catch (e) {
          console.warn("admin spa confirmation notify failed (non-fatal):", e);
        }
      }

      if (usingVoucher) {
        try {
          await redeemMothersDayVoucher(appliedVoucher!.code, inserted?.id || null);
        } catch (e: any) {
          // If redemption fails, surface but don't roll back appointment — front desk will be told
          toast.error(`Voucher redeem failed: ${e.message}. Mark voucher manually.`);
        }
      }
      return { id: (inserted?.id as string | undefined) ?? null, notified: !!(inserted as any)?.notified };
    },
    onSuccess: (res) => {
      const apptId = res?.id;
      queryClient.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-appointments"] });
      toast.success("Appointment booked successfully");
      onBooked?.(apptId ?? null, res?.notified);
      onOpenChange(false);
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetForm = () => {
    setCustomerSearch("");
    setSelectedCustomer(null);
    setWalkInOpen(false);
    setWalkInName("");
    setWalkInEmail("");
    setWalkInPhone("");
    setServiceId("");
    setZoneId("");
    setAppointmentTime("");
    setTimeInputDisplay("");
    setTimeError(null);
    setTherapistId("auto");
    setRoomId("auto");
    setResolvedTherapistId(null);
    setResolvedRoomId(null);
    setStaffNotes("");
    setPaymentMethod("in_person");
    setConflict(null);
    setVoucherInput("");
    setSendConfirmation(true);
    setTextConsent(false);
    setVerbalWaiver(false);
    clearVoucher();
  };

  const activeServices = services?.filter((s) => s.is_active) || [];
  const activeTherapists = therapists?.filter((t) => t.is_active) || [];
  const isBodyWrap = selectedService?.category === "Body Wraps";
  const activeRooms = (rooms?.filter((r) => r.is_active) || []).filter(
    (r) => !isBodyWrap || BODY_WRAP_ROOMS.includes(r.name)
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Book Spa Appointment</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Customer Search */}
          <div>
            <Label>Customer</Label>
            {selectedCustomer ? (
              <div className="flex items-center justify-between p-2 border rounded-md bg-secondary/30">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="text-sm font-medium truncate">{selectedCustomer.name}</span>
                  <Badge variant="outline" className="text-xs shrink-0">
                    {selectedCustomer.type === "member"
                      ? "Member"
                      : selectedCustomer.type === "non_member"
                      ? "Non-Member"
                      : "Walk-in"}
                  </Badge>
                  {(selectedCustomer as any).phone && (
                    <span className="text-xs text-muted-foreground shrink-0">
                      📞 {(selectedCustomer as any).phone}
                    </span>
                  )}
                  {selectedCustomer.cardLast4 && (
                    <span className="text-xs text-muted-foreground flex items-center gap-1 shrink-0">
                      <CreditCard className="h-3 w-3" />
                      {selectedCustomer.cardBrand || "Card"} ••{selectedCustomer.cardLast4}
                    </span>
                  )}
                </div>
                <Button size="sm" variant="ghost" onClick={() => setSelectedCustomer(null)}>
                  Change
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Required — search for a member/non-member or add a walk-in guest below.
                </p>
                <div className="relative">

                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    placeholder="Search by name or email — members, non-members, and saved guests"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                  {customerResults && customerResults.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-popover border rounded-md shadow-md max-h-64 overflow-y-auto">
                      {customerResults.map((c) => (
                        <button
                          key={c.key}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center justify-between gap-2"
                          onClick={() => handleSelectCustomer(c)}
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate">{c.name}</div>
                            {c.email && (
                              <div className="text-xs text-muted-foreground truncate">{c.email}</div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {c.cardLast4 && (
                              <CreditCard className="h-3 w-3 text-muted-foreground" />
                            )}
                            <Badge variant="outline" className="text-xs">{c.badgeLabel}</Badge>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {!walkInOpen ? (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
                    onClick={() => setWalkInOpen(true)}
                  >
                    + Add walk-in guest (no account)
                  </button>
                ) : (
                  <div className="border rounded-md p-3 space-y-2 bg-muted/30">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium">New walk-in guest</span>
                      <button
                        type="button"
                        className="text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => { setWalkInOpen(false); setWalkInName(""); setWalkInEmail(""); setWalkInPhone(""); }}
                      >
                        Cancel
                      </button>
                    </div>
                    <Input
                      placeholder="Full name *"
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                    />
                    <Input
                      placeholder="Email (optional)"
                      type="email"
                      value={walkInEmail}
                      onChange={(e) => setWalkInEmail(e.target.value)}
                    />
                    <Input
                      placeholder="Phone (optional)"
                      value={walkInPhone}
                      onChange={(e) => setWalkInPhone(e.target.value)}
                    />
                    <Button
                      size="sm"
                      className="w-full"
                      disabled={!walkInName.trim()}
                      onClick={() => {
                        setSelectedCustomer({
                          type: "guest",
                          memberId: null,
                          userId: null,
                          stripeCustomerId: null,
                          name: walkInName.trim(),
                          email: walkInEmail.trim() || null,
                          phone: walkInPhone.trim() || null,
                          waiverSigned: false,
                          cardBrand: null,
                          cardLast4: null,
                        });
                        setWalkInOpen(false);
                        setCustomerSearch("");
                      }}
                    >
                      Use this guest
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>


          {selectedCustomer && !selectedCustomer.waiverSigned && (
            <Alert className="bg-amber-500/10 border-amber-500/30">
              <FileCheck className="h-4 w-4" />
              <AlertTitle>Waiver and intake not done yet</AlertTitle>
              <AlertDescription className="mt-1 space-y-2">
                <p>You can still book. We'll send them a link to {selectedCustomer.userId ? "" : "create their account, "}sign the waiver and fill out the intake.</p>
                {!selectedCustomer.userId && !selectedCustomer.email && !selectedCustomer.phone && (
                  <p className="font-medium">Add an email or phone number above so the link can reach them.</p>
                )}
                <label className="flex items-start gap-2 cursor-pointer">
                  <Checkbox checked={verbalWaiver} onCheckedChange={(v) => setVerbalWaiver(v === true)} />
                  <span className="text-xs">Client verbally agreed to the waiver terms (noted on the appointment; they still sign before their visit)</span>
                </label>
              </AlertDescription>
            </Alert>
          )}

          {selectedCustomer && !selectedCustomer.cardLast4 && (
            <Alert className="bg-destructive/10 border-destructive/30">
              <CreditCard className="h-4 w-4 text-destructive" />
              <AlertTitle className="text-destructive">No card on file</AlertTitle>
              <AlertDescription className="mt-1 space-y-2">
                <p>Ask the client for a card to hold this appointment. A card is needed to charge a no-call / no-show.</p>
                {selectedCustomer.type === "non_member" && selectedCustomer.userId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      const { data, error } = await supabase.functions.invoke("stripe-payment", {
                        body: { action: "admin_send_nonmember_card_setup_link", userId: selectedCustomer.userId, sendEmail: true },
                      });
                      if (error || data?.error) toast.error("Could not send card link");
                      else toast.success(data?.emailSent ? `Card link emailed to ${data.recipient}` : "Link created but email failed");
                      queryClient.invalidateQueries({ queryKey: cardLinkStatusKey(selectedCustomer.userId) });
                    }}
                  >
                    Email card link
                  </Button>
                )}
                {selectedCustomer.type === "non_member" && <CardLinkStatus userId={selectedCustomer.userId} />}
              </AlertDescription>
            </Alert>
          )}

          {/* Service */}
          <div>
            <Label>Service *</Label>
            <Select value={serviceId} onValueChange={(v) => { setServiceId(v); setAppointmentTime(""); setTimeInputDisplay(""); setTimeError(null); setConflict(null); }}>
              <SelectTrigger><SelectValue placeholder="Select service" /></SelectTrigger>
              <SelectContent>
                {activeServices.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} — {s.duration_minutes}min — ${s.price}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {seasonalOffer && seasonalPrice !== null && (
              <div className="mt-2 flex items-center justify-between gap-3 rounded-md border border-border p-3">
                <div className="text-sm">
                  <p className="font-medium">Use Seasonal Edit price</p>
                  <p className="text-muted-foreground">
                    Seasonal Edit · ${seasonalPrice.toFixed(2)} (was ${selectedService?.price})
                    {seasonalMemberType ? ` · includes ${seasonalMemberType} member discount` : ""}
                  </p>
                </div>
                <Switch checked={useSeasonalPrice} onCheckedChange={setUseSeasonalPrice} aria-label="Use Seasonal Edit price" />
              </div>
            )}
          </div>

          {serviceZones.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Treatment area *</Label>
                <Select value={zoneId} onValueChange={setZoneId}>
                  <SelectTrigger><SelectValue placeholder="Choose one area" /></SelectTrigger>
                  <SelectContent>
                    {serviceZones.map((z) => (
                      <SelectItem key={z.id} value={z.id}>{z.name}{zoneTakesRequests(z) ? " (request only online)" : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Visit</Label>
                <Select value={visitType} onValueChange={(v) => setVisitType(v as "first" | "returning")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="first">First treatment</SelectItem>
                    <SelectItem value="returning">Returning treatment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Date */}
          <div>
            <Label>Date *</Label>
            <Input
              type="date"
              value={appointmentDate}
              onChange={(e) => { setAppointmentDate(e.target.value); setAppointmentTime(""); setTimeInputDisplay(""); setTimeError(null); setConflict(null); }}
            />
            {serviceId && !coverageOnDate && (
              <div className="mt-2 rounded-md border bg-muted/30 p-3 space-y-2">
                <p className="text-sm flex items-center gap-2">
                  <Info className="h-4 w-4 text-muted-foreground" />
                  No appointments available on {format(dateObj, "EEEE, MMMM d")}.
                </p>
                {nextAvailable ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-between"
                    onClick={() => {
                      setAppointmentDate(format(nextAvailable.date, "yyyy-MM-dd"));
                      setAppointmentTime(nextAvailable.time);
                      setTimeInputDisplay(formatTime12h(nextAvailable.time));
                    }}
                  >
                    <span>
                      Next available: {format(nextAvailable.date, "EEE, MMM d")} at {formatTime12h(nextAvailable.time)}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No availability found in the next 60 days. Assign a therapist + room manually below to override.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Time */}
          <div>
            <Label>Time *</Label>
            {serviceId && appointmentDate ? (
              <div className="space-y-1.5">
                <Input
                  placeholder="e.g. 10:00 AM or 2:30 PM"
                  value={timeInputDisplay}
                  onChange={(e) => { setTimeInputDisplay(e.target.value); setTimeError(null); }}
                  onBlur={handleTimeInputBlur}
                  onKeyDown={handleTimeKeyDown}
                  error={!!timeError}
                />
                {timeError && (
                  <p className="text-xs text-destructive">{timeError}</p>
                )}
                {windowHint && (
                  <p className="text-xs text-muted-foreground">
                    Available: {formatTime12h(windowHint.start)} – {formatTime12h(windowHint.end)} (last start {formatTime12h(windowHint.latestStart)})
                  </p>
                )}
                {selectedService && (
                  <p className="text-xs text-muted-foreground">
                    Duration: {selectedService.duration_minutes}min + {selectedService.cleanup_minutes}min cleanup (cleanup may run past posted hours)
                  </p>
                )}
                {selectedService && totalPossibleStartTimes > 0 && availableStartTimes.length < totalPossibleStartTimes && (
                  <p className="text-xs text-destructive/80">
                    {totalPossibleStartTimes - availableStartTimes.length} slot
                    {totalPossibleStartTimes - availableStartTimes.length === 1 ? "" : "s"} already booked on this date
                    {therapistId !== "auto" || roomId !== "auto" ? " for this therapist/room" : ""}.
                  </p>
                )}
                <div className="flex items-center gap-2 pt-1">
                  <Switch
                    id="spa-allow-outside-window"
                    checked={allowOutsideWindow}
                    onCheckedChange={setAllowOutsideWindow}
                  />
                  <Label htmlFor="spa-allow-outside-window" className="cursor-pointer text-xs font-normal text-muted-foreground">
                    Allow time outside posted hours
                  </Label>
                </div>

              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Select a service and date first</p>
            )}
          </div>

          {conflict && (
            <div className="flex items-center gap-2 p-3 border border-destructive/30 bg-destructive/5 rounded-md">
              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
              <p className="text-sm text-destructive">{conflict}</p>
            </div>
          )}

          {/* Therapist */}
          <div>
            <Label>Therapist</Label>
            <Select value={therapistId} onValueChange={setTherapistId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto-assign</SelectItem>
                {[...activeTherapists].sort((a,b) => (assignmentOptions?.findIndex(t => t.therapist_id === a.id) ?? 0) - (assignmentOptions?.findIndex(t => t.therapist_id === b.id) ?? 0)).map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.full_name}{(() => { const option = assignmentOptions?.find(o => o.therapist_id === t.id); return !option ? "" : !option.approved ? " — Not approved for this treatment" : appointmentTime && !option.available ? " — Not available at this time" : appointmentTime ? " — Approved and available" : " — Approved"; })()}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {assignmentError && <p className="text-xs text-destructive">Could not check treatment approval and availability. {assignmentError.message}</p>}
            {therapistId === "auto" && resolvedTherapistId && (
              <p className="mt-1 text-xs text-muted-foreground">
                Auto-assigned therapist: {activeTherapists.find((t) => t.id === resolvedTherapistId)?.full_name || "Assigned"}
              </p>
            )}
          </div>

          {/* Room */}
          <div>
            <Label>Room</Label>
            <Select value={roomId} onValueChange={setRoomId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">Auto-assign</SelectItem>
                {activeRooms.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {roomId === "auto" && resolvedRoomId && (
              <p className="mt-1 text-xs text-muted-foreground">
                Auto-assigned room: {activeRooms.find((r) => r.id === resolvedRoomId)?.name || "Assigned"}
              </p>
            )}
          </div>

          {/* Mother's Day Voucher */}
          <div className="rounded-md border p-3 space-y-2" style={{ borderColor: "#c9a86a", background: "#fdfaf3" }}>
            <Label className="flex items-center gap-2 text-sm" style={{ color: "#a17e3a" }}>
              <Heart className="h-4 w-4" /> Mother's Day Voucher
            </Label>
            {appliedVoucher ? (
              <div className="flex items-center justify-between gap-2 p-2 rounded bg-emerald-50 border border-emerald-200">
                <div className="text-sm">
                  <div className="font-medium text-emerald-900">{appliedVoucher.code} applied · $0 due</div>
                  <div className="text-xs text-emerald-700">
                    {appliedVoucher.massage_choice} · {appliedVoucher.massage_duration} min · prepaid
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => { clearVoucher(); setVoucherInput(""); setPaymentMethod("in_person"); }}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <Input
                    placeholder="MOM-XXXXXX"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    className="font-mono tracking-wider"
                  />
                  <Button size="sm" onClick={handleApplyVoucher} disabled={applyingVoucher || !voucherInput.trim()}>
                    {applyingVoucher ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
                  </Button>
                </div>
                {voucherError && (
                  <div className="text-xs text-destructive flex items-center justify-between gap-2">
                    <span>{voucherError}</span>
                    {voucherError.includes("hasn't been paid") && (
                      <Button size="sm" variant="outline" onClick={handleSendReminder} disabled={reminderSending}>
                        {reminderSending ? "Sending..." : "Send reminder"}
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Payment */}
          {!appliedVoucher && (
          <div>
            <Label>Payment Method</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="in_person">In Person</SelectItem>
                <SelectItem value="member_account">Member Account</SelectItem>
                <SelectItem value="card">Card on File</SelectItem>
                <SelectItem value="comp">Complimentary</SelectItem>
              </SelectContent>
            </Select>
          </div>
          )}

          {/* Confirmation email */}
          <div className="flex items-start gap-2 rounded-md border p-3">
            <Checkbox
              id="spa-send-confirmation"
              checked={sendConfirmation}
              onCheckedChange={(v) => setSendConfirmation(v === true)}
            />
            <div className="space-y-1">
              <Label htmlFor="spa-send-confirmation" className="cursor-pointer">
                Send confirmation email / text
              </Label>
              <p className="text-xs text-muted-foreground">
                {selectedCustomer?.userId
                  ? "Includes the intake form link for massage & body services."
                  : "Emails go to their email; if you only have a phone, we text the link."}
              </p>
              {selectedCustomer?.phone && sendConfirmation && (
                <label className="flex items-start gap-2 cursor-pointer pt-1">
                  <Checkbox checked={textConsent} onCheckedChange={(v) => setTextConsent(v === true)} />
                  <span className="text-xs">Client agreed to receive a text at {selectedCustomer.phone}</span>
                </label>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <Label>Staff Notes</Label>
            <Textarea
              value={staffNotes}
              onChange={(e) => setStaffNotes(e.target.value)}
              placeholder="Internal notes..."
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={() => bookMutation.mutate()}
            disabled={!serviceId || !appointmentTime || !appointmentDate || bookMutation.isPending || !!conflict || !!timeError || (!selectedCustomer && !(walkInOpen && walkInName.trim()))}
          >
            {bookMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Book Appointment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
