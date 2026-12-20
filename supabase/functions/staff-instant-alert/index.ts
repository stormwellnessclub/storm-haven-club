// Texts the owner the moment a same-day spa request, same-day PT request or new spa booking
// is saved. Called by database triggers (internal task token). Rules and wording: rules.ts.
// The text itself goes out through send-sms (same Twilio account and club number).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { z } from "https://esm.sh/zod@3.23.8";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { requireTrustedCaller } from "../_shared/requireTrustedCaller.ts";
import { ALERT_LABEL, fmtTime, fmtWhen, fmtWho, isSameDay, therapistBookingAlert, therapistRequestAlert, type AlertKind } from "./rules.ts";

const headers = { ...corsHeaders, "Content-Type": "application/json" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const Body = z.object({
  kind: z.enum(["spa_request", "pt_request", "spa_booking"]),
  id: z.string().uuid(),
  dry_run: z.boolean().optional(),
});

type Vars = { what: string; who: string; service: string; when: string; note: string };
const person = (p: any) => [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim();

async function build(admin: any, kind: AlertKind, id: string, now: Date): Promise<Vars | string> {
  const what = ALERT_LABEL[kind];
  if (kind === "spa_request") {
    const { data: r } = await admin.from("spa_service_requests")
      .select("name, phone, service_name, requested_date, requested_time, preferred_time, alt_date, alt_time, treatment_zone_name")
      .eq("id", id).maybeSingle();
    if (!r) return "not_found";
    if (!isSameDay([r.requested_date, r.alt_date], now)) return "not_same_day";
    const alt = r.alt_date ? ` Second choice: ${fmtWhen(r.alt_date, r.alt_time, now)}.` : "";
    return {
      what, who: fmtWho(r.name, r.phone),
      service: [r.service_name, r.treatment_zone_name].filter(Boolean).join(" · ") || "Spa service",
      when: fmtWhen(r.requested_date, r.requested_time || r.preferred_time, now), note: alt,
    };
  }
  if (kind === "pt_request") {
    const { data: r } = await admin.from("training_requests")
      .select("full_name, phone, service, request_status, preferred_date, preferred_time, earliest_time, latest_time, requested_trainer_id, pt_session_type_id")
      .eq("id", id).maybeSingle();
    if (!r) return "not_found";
    if (r.request_status && r.request_status !== "requested") return "not_open";
    if (!isSameDay([r.preferred_date], now)) return "not_same_day";
    const [{ data: type }, { data: trainer }] = await Promise.all([
      r.pt_session_type_id ? admin.from("pt_session_types").select("name").eq("id", r.pt_session_type_id).maybeSingle() : Promise.resolve({ data: null }),
      r.requested_trainer_id ? admin.from("instructors").select("first_name, last_name").eq("id", r.requested_trainer_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const window = r.earliest_time && r.latest_time && r.earliest_time !== r.latest_time
      ? `between ${fmtTime(r.earliest_time)} and ${fmtTime(r.latest_time)}`
      : r.preferred_time ? `at ${fmtTime(r.preferred_time)}` : "";
    const trainerName = person(trainer);
    return {
      what, who: fmtWho(r.full_name, r.phone),
      service: `${type?.name || r.service || "Personal training"}${trainerName ? ` with ${trainerName}` : ""}`,
      when: [fmtWhen(r.preferred_date, null, now), window].filter(Boolean).join(" "), note: "",
    };
  }
  const { data: a } = await admin.from("spa_appointments")
    .select("status, service_name, appointment_date, appointment_time, guest_name, guest_phone, user_id, member_id, staff_id, created_via, created_by_admin_name")
    .eq("id", id).maybeSingle();
  if (!a) return "not_found";
  if (a.status === "cancelled") return "cancelled";
  let name = a.guest_name as string | null, phone = a.guest_phone as string | null;
  if ((!name || !phone) && a.user_id) {
    const { data: p } = await admin.from("profiles").select("first_name, last_name, phone").eq("user_id", a.user_id).maybeSingle();
    name = name || person(p); phone = phone || p?.phone || null;
  }
  if ((!name || !phone) && a.member_id) {
    const { data: m } = await admin.from("members").select("first_name, last_name, phone").eq("id", a.member_id).maybeSingle();
    name = name || person(m); phone = phone || m?.phone || null;
  }
  const { data: th } = a.staff_id ? await admin.from("spa_therapists").select("full_name").eq("id", a.staff_id).maybeSingle() : { data: null };
  const via = a.created_via === "admin_booking"
    ? ` Booked by staff${a.created_by_admin_name ? ` (${a.created_by_admin_name})` : ""}.`
    : a.created_via === "walk_in_guest" ? " Walk-in." : " Booked online.";
  return {
    what, who: fmtWho(name, phone),
    service: `${a.service_name || "Spa service"}${th?.full_name ? ` with ${th.full_name}` : ""}`,
    when: fmtWhen(a.appointment_date, a.appointment_time, now), note: via,
  };
}

async function buildTherapistBooking(admin: any, id: string, now: Date) {
  const { data: a, error } = await admin.from("spa_appointments")
    .select("status, staff_id, service_name, duration_minutes, appointment_date, appointment_time, guest_name, user_id, member_id")
    .eq("id", id).maybeSingle();
  if (error) throw error;
  if (!a || !a.staff_id || a.status === "cancelled") return null;
  const { data: therapist, error: therapistError } = await admin.from("spa_therapists")
    .select("id, phone, is_active").eq("id", a.staff_id).maybeSingle();
  if (therapistError) throw therapistError;
  let name = a.guest_name;
  if (!name && a.user_id) {
    const { data: p, error: e } = await admin.from("profiles").select("first_name, last_name").eq("user_id", a.user_id).maybeSingle();
    if (e) throw e;
    name = person(p);
  }
  if (!name && a.member_id) {
    const { data: m, error: e } = await admin.from("members").select("first_name, last_name").eq("id", a.member_id).maybeSingle();
    if (e) throw e;
    name = person(m);
  }
  return therapistBookingAlert(a, therapist, name, now);
}

async function buildTherapistRequest(admin: any, id: string, now: Date) {
  const { data: r, error } = await admin.from('spa_service_requests')
    .select('status, assigned_therapist_id, name, service_name, requested_date, requested_time, preferred_time').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!r?.assigned_therapist_id) return null;
  const [{ data: therapist, error: te }, { data: services, error: se }] = await Promise.all([
    admin.from('spa_therapists').select('id, phone, is_active').eq('id', r.assigned_therapist_id).maybeSingle(),
    admin.from('spa_services').select('duration_minutes').eq('name', r.service_name).eq('is_active', true).limit(2),
  ]);
  if (te || se) throw te || se;
  return therapistRequestAlert(r, therapist, services?.length === 1 ? services[0].duration_minutes : null, now);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const auth = await requireTrustedCaller(req, ["super_admin", "admin"]);
  if (!auth.ok) return auth.response;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const { kind, id, dry_run } = parsed.data;
  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const admin = createClient(url, key, { auth: { persistSession: false } });
    const now = new Date();
    const vars = await build(admin, kind, id, now);
    const ownerEligible = typeof vars !== "string";
    const { data: recipients, error } = await admin.from("staff_instant_alert_recipients").select("phone").eq("is_active", true);
    if (error) throw error;
    const therapist = kind === "spa_booking" ? await buildTherapistBooking(admin, id, now) : kind === "spa_request" ? await buildTherapistRequest(admin, id, now) : null;
    if (dry_run) return json({ ok: true, dry_run: true, recipients: ownerEligible ? recipients?.length ?? 0 : 0, variables: ownerEligible ? vars : null,
      therapist: therapist ? { recipients: 1, variables: therapist.variables } : { recipients: 0 } });
    let sent = 0;
    const problems: string[] = [];
    const deliveries = (ownerEligible ? recipients ?? [] : []).map((r: { phone: string }) => ({ phone: r.phone, variables: vars as Vars, audience: "owner" }));
    if (therapist) deliveries.push({ ...therapist, audience: "therapist" });
    for (const r of deliveries) {
      const res = await fetch(`${url}/functions/v1/send-sms`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          to: { phone: r.phone }, templateKey: "staff-instant-alert", variables: r.variables, bypassConsent: true,
          idempotencyKey: `${r.audience === "therapist" ? "therapist" : "staff"}-alert-${kind}-${id}-${String(r.phone).replace(/\D/g, "")}`,
          metadata: { source: "staff_instant_alert", kind, id, audience: r.audience },
        }),
      });
      const j = await res.json().catch(() => ({} as Record<string, unknown>));
      if (res.ok && j?.success === true) sent++;
      else problems.push(String(j?.error ?? `HTTP ${res.status}`));
    }
    if (problems.length) console.error("staff-instant-alert send problems:", kind, id, problems);
    return json({ ok: problems.length === 0, sent, problems });
  } catch (e) {
    console.error("staff-instant-alert error:", e);
    return json({ ok: false, error: String((e as Error)?.message ?? e) }, 500);
  }
});
