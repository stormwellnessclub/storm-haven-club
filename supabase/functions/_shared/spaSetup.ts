// Sends "finish your set-up" messages for a spa appointment and records them on the appointment.
// Status comes from the database function spa_setup_status (single source); wording from spaSetupCopy.
import {
  alertContent, hasMissing, missingLabels, nudgeContent, nudgeLogged,
  type NudgeKind, type NudgeLogEntry, type SetupStatus,
} from "./spaSetupCopy.ts";

export type SetupSettings = { auto_client_messages: boolean; owner_alerts: boolean; alert_user_ids: string[] };

/** Calls another function as the server; true only when the send was accepted. */
export async function callFunction(fn: string, body: unknown): Promise<{ ok: boolean; note: string | null }> {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  try {
    const r = await fetch(`${url}/functions/v1/${fn}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
    });
    const j = await r.json().catch(() => ({} as Record<string, unknown>));
    const ok = r.ok && j?.success !== false && !j?.skipped && !j?.error;
    return { ok, note: ok ? null : String(j?.error ?? j?.skipped ?? j?.reason ?? `HTTP ${r.status}`) };
  } catch (e) {
    return { ok: false, note: String((e as Error)?.message ?? e) };
  }
}

export async function loadSetupStatus(admin: any, appointmentId: string): Promise<SetupStatus | null> {
  const { data, error } = await admin.rpc("spa_setup_status", { p_appointment_ids: [appointmentId] });
  if (error) throw error;
  return ((data ?? [])[0] as SetupStatus | undefined) ?? null;
}

export async function loadSetupSettings(admin: any): Promise<SetupSettings> {
  const { data } = await admin.from("spa_setup_settings").select("auto_client_messages, owner_alerts, alert_user_ids").maybeSingle();
  return {
    auto_client_messages: data?.auto_client_messages === true,
    owner_alerts: data?.owner_alerts !== false,
    alert_user_ids: (data?.alert_user_ids ?? []) as string[],
  };
}

async function appendLog(admin: any, appointmentId: string, entry: NudgeLogEntry) {
  const { data } = await admin.from("spa_appointments").select("setup_nudges").eq("id", appointmentId).maybeSingle();
  const prev = Array.isArray(data?.setup_nudges) ? data.setup_nudges : [];
  await admin.from("spa_appointments").update({ setup_nudges: [...prev, entry] }).eq("id", appointmentId);
}

function isUpcoming(s: SetupStatus, now: Date): boolean {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return s.appointment_date >= today;
}

/** Text + email asking the client for only the steps still missing. Never sends when nothing is missing. */
export async function sendSetupNudge(
  admin: any, appointmentId: string, opts: { kind: Exclude<NudgeKind, "owner_alert">; by?: string | null },
) {
  const s = await loadSetupStatus(admin, appointmentId);
  if (!s) return { ok: false, reason: "not_found" as const };
  if (s.status !== "confirmed") return { ok: false, reason: "not_confirmed" as const };
  const now = new Date();
  if (!isUpcoming(s, now)) return { ok: false, reason: "past" as const };
  if (!hasMissing(s)) return { ok: true, reason: "complete" as const, missing: [], email: false, sms: false };
  if (opts.kind !== "manual" && nudgeLogged(s, opts.kind)) return { ok: true, reason: "already_sent" as const, missing: missingLabels(s), email: false, sms: false };

  const c = nudgeContent(s, now);
  const stamp = opts.kind === "manual" ? `-${now.getTime()}` : "";
  const [email, sms] = await Promise.all([
    s.email
      ? callFunction("send-email", { type: "spa_setup_reminder", to: s.email, data: c.email })
      : Promise.resolve({ ok: false, note: "No email on file" }),
    s.phone
      ? callFunction("send-sms", {
          to: { phone: s.phone, ...(s.user_id ? { userId: s.user_id } : {}) },
          templateKey: "spa-hold-setup",
          variables: c.sms,
          idempotencyKey: `spa-setup-${opts.kind}-${appointmentId}${stamp}`,
          metadata: { source: "spa_setup_nudge", kind: opts.kind, appointmentId },
        })
      : Promise.resolve({ ok: false, note: "No phone on file" }),
  ]);
  const note = [email.ok ? null : `Email: ${email.note}`, sms.ok ? null : `Text: ${sms.note}`].filter(Boolean).join(" · ") || null;
  await appendLog(admin, appointmentId, {
    at: now.toISOString(), kind: opts.kind, by: opts.by ?? null, missing: missingLabels(s), email: email.ok, sms: sms.ok, note,
  });
  return { ok: email.ok || sms.ok, reason: "sent" as const, missing: missingLabels(s), email: email.ok, sms: sms.ok, note };
}

/** Tells the owner (text + email, consent-checked) that an appointment is close and still incomplete. Once per appointment. */
export async function sendOwnerHoldAlert(admin: any, appointmentId: string, alertUserIds: string[]) {
  if (!alertUserIds.length) return { ok: false, reason: "no_recipients" as const };
  const s = await loadSetupStatus(admin, appointmentId);
  if (!s || s.status !== "confirmed" || !hasMissing(s) || nudgeLogged(s, "owner_alert")) return { ok: false, reason: "not_needed" as const };
  const now = new Date();
  const c = alertContent(s, now);
  const { data: people } = await admin.from("profiles").select("user_id, email").in("user_id", alertUserIds);
  let email = false, sms = false;
  for (const uid of alertUserIds) {
    const to = (people ?? []).find((p: any) => p.user_id === uid)?.email;
    const [e, t] = await Promise.all([
      to ? callFunction("send-email", { type: "spa_hold_alert", to, data: c }) : Promise.resolve({ ok: false, note: null }),
      callFunction("send-sms", {
        to: { userId: uid }, templateKey: "spa-hold-alert", variables: c,
        idempotencyKey: `spa-hold-alert-${appointmentId}-${uid}`,
        metadata: { source: "spa_hold_alert", appointmentId },
      }),
    ]);
    email = email || e.ok; sms = sms || t.ok;
  }
  await appendLog(admin, appointmentId, { at: now.toISOString(), kind: "owner_alert", missing: missingLabels(s), email, sms });
  return { ok: email || sms, reason: "sent" as const };
}

/** Automatic follow-up for an incomplete appointment at the 48h / 24h mark. */
export async function holdFollowUp(admin: any, s: SetupStatus, kind: "48h" | "24h", settings: SetupSettings) {
  if (!hasMissing(s)) return;
  if (settings.auto_client_messages) await sendSetupNudge(admin, s.appointment_id, { kind });
  if (kind === "24h" && settings.owner_alerts) await sendOwnerHoldAlert(admin, s.appointment_id, settings.alert_user_ids);
}
