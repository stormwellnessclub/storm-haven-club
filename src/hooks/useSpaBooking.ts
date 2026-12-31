import { SPA_CANCELLATION_SMS, spaCancellationExempt } from '../../supabase/functions/_shared/spaCancellationPolicy';
import { fromZonedTime } from "date-fns-tz";
import { bookingSourceCaptureId } from "@/lib/spaBookingSourceCapture";
import { trackSpaBooked } from "@/lib/classAdEvents";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SPA_PATHS } from "@/lib/spaRoutes";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { format, addMinutes, parse } from "date-fns";
import type { BookedSlot } from "@/lib/spaAvailability";
import { spaBookingAmountPaid } from "@/lib/spaPaymentState";

export interface SpaAppointment {
  treatment_zone_id?: string | null;
  treatment_zone_name?: string | null;
  visit_type?: string | null;
  client_package_id?: string | null;
  id: string;
  member_id: string | null;
  user_id: string | null;
  service_id: string;
  service_name: string;
  service_category: string;
  service_price: number;
  member_price: number | null;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  cleanup_minutes: number;
  status: "confirmed" | "completed" | "cancelled" | "no_show";
  staff_id: string | null;
  room_id?: string | null;
  staff_notes: string | null;
  member_notes: string | null;
  payment_method: string | null;
  payment_intent_id: string | null;
  amount_paid: number | null;
  created_at: string;
  updated_at: string;
  cancelled_at: string | null;
  checked_in_at: string | null;
  completed_at: string | null;
}

interface BookSpaAppointmentParams {
  serviceId: string;
  serviceName: string;
  serviceCategory: string;
  servicePrice: number;
  appointmentDate: Date;
  appointmentTime: string; // "HH:mm" format
  durationMinutes: number;
  cleanupMinutes?: number;
  memberNotes?: string;
  paymentMethod: "card" | "member_account" | "credit" | "mothers_day_voucher";
  paymentIntentId?: string;
  staffId?: string;
  roomId?: string;
  creditType?: "red_light" | "dry_cryo";
  creditId?: string;
  voucherCode?: string;
}

interface CheckAvailabilityParams {
  appointmentDate: Date;
  appointmentTime: string;
  durationMinutes: number;
  cleanupMinutes?: number;
  staffId?: string;
  roomId?: string;
  excludeAppointmentId?: string;
}

/** Services that require a spa intake form before the session. */
export function spaServiceNeedsIntake(category?: string | null, name?: string | null): boolean {
  const cat = (category || "").toLowerCase();
  const n = (name || "").toLowerCase();
  // Aella Body Lab has its own intake and consent (not built yet), never the massage form.
  if (cat === "aella body lab") return false;
  return cat.includes("facial") || cat.includes("massage") || cat.includes("body") || cat.includes("wrap") || n.includes("massage") || n.includes("wrap");
}

/**
 * Best-effort spa email + SMS notify. Looks up contact info for the appointment's
 * user (members table → profiles → non_member_profiles) and fires send-email +
 * send-sms in parallel. Never throws — failures are logged only.
 */
/** Wording for the "before your visit" text; mentions only the steps this client still needs. */
export function spaSetupText(o: {
  service: string; date: string; isGuest: boolean; waiver: boolean; intake: boolean; card: boolean;
  link: string; cardLink?: string | null;
}): string | null {
  const steps: string[] = [];
  if (o.isGuest) steps.push("set up your account");
  if (o.waiver) steps.push("sign the waiver");
  if (o.intake) steps.push("complete your intake");
  if (o.card && !o.cardLink) steps.push("add a card on file to hold your appointment");
  if (!steps.length && !o.cardLink) return null;
  const list = steps.length > 1 ? `${steps.slice(0, -1).join(", ")} and ${steps[steps.length - 1]}` : steps[0];
  const main = steps.length ? `please ${list} here: ${o.link}` : "";
  const card = o.cardLink ? `${main ? " Then add" : "please add"} a card on file to hold your appointment: ${o.cardLink}` : "";
  return `Storm Wellness Club: Before your ${o.service} on ${o.date}, ${main}${card} Reply STOP to opt out.`;
}

/**
 * Which links the "before your visit" text carries. The main link (account set-up or the booking's
 * forms) goes out whenever an account, waiver or intake is still open; the card link whenever an
 * existing account has no saved card.
 */
