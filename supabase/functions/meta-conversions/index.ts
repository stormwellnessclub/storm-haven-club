// Server copy of a website visitor's own class booking, class-pass purchase or
// spa booking,
// sent to Meta's Conversions API with the same event id as the browser pixel so
// Meta counts it once. The caller must be signed in and own the record; the
// browser calls this only after the visitor allowed advertising cookies.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { buildMetaUserData, sha256 } from "./userData.ts";
import { buildSpaBookingEvent } from "./spaEvent.ts";

const PIXEL_ID = "1655394859325871";
const GATEWAY = `https://connector-gateway.lovable.dev/meta_ads/v21.0/${PIXEL_ID}/events`;

const Body = z.object({
  kind: z.enum(["class_booking", "class_pass", "spa_booking", "spa_guest_booking"]),
  id: z.string().min(1).max(200),
  /** Private checkout token of a guest spa booking (no account). */
  token: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  fbp: z.string().max(200).optional(),
  fbc: z.string().max(300).optional(),
  url: z.string().url().max(500).optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    if (!auth.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { kind, id, token, fbp, fbc } = parsed.data;
    let url = parsed.data.url;

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    // A guest proves the booking is theirs with its private checkout token; everyone else signs in.
    let user: { id: string; email?: string } | null = null;
    if (kind !== "spa_guest_booking") {
      const { data: userData, error: userErr } = await admin.auth.getUser(auth.slice(7));
      if (userErr || !userData.user) return json({ error: "Unauthorized" }, 401);
      user = userData.user;
    }

    let eventName: "Schedule" | "Purchase";
    let eventId: string;
    let eventTime: number;
    const custom: Record<string, unknown> = {};

    if (kind === "class_booking") {
      const { data: b } = await admin
        .from("class_bookings")
        .select("id, user_id, created_at, is_admin_hold, session_id")
        .eq("id", id)
        .maybeSingle();
      if (!b || b.user_id !== user!.id || b.is_admin_hold) return json({ error: "Not found" }, 404);
      const { data: s } = await admin.from("class_sessions").select("class_types(name)").eq("id", b.session_id).maybeSingle();
      eventName = "Schedule";
      eventId = `class-booking-${b.id}`;
      eventTime = Math.floor(new Date(b.created_at).getTime() / 1000);
      custom.content_name = (s as { class_types?: { name?: string } } | null)?.class_types?.name || "Class";
      custom.content_category = "Class";
    } else if (kind === "class_pass") {
      const { data: p } = await admin
        .from("class_passes")
        .select("user_id, price_paid, pass_type, category, created_at, stripe_payment_intent_id")
        .eq("stripe_payment_intent_id", id)
        .eq("user_id", user!.id)
        .maybeSingle();
      const value = Number(p?.price_paid);
      if (!p || !Number.isFinite(value) || value <= 0) return json({ error: "Not found" }, 404);
      eventName = "Purchase";
      eventId = id;
      eventTime = Math.floor(new Date(p.created_at).getTime() / 1000);
      Object.assign(custom, {
        value,
        currency: "USD",
        content_name: [p.category, p.pass_type].filter(Boolean).join(" ") || "Class pass",
        content_category: "Class pass",
      });
    } else {
      let appt: { id: string; service_price: number | string | null; created_at: string } | null = null;
      if (kind === "spa_booking") {
        const { data } = await admin
          .from("spa_appointments")
          .select("id, user_id, service_price, created_at")
          .eq("id", id)
          .maybeSingle();
        if (data && data.user_id === user!.id) appt = data;
      } else {
        if (!token) return json({ error: "Not found" }, 404);
        const tokenHash = await sha256(token);
        const { data: c } = await admin
          .from("spa_guest_checkouts")
          .select("appointment_id, access_hash, email_access_hash")
          .eq("appointment_id", id)
          .maybeSingle();
        if (c && (c.access_hash === tokenHash || c.email_access_hash === tokenHash)) {
          const { data } = await admin.from("spa_appointments").select("id, service_price, created_at").eq("id", id).maybeSingle();
          appt = data;
        }
      }
      if (!appt) return json({ error: "Not found" }, 404);
      const e = buildSpaBookingEvent(appt);
      eventName = e.eventName;
      eventId = e.eventId;
      eventTime = e.eventTime;
      Object.assign(custom, e.custom);
      // Never the treatment page's address.
      url = e.url;
    }
    // Meta rejects events older than 7 days.
    if (Date.now() / 1000 - eventTime > 6 * 86400) return json({ skipped: "too old" });

    const userDataOut = await buildMetaUserData({
      userId: user?.id,
      email: user?.email,
      fbp,
      fbc,
      userAgent: req.headers.get("user-agent"),
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
    });

    const lovableKey = Deno.env.get("LOVABLE_API_KEY");
    const metaKey = Deno.env.get("META_ADS_API_KEY");
    if (!lovableKey || !metaKey) return json({ error: "Meta connection not configured" }, 500);

    const res = await fetch(GATEWAY, {
      method: "POST",
      headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": metaKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [{
          event_name: eventName,
          event_time: eventTime,
          event_id: eventId,
          action_source: "website",
          ...(url ? { event_source_url: url } : {}),
          user_data: userDataOut,
          custom_data: custom,
        }],
      }),
    });
    const text = await res.text();
    if (!res.ok) {
      console.error(`Meta CAPI failed [${res.status}]: ${text}`);
      return json({ error: "Provider request failed", status: res.status, details: text }, res.status);
    }
    return json({ ok: true, meta: JSON.parse(text) });
  } catch (e) {
    console.error("meta-conversions error", e);
    return json({ error: String(e) }, 500);
  }
});
