// Spa appointment reminders — sends 24-hour and 2-hour reminders (email + SMS).
// Idempotent via reminder_24h_sent_at / reminder_2h_sent_at columns.
//
// Triggered by pg_cron (every 5–15 min). Operates in America/Detroit timezone.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { requireTrustedCaller } from "../_shared/requireTrustedCaller.ts";
import { appointmentLabels, isReminderDue, reminderBounds, type ReminderWindow } from "./timing.ts";
import { callFunction, holdFollowUp, loadSetupSettings, loadSetupStatus, type SetupSettings } from "../_shared/spaSetup.ts";
import { hasMissing } from "../_shared/spaSetupCopy.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

type Window = Exclude<ReminderWindow, "48h">;

async function processWindow(admin: any, window: Window, settings: SetupSettings) {
  const bounds = reminderBounds(new Date(), window);

  const sentCol = window === "24h" ? "reminder_24h_sent_at" : "reminder_2h_sent_at";

  // Pull candidate appointments (broader date range; we filter exact time in code).
  const { data: appts, error } = await admin
    .from("spa_appointments")
    .select(
      "id, user_id, service_id, service_name, service_category, appointment_date, appointment_time, duration_minutes, staff_id, status, " +
        sentCol,
    )

    .in("appointment_date", bounds.dates)
    .eq("status", "confirmed")
    .is(sentCol, null)
    .limit(500);

  if (error) {
    console.error("spa-reminders fetch error:", error);
    return { window, attempted: 0, sent: 0 };
  }

  let sent = 0;

  for (const a of appts ?? []) {
    try {
      if (!isReminderDue(a.appointment_date, a.appointment_time, bounds)) continue;

      // One shared check: contact (account, or the details saved on the booking) and what is still missing.
      const s = await loadSetupStatus(admin, a.id);
      if (!s) continue;
      const email = s.email;
      const phone = s.phone;
      const provider = s.provider || "Storm Wellness";

      const { date: dateLabel, time: timeLabel } = appointmentLabels(a.appointment_date, a.appointment_time);
      const bookingsPath = s.is_member ? "/member/bookings" : "/portal/bookings";

      // Services with their own forms/preparation (Aella Sculpt) read them from the service record.
      const { data: svc } = await admin.from("spa_services").select("service_key, preparation").eq("id", a.service_id).maybeSingle();
      const isSculpt = svc?.service_key === "aella-sculpt";
      const intakeKind = s.intake_kind ?? "massage";
      const needsIntake = s.needs_intake;
      const prep = svc?.preparation as { full_title?: string; full?: { heading: string; body: string }[]; link_label?: string } | null;
      const preparation = prep?.full?.length ? { title: prep.full_title ?? "Before your appointment", items: prep.full, linkLabel: prep.link_label ?? null } : null;

      const smsKey = window === "24h" ? "appointment-reminder-24h" : "appointment-reminder-2h";
      const smsVars =
        window === "24h"
          ? { service: a.service_name, time: timeLabel, provider }
          : { service: a.service_name, time: timeLabel };

      const [emailRes, smsRes] = await Promise.all([
        email
          ? callFunction("send-email", {
              type: "spa_appointment_reminder",
              to: email,
              data: {
                service: a.service_name,
                date: dateLabel,
                time: timeLabel,
                provider,
                window,
                bookingsPath,
                needsIntake,
                intakeKind,
                intakeUrlPath: `${bookingsPath}?intake=${a.id}`,
                preparation,
                preparationUrlPath: preparation && isSculpt ? "/spa/aella-sculpt/preparation" : null,
              },
            })
          : Promise.resolve({ ok: false, note: "No email" }),
        // send-sms checks text permission itself (account, or the phone's own recorded consent).
        phone
          ? callFunction("send-sms", {
              to: { phone, ...(a.user_id ? { userId: a.user_id } : {}) },
              templateKey: smsKey,
              variables: smsVars,
              idempotencyKey: `spa-rem-${window}-${a.id}`,
              metadata: { source: "spa_reminder", window, appointmentId: a.id },
            })
          : Promise.resolve({ ok: false, note: "No phone" }),
      ]);

      // Only count the reminder as sent when something really went out; otherwise the next run retries.
      if (!emailRes.ok && !smsRes.ok) {
        console.warn(`spa-reminders ${window} appt ${a.id} nothing accepted:`, emailRes.note, smsRes.note);
      } else {
        await admin
          .from("spa_appointments")
          .update({ [sentCol]: new Date().toISOString() })
          .eq("id", a.id);
        sent++;
      }

      // 24 hours out and still incomplete: client set-up message (when switched on) and the owner alert.
      if (window === "24h" && hasMissing(s)) await holdFollowUp(admin, s, "24h", settings);
    } catch (err) {
      console.error(`spa-reminders ${window} appt ${a.id} error:`, err);
    }
  }

  return { window, attempted: (appts ?? []).length, sent };
}

/** 48 hours out: set-up message to clients still missing steps (only when automatic messages are on). */
async function processSetup48(admin: any, settings: SetupSettings) {
  if (!settings.auto_client_messages) return { window: "48h", attempted: 0, sent: 0 };
  const bounds = reminderBounds(new Date(), "48h");
  const { data: appts } = await admin
    .from("spa_appointments")
    .select("id, appointment_date, appointment_time")
    .in("appointment_date", bounds.dates)
    .eq("status", "confirmed")
    .limit(500);
  let sent = 0;
  for (const a of appts ?? []) {
    try {
      if (!isReminderDue(a.appointment_date, a.appointment_time, bounds)) continue;
      const s = await loadSetupStatus(admin, a.id);
      if (!s || !hasMissing(s)) continue;
      await holdFollowUp(admin, s, "48h", settings);
      sent++;
    } catch (err) {
      console.error(`spa-reminders 48h appt ${a.id} error:`, err);
    }
  }
  return { window: "48h", attempted: (appts ?? []).length, sent };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const _auth = await requireTrustedCaller(req);
  if (!_auth.ok) return _auth.response;

  try {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    const url = new URL(req.url);
    const onlyWindow = url.searchParams.get("window") as Window | null;
    const windows: Window[] = onlyWindow ? [onlyWindow] : ["24h", "2h"];

    const settings = await loadSetupSettings(admin);
    const results = [];
    for (const w of windows) {
      results.push(await processWindow(admin, w, settings));
    }
    // Rides on the existing 24-hour schedule; no extra background job.
    if (windows.includes("24h")) results.push(await processSetup48(admin, settings));
    // Catch missed set-up follow-ups within the last 24 hours too (e.g. a guest reminder
    // that was marked sent without a contact). Status and the nudge log stop repeats.
    if (windows.includes("24h")) {
      const { data: pending } = await admin.rpc("spa_setup_status", { p_appointment_ids: null });
      const bounds = reminderBounds(new Date(), "24h");
      for (const s of pending ?? []) {
        const wall = Date.parse(`${s.appointment_date}T${s.appointment_time}Z`);
        if (wall > bounds.nowWallMs && wall <= bounds.targetWallMs && hasMissing(s)) {
          await holdFollowUp(admin, s, "24h", settings);
        }
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (e: any) {
    console.error("spa-reminders fatal:", e);
    return new Response(
      JSON.stringify({ success: false, error: e.message ?? String(e) }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 },
    );
  }
});