export function spaSetupLinks(o: {
  confirm: boolean; isGuest: boolean; waiverPending: boolean; needsIntake: boolean; needsCard: boolean;
  setupUrlPath: string | null; bookingsPath: string; cardUrlPath: string; appointmentId: string;
}): { main: string | null; card: string | null } {
  if (!o.confirm) return { main: null, card: null };
  const forms = `${o.bookingsPath}?intake=${o.appointmentId}`;
  const main = o.isGuest ? o.setupUrlPath || forms : o.waiverPending || o.needsIntake ? forms : null;
  const card = o.needsCard && !o.isGuest ? o.cardUrlPath : null;
  return { main, card };
}

/** True when this appointment already has its signed intake; lookup problems count as "not done". */
async function spaIntakeAlreadyDone(appointmentId: string, category?: string | null, name?: string | null): Promise<boolean> {
  const cat = (category || "").toLowerCase();
  const wrap = /wrap/.test(`${cat} ${(name || "").toLowerCase()}`);
  const table = wrap ? "spa_body_wrap_intakes" : cat.includes("facial") ? "spa_facial_intakes" : "spa_intake_forms";
  try {
    let q = (supabase.from as any)(table).select("id").eq("appointment_id", appointmentId).limit(1);
    q = table === "spa_intake_forms" ? q.eq("consent_signed", true) : q.not("signed_at", "is", null);
    const { data, error } = await q;
    return !error && (data?.length ?? 0) > 0;
  } catch { return false; }
}

export async function sendSpaNotifications(args: {
  appointment: SpaAppointment;
  kind: "confirmation" | "cancellation";
  /** Contact for a client without an account (e.g. a booked public request). */
  guest?: { email?: string | null; phone?: string | null } | null;
  /** Staff booking for a client who hasn't signed the waiver yet — text them the link too. */
  waiverPending?: boolean;
  /** Staff recorded the client's agreement to receive texts (send-sms still enforces consent). */
  textConsent?: boolean;
  /** Set when staff tap "Resend link" so the text isn't deduplicated. */
  resendKey?: string;
}) {
  const a = args.appointment;
  const isGuest = !a?.user_id;
  if (isGuest && !args.guest?.email && !args.guest?.phone) return;

  // Pull contact + sms_opt_in from profiles first, fall back to non_member_profiles.
  let email: string | null = null;
  let phone: string | null = null;
  let smsOptIn = false;

  if (isGuest) {
    email = args.guest?.email?.trim() || null;
    phone = args.guest?.phone?.trim() || null;
    // send-sms checks phone consent itself; it skips numbers that haven't agreed.
    smsOptIn = !!phone;
  } else {
  const { data: p } = await supabase
    .from("profiles")
    .select("email, phone, sms_opt_in")
    .eq("user_id", a.user_id)
    .maybeSingle();
  if (p) {
    email = (p as any).email ?? null;
    phone = (p as any).phone ?? null;
    smsOptIn = (p as any).sms_opt_in === true;
  }
  if (!email || !phone) {
    const { data: nm } = await supabase
      .from("non_member_profiles")
      .select("email, phone, sms_opt_in")
      .eq("user_id", a.user_id)
      .maybeSingle();
    if (nm) {
      email = email ?? (nm as any).email ?? null;
      phone = phone ?? (nm as any).phone ?? null;
      smsOptIn = smsOptIn || (nm as any).sms_opt_in === true;
    }
  }
  }
  if (args.textConsent && phone) smsOptIn = true;

  const provider = "Storm Wellness";

  const dateStr = format(parse(a.appointment_date, "yyyy-MM-dd", new Date()), "EEE MMM d");
  const timeStr = format(
    parse(a.appointment_time.slice(0, 5), "HH:mm", new Date()),
    "h:mm a",
  );

  // Audience-aware bookings link: members → /member/bookings, everyone else → /portal/bookings.
  let isMember = false;
  // Card on file is required to reserve: guests always need one; accounts only if none saved.
  let needsCard = isGuest;
  if (!isGuest) {
    const { data: m } = await supabase
      .from("members")
      .select("id, card_last4")
      .eq("user_id", a.user_id)
      .maybeSingle();
    isMember = !!m;
    let hasCard = !!(m as any)?.card_last4;
    if (!hasCard) {
      const { data: nmc } = await supabase
        .from("non_member_profiles")
        .select("card_last4")
        .eq("user_id", a.user_id)
        .maybeSingle();
      hasCard = !!(nmc as any)?.card_last4;
    }
    needsCard = !hasCard;
  }
  const cardUrlPath = isMember ? "/member/payment-methods" : "/portal/payment-methods";
  const bookingsPath = isMember ? "/member/bookings" : "/portal/bookings";
  // Services with their own forms/preparation (e.g. Aella Sculpt) read them from the service record.
  const { data: svcInfo } = await (supabase.from as any)("spa_services").select("service_key, preparation").eq("id", a.service_id).maybeSingle();
  const isSculpt = svcInfo?.service_key === "aella-sculpt";
  let needsIntake =
    args.kind === "confirmation" &&
    spaServiceNeedsIntake(a.service_category, a.service_name);
  if (isSculpt && args.kind === "confirmation" && a.user_id) {
    const { data: st } = await (supabase.rpc as any)("spa_sculpt_form_status", { p_appointment_ids: [a.id] });
    const row = (st ?? [])[0];
    needsIntake = !(row?.intake_done && row?.consent_done);
  }
  const prep = svcInfo?.preparation as { full_title?: string; full?: { heading: string; body: string }[]; link_label?: string } | null | undefined;
  const preparation = args.kind === "confirmation" && prep?.full?.length
    ? { title: prep.full_title ?? "Before your appointment", items: prep.full, linkLabel: prep.link_label ?? null }
    : null;
  // No account yet: one button → create account (email prefilled) → portal (waiver, then intake).
  const setupUrlPath =
    isGuest && args.kind === "confirmation"
      ? `/auth?mode=signup${email ? `&email=${encodeURIComponent(email)}` : ""}&redirect=${encodeURIComponent(`/portal/bookings?intake=${a.id}`)}`
      : null;
  const confirm = args.kind === "confirmation";
  // Per-appointment forms: don't ask again when this appointment's intake is already signed.
  if (confirm && needsIntake && !isSculpt) needsIntake = !(await spaIntakeAlreadyDone(a.id, a.service_category, a.service_name));
  const { main: mainTextPath, card: cardTextPath } = spaSetupLinks({
    confirm, isGuest, waiverPending: !!args.waiverPending, needsIntake, needsCard,
    setupUrlPath, bookingsPath, cardUrlPath, appointmentId: a.id,
  });
  const setupText = mainTextPath || cardTextPath
    ? spaSetupText({
        service: a.service_name,
        date: dateStr,
        isGuest,
        waiver: isGuest || !!args.waiverPending,
        intake: needsIntake,
        card: confirm && needsCard,
        link: `https://stormwellnessclub.com${mainTextPath || cardTextPath}`,
        cardLink: mainTextPath && cardTextPath && !isGuest ? `https://stormwellnessclub.com${cardTextPath}` : null,
      })
    : null;

  const emailType =
    args.kind === "confirmation"
      ? "spa_appointment_confirmation"
      : "spa_appointment_cancellation";
  const smsKey =
    args.kind === "confirmation"
      ? "appointment-confirmation"
      : "spa-appointment-cancellation";
  const smsVars: Record<string, string> =
    args.kind === "confirmation"
      ? { service: a.service_name, date: dateStr, time: timeStr, provider }
      : { service: a.service_name, date: dateStr, time: timeStr };

  await Promise.allSettled([
    email
      ? supabase.functions.invoke("send-email", {
          body: {
            type: emailType,
            to: email,
            data: {
              service: a.service_name,
              date: dateStr,
              time: timeStr,
              provider,
              duration: a.duration_minutes,
              depositCents: (a as any).deposit_cents,
              bookingsPath,
              needsIntake,
              intakeKind: isSculpt ? "sculpt" : /facial/i.test(a.service_category || "") ? "facial" : /wrap/i.test(`${a.service_category || ""} ${a.service_name || ""}`) ? "body_wrap" : "massage",
              preparation,
              preparationUrlPath: preparation && isSculpt ? SPA_PATHS.sculptPreparation : null,
              intakeUrlPath: `${bookingsPath}?intake=${a.id}`,
              setupUrlPath,
              needsCard: args.kind === "confirmation" && needsCard,
              cardUrlPath,
            },
          },
        })

      : Promise.resolve(),
    phone && smsOptIn
      ? supabase.functions.invoke("send-sms", {
          body: {
            to: { phone, userId: a.user_id || undefined },
            templateKey: smsKey,
            variables: smsVars,
            idempotencyKey: `spa-${args.kind}-${a.id}`,
            metadata: { source: "spa_booking", appointmentId: a.id },
          },
        })
      : Promise.resolve(),
    phone && smsOptIn && args.kind==='confirmation' && !spaCancellationExempt(a.service_name)
      ? supabase.functions.invoke('send-sms',{body:{to:{phone,userId:a.user_id || undefined},templateKey:'admin-custom',variables:{customBody:`Storm Wellness Club: ${SPA_CANCELLATION_SMS} Reply STOP to opt out.`},idempotencyKey:`spa-policy-note-${a.id}`,metadata:{source:'spa_booking',appointmentId:a.id}}})
      : Promise.resolve(),
    phone && smsOptIn && setupText
      ? supabase.functions.invoke("send-sms", {
          body: {
            to: { phone, userId: a.user_id || undefined },
            templateKey: "admin-custom",
            variables: {
              customBody: setupText,
            },
            idempotencyKey: `spa-setup-link-${a.id}${args.resendKey ? `-${args.resendKey}` : ""}`,
            metadata: { source: "spa_booking_setup_link", appointmentId: a.id },
          },
        })
      : Promise.resolve(),
  ]);
}

export function useSpaBookAppointment() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: BookSpaAppointmentParams) => {
      if (!user) {
        throw new Error("You must be signed in to book an appointment");
      }

      const cleanup = params.cleanupMinutes ?? 15;
      const appointmentTimeStr = format(
        parse(params.appointmentTime, "HH:mm", new Date()),
        "HH:mm:ss"
      );

      // Server-side conflict check (therapist + room aware)
      {
        const { data: conflictCheck, error: conflictError } = await (supabase.rpc as any)(
          "check_spa_appointment_conflict",
          {
            p_appointment_date: format(params.appointmentDate, "yyyy-MM-dd"),
            p_appointment_time: appointmentTimeStr,
            p_duration_minutes: params.durationMinutes,
            p_cleanup_minutes: cleanup,
            p_staff_id: params.staffId || null,
            p_room_id: params.roomId || null,
            p_exclude_appointment_id: null,
          }
        );

        if (conflictError) {
          if (
            !(
              conflictError.code === "42883" ||
              conflictError.message?.includes("does not exist")
            )
          ) {
            throw conflictError;
          }
        } else if (conflictCheck && conflictCheck.length > 0 && conflictCheck[0].has_conflict) {
          const kind = conflictCheck[0].conflict_type;
          if (kind === "schedule_closed") {
            throw new Error("The spa schedule is closed during the selected time.");
          }
          if (kind === "room") {
            throw new Error("This treatment room is already booked at that time. Please choose a different time.");
          }
          throw new Error("This time slot is already booked. Please select a different time.");
        }
      }

      // Get member_id if user is a member
      const { data: memberData } = await supabase
        .from("members")
        .select("id, membership_type")
        .eq("user_id", user.id)
        .maybeSingle();

      // Calculate price (apply member discount if applicable)
      let finalPrice = params.servicePrice;
      let memberPrice = null;

      if (memberData) {
        const tier = memberData.membership_type?.toLowerCase() || "";
        let discount = 0;
        if (tier.includes("diamond")) discount = 0.12;
        else if (tier.includes("platinum")) discount = 0.10;
        else if (tier.includes("gold")) discount = 0.08;
        else if (tier.includes("silver")) discount = 0.05;

        if (discount > 0) {
          memberPrice = Math.round(params.servicePrice * (1 - discount) * 100) / 100;
          finalPrice = memberPrice;
        }
      }

      const usingVoucher = params.paymentMethod === "mothers_day_voucher";
      const voucherNote = usingVoucher && params.voucherCode
        ? `Mother's Day Voucher: ${params.voucherCode}`
        : null;
      const memberNotesFinal = [params.memberNotes, voucherNote].filter(Boolean).join("\n") || null;

      try {
        const { data, error } = await (supabase.from as any)("spa_appointments")
          .insert({
            booking_source_capture_id: await bookingSourceCaptureId(),
            user_id: user.id,
            member_id: memberData?.id || null,
            service_id: params.serviceId,
            service_name: params.serviceName,
            service_category: params.serviceCategory,
            service_price: usingVoucher ? 0 : params.servicePrice,
            member_price: usingVoucher ? 0 : memberPrice,
            appointment_date: format(params.appointmentDate, "yyyy-MM-dd"),
            appointment_time: appointmentTimeStr,
            duration_minutes: params.durationMinutes,
            cleanup_minutes: cleanup,
            status: "confirmed",
            member_notes: memberNotesFinal,
            payment_method: params.paymentMethod,
            payment_intent_id: params.paymentIntentId || null,
            amount_paid: spaBookingAmountPaid(finalPrice, params.paymentMethod, params.paymentIntentId),
            staff_id: params.staffId || null,
            room_id: params.roomId || null,
            // Booking attribution: customer self-booked via portal
            created_by_user_id: user.id,
            created_via: memberData ? "member_portal" : "non_member_portal",
          })
          .select()
          .single();

        if (error) {
          if (error.code === "42P01" || error.message?.includes("does not exist")) {
            throw new Error("Spa appointments are not yet available. Please check back later.");
          }
          throw error;
        }

        return data as SpaAppointment;
      } catch (error: any) {
        if (error?.code === "42P01" || error?.message?.includes("does not exist")) {
          throw new Error("Spa appointments are not yet available. Please check back later.");
        }
        throw error;
      }
    },
    onSuccess: async (appt) => {
      queryClient.invalidateQueries({ queryKey: ["spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-booked-slots"] });
      toast.success("Spa appointment booked successfully!");
      if (appt?.id) {
        trackSpaBooked({ id: appt.id, serviceName: appt.service_name, category: appt.service_category, value: appt.service_price });
      }

      // Fire confirmation email + SMS (best-effort, never block the success path).
      try {
        await sendSpaNotifications({
          appointment: appt,
          kind: "confirmation",
        });
      } catch (e) {
        console.warn("spa confirmation notify failed (non-fatal):", e);
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to book appointment");
    },
  });
}

export function useCheckSpaAvailability() {
  return useMutation({
    mutationFn: async ({
      appointmentDate,
      appointmentTime,
      durationMinutes,
      cleanupMinutes,
      staffId,
      roomId,
      excludeAppointmentId,
    }: CheckAvailabilityParams) => {
      const cleanup = cleanupMinutes ?? 15;
      const appointmentTimeStr = format(parse(appointmentTime, "HH:mm", new Date()), "HH:mm:ss");

      // Try the server RPC first (authoritative).
      try {
        const { data, error } = await (supabase.rpc as any)("check_spa_appointment_conflict", {
          p_appointment_date: format(appointmentDate, "yyyy-MM-dd"),
          p_appointment_time: appointmentTimeStr,
          p_duration_minutes: durationMinutes,
          p_cleanup_minutes: cleanup,
          p_staff_id: staffId || null,
          p_room_id: roomId || null,
          p_exclude_appointment_id: excludeAppointmentId || null,
        });
        if (error) throw error;
        if (data && data.length > 0) {
          if (data[0].has_conflict) {
            return {
              available: false,
              conflictingAppointments: [
                {
                  id: data[0].conflicting_appointment_id,
                  _conflictType: data[0].conflict_type,
                },
              ],
            };
          }
          return { available: true, conflictingAppointments: [] };
        }
      } catch {
        // Never bypass whole-spa closures through the legacy resource-only fallback.
        throw new Error("Spa availability could not be verified. Please try again.");
      }

      // Client-side fallback (legacy path)
      const timeObj = parse(appointmentTime, "HH:mm", new Date());
      const appointmentDateTime = new Date(appointmentDate);
      appointmentDateTime.setHours(timeObj.getHours(), timeObj.getMinutes(), 0, 0);
      const endDateTime = addMinutes(appointmentDateTime, durationMinutes + cleanup);

      const checkOverlap = (rows: any[]) =>
        (rows || []).filter((apt: any) => {
          const aptStart = parse(apt.appointment_time, "HH:mm:ss", new Date());
          const aptStartFull = new Date(appointmentDate);
          aptStartFull.setHours(aptStart.getHours(), aptStart.getMinutes(), 0, 0);
          const aptEnd = addMinutes(
            aptStartFull,
            (apt.duration_minutes || 60) + (apt.cleanup_minutes || 15)
          );
          return (
            (appointmentDateTime >= aptStartFull && appointmentDateTime < aptEnd) ||
            (endDateTime > aptStartFull && endDateTime <= aptEnd) ||
            (appointmentDateTime <= aptStartFull && endDateTime >= aptEnd)
          );
        });

      const allConflicting: any[] = [];
      try {
        if (staffId) {
          let q = (supabase.from as any)("spa_appointments")
            .select("id, appointment_time, duration_minutes, cleanup_minutes, service_name, staff_id, room_id")
            .eq("appointment_date", format(appointmentDate, "yyyy-MM-dd"))
            .in("status", ["confirmed", "pending", "checked_in", "in_progress"])
            .eq("staff_id", staffId);
          if (excludeAppointmentId) q = q.neq("id", excludeAppointmentId);
          const { data } = await q;
          for (const apt of checkOverlap(data || [])) {
            allConflicting.push({ ...apt, _conflictType: "staff" });
          }
        }
        if (roomId) {
          let q = (supabase.from as any)("spa_appointments")
            .select("id, appointment_time, duration_minutes, cleanup_minutes, service_name, staff_id, room_id")
            .eq("appointment_date", format(appointmentDate, "yyyy-MM-dd"))
            .in("status", ["confirmed", "pending", "checked_in", "in_progress"])
            .eq("room_id", roomId);
          if (excludeAppointmentId) q = q.neq("id", excludeAppointmentId);
          const { data } = await q;
          const seen = new Set(allConflicting.map((c: any) => c.id));
          for (const apt of checkOverlap(data || [])) {
            if (!seen.has(apt.id)) allConflicting.push({ ...apt, _conflictType: "room" });
          }
        }
      } catch (error: any) {
        if (error?.code === "42P01" || error?.message?.includes("does not exist")) {
          return { available: true, conflictingAppointments: [] };
        }
        throw error;
      }

      return {
        available: allConflicting.length === 0,
        conflictingAppointments: allConflicting,
      };
    },
  });
}

export function useMySpaAppointments() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["spa-appointments", user?.id],
    queryFn: async (): Promise<SpaAppointment[]> => {
      if (!user) return [];

      try {
        // Pick up appointments staff booked under this person's confirmed email before listing them.
        try { await (supabase.rpc as any)("claim_my_spa_guest_appointments"); } catch { /* listing still works */ }
        const { data: memberData } = await supabase
          .from("members")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

        let query = (supabase.from as any)("spa_appointments")
          .select("*")
          .order("appointment_date", { ascending: true })
          .order("appointment_time", { ascending: true });

        if (memberData?.id) {
          query = query.or(`user_id.eq.${user.id},member_id.eq.${memberData.id}`);
        } else {
          query = query.eq("user_id", user.id);
        }

        const { data, error } = await query;

        if (error) {
          if (error.code === "42P01" || error.message?.includes("does not exist")) {
            console.warn("spa_appointments table not found, returning empty array");
            return [];
          }
          throw error;
        }

        return (data || []) as SpaAppointment[];
      } catch (error: any) {
        if (error?.code === "42P01" || error?.message?.includes("does not exist")) {
          console.warn("spa_appointments table not found, returning empty array");
          return [];
        }
        throw error;
      }
    },
    enabled: !!user,
  });
}

export function useCancelSpaAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ appointmentId, reason }: { appointmentId: string; reason?: string }) => {
      try {
        const { data, error } = await (supabase.from as any)("spa_appointments")
          .update({
            status: "cancelled",
            cancelled_at: new Date().toISOString(),
            cancellation_reason: reason || "Cancelled by member",
            updated_at: new Date().toISOString(),
          })
          .eq("id", appointmentId)
          .select()
          .single();

        if (error) {
          if (error.code === "42P01" || error.message?.includes("does not exist")) {
            throw new Error("Spa appointments are not yet available. Please check back later.");
          }
          throw error;
        }

        return data as SpaAppointment;
      } catch (error: any) {
        if (error?.code === "42P01" || error?.message?.includes("does not exist")) {
          throw new Error("Spa appointments are not yet available. Please check back later.");
        }
        throw error;
      }
    },
    onSuccess: async (appt) => {
      queryClient.invalidateQueries({ queryKey: ["spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      queryClient.invalidateQueries({ queryKey: ["spa-booked-slots"] });
      toast.success("Appointment cancelled successfully");
      // Late cancellations on services with their own policy (e.g. Aella Sculpt) are recorded by the
      // database; charge that fee to the saved card now. Nothing is charged when nothing is owed.
      try {
        const startsIn = fromZonedTime(`${appt.appointment_date}T${appt.appointment_time}`, "America/Detroit").getTime() - Date.now();
        if (startsIn < 24 * 3600 * 1000) {
          const { data: fee } = await supabase.functions.invoke("spa-policy-charge", {
            body: { appointmentId: appt.id, idempotencyKey: crypto.randomUUID() },
          });
          if (fee?.charged) {
            toast.message(`Late cancellation charge of $${(fee.amountCents / 100).toFixed(2)} charged to ${fee.brand}${fee.last4 ? ` •••• ${fee.last4}` : ""}.`);
          } else if (fee && fee.success === false) {
            toast.message("We couldn't charge the late cancellation fee to your card. The club will contact you.");
          }
          queryClient.invalidateQueries({ queryKey: ["spa-policy-charges"] });
        }
      } catch (e) {
        console.warn("spa late-cancel charge failed (non-fatal):", e);
      }
      try {
        await sendSpaNotifications({ appointment: appt, kind: "cancellation" });
      } catch (e) {
        console.warn("spa cancellation notify failed (non-fatal):", e);
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to cancel appointment");
    },
  });
}

/**
 * Fetch existing spa appointments for a given date that could conflict with a new
 * booking. Used by the booking modals to hide already-booked time slots from the grid.
 */
export function useSpaBookedSlots(date: Date | undefined | null) {
  return useQuery({
    queryKey: ["spa-booked-slots", date ? format(date, "yyyy-MM-dd") : null],
    queryFn: async (): Promise<BookedSlot[]> => {
      if (!date) return [];
      const day = format(date, "yyyy-MM-dd");
      // The legacy busy RPC has no source tag: a null-resource booking and a
      // whole-spa closure look identical. Read the dedicated closure calendar too,
      // retaining its closure_date so all consumers can distinguish them safely.
      const [busy, closures] = await Promise.all([
        (supabase as any).rpc("get_spa_busy_slots", { p_date: day }),
        supabase.rpc("get_spa_closure_slots", { p_from: day, p_to: day }),
      ]);
      if (closures.error) throw closures.error;
      if (busy.error && !(busy.error.code === "42883" || busy.error.code === "42P01" || busy.error.message?.includes("does not exist"))) {
        throw busy.error;
      }
      return [
        ...(busy.data || []).map((d: any) => ({
          appointment_time: d.appointment_time,
          duration_minutes: d.duration_minutes ?? 60,
          cleanup_minutes: d.cleanup_minutes ?? 15,
          staff_id: d.staff_id,
          room_id: d.room_id,
        })),
        ...(closures.data || []),
      ];
    },
    enabled: !!date,
    staleTime: 0,
  });
}

/** Public date/time-only closure data; never exposes notes or existing-booking exceptions. */
export function useSpaClosureSlots() {
  const from = format(new Date(), "yyyy-MM-dd");
  return useQuery({
    queryKey: ["spa-closure-slots", from],
    queryFn: async () => {
      const to = format(addMinutes(new Date(), 120 * 24 * 60), "yyyy-MM-dd");
      const { data, error } = await supabase.rpc("get_spa_closure_slots", { p_from: from, p_to: to });
      if (error) throw error;
      return data || [];
    },
    staleTime: 0,
  });
}


/** Services with their own late-cancellation fee (cents), keyed by service id. */
export function useSpaLateCancelFees() {
  return useQuery({
    queryKey: ["spa-late-cancel-fees"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data } = await (supabase.from as any)("spa_services").select("id, late_cancel_fee_cents").not("late_cancel_fee_cents", "is", null);
      return new Map<string, number>((data ?? []).map((r: { id: string; late_cancel_fee_cents: number }) => [String(r.id), r.late_cancel_fee_cents]));
    },
  });
}
