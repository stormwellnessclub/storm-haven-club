import { eventReservationsClosed } from "../_shared/eventReservationDeadline.ts";
// Follow-ups for unfinished checkouts (events, spa, classes, membership, other purchases).
// "run" is called only by the one-time timer set for each follow-up (internal token).
// "preview" and "test" are for admins and managers; a test goes only to the caller's own address.
// Wording comes only from checkout_outreach_templates; a category with no wording sends nothing.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { z } from "npm:zod@3";
import { isValidInternalToken, presentedInternalToken } from "../_shared/internalTaskToken.ts";
import { requireStaff } from "../_shared/requireStaff.ts";
import { isSuppressed, marketingHeaders, sendMarketingEmail, withMarketingFooter } from "../_shared/marketingEmail.ts";
import { addCampaignTracking, htmlToText } from "../_shared/campaignTracking.ts";
import { checkoutOutreachHtml } from "../_shared/checkoutOutreachEmail.ts";
import { classifyPayment, decide, fill, namesDateOrTime, SECOND_DELAY_HOURS, type PaymentState, type Wording } from "./rules.ts";

const FROM = "Storm Wellness Club <hello@stormwellnessclub.com>";
const SITE = "https://stormwellnessclub.com";
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("run"), send_id: z.string().uuid() }),
  z.object({ action: z.literal("preview"), template_id: z.string().uuid(), step: z.union([z.literal(1), z.literal(2)]) }),
  z.object({ action: z.literal("test"), template_id: z.string().uuid(), step: z.union([z.literal(1), z.literal(2)]) }),
]);
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const norm = (e: unknown) => String(e ?? "").trim().toLowerCase();
const dayLabel = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Detroit", weekday: "long", month: "long", day: "numeric" }).format(d);
const timeLabel = (d: Date) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Detroit", hour: "numeric", minute: "2-digit" }).format(d);

type Facts = {
  completed: boolean; paymentIntentId: string | null; stripeRef: string | null; declinedOnRecord: boolean;
  available: boolean; unavailableReason: string | null;
  itemName: string | null; imageUrl: string | null; imageAlt: string | null; date: string | null; time: string | null; link: string;
  /** False when the date and time must not be shown as still open (spa slot taken or past). */
  slotOpen: boolean;
};
const baseFacts = (link: string): Facts => ({ completed: false, paymentIntentId: null, stripeRef: null, declinedOnRecord: false, available: true,
  unavailableReason: null, itemName: null, imageUrl: null, imageAlt: null, date: null, time: null, link, slotOpen: true });

async function stripeState(ref: string | null): Promise<PaymentState> {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!ref || !key) return "unfinished";
  const get = async (path: string) => {
    const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${key}` } });
    return r.ok ? await r.json() : null;
  };
  let intentId = ref.startsWith("pi_") ? ref : null;
  let sessionPaid = false;
  if (ref.startsWith("cs_")) {
    const s = await get(`checkout/sessions/${ref}`);
    sessionPaid = s?.payment_status === "paid";
    intentId = typeof s?.payment_intent === "string" ? s.payment_intent : null;
  }
  const pi = intentId ? await get(`payment_intents/${intentId}`) : null;
  return classifyPayment({ sessionPaid, intentStatus: pi?.status ?? null, hasPaymentError: !!pi?.last_payment_error });
}

async function eventFacts(sb: any, j: any): Promise<Facts> {
  const { data: ev } = await sb.from("events").select("slug, title, status, signup_closes_at, starts_at, capacity, image_url, email_image_url, image_alt").eq("id", j.item_id).maybeSingle();
  const f = baseFacts(`${SITE}/events/${ev?.slug ?? ""}`);
  if (!ev) return { ...f, available: false, unavailableReason: "event_not_found" };
  const [{ data: paid, error }, { data: mine }] = await Promise.all([
    sb.from("event_tickets").select("user_id, buyer_email, attendee_email, stripe_payment_intent_id").eq("event_id", j.item_id).eq("status", "paid").limit(2000),
    sb.from("event_tickets").select("stripe_payment_intent_id, stripe_session_id, abandon_reason").eq("event_id", j.item_id).ilike("buyer_email", j.email).neq("status", "paid").order("created_at", { ascending: false }).limit(1),
  ]);
  if (error) throw new Error("Could not read reservations");
  const hit = (paid ?? []).find((t: any) => norm(t.buyer_email) === j.email || norm(t.attendee_email) === j.email || (!!j.user_id && t.user_id === j.user_id));
  f.completed = !!hit; f.paymentIntentId = hit?.stripe_payment_intent_id ?? null;
  f.stripeRef = mine?.[0]?.stripe_payment_intent_id ?? mine?.[0]?.stripe_session_id ?? null;
  f.declinedOnRecord = String(mine?.[0]?.abandon_reason ?? "").startsWith("declined");
  f.itemName = ev.title; f.imageUrl = ev.email_image_url || ev.image_url; f.imageAlt = ev.image_alt || ev.title;
  if (ev.starts_at) { const d = new Date(ev.starts_at); f.date = dayLabel(d); f.time = timeLabel(d); }
  if (ev.status !== "on_sale") { f.available = false; f.unavailableReason = "event_not_open"; }
  else if (eventReservationsClosed(ev.signup_closes_at)) { f.available = false; f.unavailableReason = "event_reservations_closed"; }
  else if (!ev.starts_at || new Date(ev.starts_at).getTime() <= Date.now()) { f.available = false; f.unavailableReason = "event_passed"; }
  else if (typeof ev.capacity === "number" && (paid ?? []).length >= ev.capacity) { f.available = false; f.unavailableReason = "event_full"; }
  return f;
}

async function classFacts(sb: any, j: any): Promise<Facts> {
  const { data: rows } = await sb.from("pending_class_pass_checkouts").select("status, stripe_session_id, stripe_payment_intent_id, product_kind, pass_type, category")
    .ilike("email", j.email).gte("created_at", j.started_at).order("created_at", { ascending: false }).limit(20);
  const key = (r: any) => `${r.product_kind ?? "class_pass"}:${r.pass_type ?? r.category ?? ""}`;
  const same = (rows ?? []).filter((r: any) => key(r) === j.item_key);
  const done = same.find((r: any) => r.status === "completed" || r.status === "recovered");
  const kind = String(j.item_kind ?? "class_pass");
  const f = baseFacts(kind === "seasonal_class_pack" ? `${SITE}/seasonal-edit` : `${SITE}/schedule#passes`);
  f.completed = !!done; f.paymentIntentId = done?.stripe_payment_intent_id ?? null;
  f.stripeRef = same[0]?.stripe_payment_intent_id ?? same[0]?.stripe_session_id ?? null;
  f.itemName = j.item_name;
  return f;
}

async function spaFacts(sb: any, j: any): Promise<Facts> {
  const f = baseFacts(`${SITE}/spa`);
  const [{ data: svc }, { data: rows }] = await Promise.all([
    sb.from("spa_services").select("name, is_active").eq("id", j.item_id).maybeSingle(),
    sb.from("spa_guest_checkouts").select("status, payment_intent_id, appointment_date, appointment_time, staff_id, stop_reason, decline_message")
      .eq("service_id", j.item_id).ilike("guest_email", j.email).gte("created_at", j.started_at).order("created_at", { ascending: false }).limit(20),
  ]);
  const booked = (rows ?? []).find((r: any) => r.status === "booked");
  const last = rows?.[0];
  f.completed = !!booked; f.paymentIntentId = booked?.payment_intent_id ?? null;
  f.stripeRef = last?.payment_intent_id ?? null;
  f.declinedOnRecord = last?.status === "payment_failed" || !!last?.decline_message;
  f.itemName = svc?.name ?? j.item_name;
  if (!svc?.is_active) { f.available = false; f.unavailableReason = "treatment_not_offered"; return f; }
  if (!f.completed) {
    const { data: appt } = await sb.from("spa_appointments").select("id").eq("service_id", j.item_id).ilike("guest_email", j.email).neq("status", "cancelled").gte("created_at", j.started_at).limit(1);
    if (appt?.length) f.completed = true;
  }
  if (last?.appointment_date && last?.appointment_time) {
    const { data: taken, error } = await sb.from("spa_appointments").select("id").eq("staff_id", last.staff_id).eq("appointment_date", last.appointment_date)
      .eq("appointment_time", last.appointment_time).neq("status", "cancelled").limit(1);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit" }).format(new Date());
    f.slotOpen = !error && !(taken?.length) && String(last.appointment_date) > today;
    if (f.slotOpen) {
      const [y, m, d] = String(last.appointment_date).split("-").map(Number);
      const [hh, mm] = String(last.appointment_time).split(":").map(Number);
      f.date = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(Date.UTC(y, m - 1, d)));
      f.time = `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
    }
  } else f.slotOpen = false;
  return f;
}

async function giftFacts(sb: any, j: any): Promise<Facts> {
  const f = baseFacts(`${SITE}/shop#gift-cards`);
  const { data: rows } = await sb.from("gift_cards").select("status, stripe_payment_intent_id, gift_offer_id, service_label")
    .ilike("purchaser_email", j.email).eq("purchase_source", "online").gte("created_at", j.started_at).order("created_at", { ascending: false }).limit(20);
  const same = (rows ?? []).filter((r: any) => `gift:${r.gift_offer_id ?? "card"}` === j.item_key);
  const done = same.find((r: any) => r.status !== "pending");
  f.completed = !!done; f.paymentIntentId = done?.stripe_payment_intent_id ?? null;
  f.stripeRef = same[0]?.stripe_payment_intent_id ?? null;
  f.itemName = j.item_name;
  const offerId = same[0]?.gift_offer_id;
  if (offerId) {
    const { data: offer } = await sb.from("gift_card_offers").select("is_active, ends_at").eq("id", offerId).maybeSingle();
    const off = !offer || offer.is_active === false || (offer.ends_at && new Date(offer.ends_at).getTime() <= Date.now());
    if (off) { f.available = false; f.unavailableReason = "offer_ended"; }
  }
  return f;
}

async function membershipFacts(sb: any, j: any): Promise<Facts> {
  const f = baseFacts(`${SITE}/apply`);
  const [{ data: apps }, { data: att }] = await Promise.all([
    sb.from("membership_applications").select("id").ilike("email", j.email).limit(1),
    sb.from("application_submit_attempts").select("status").ilike("email", j.email).order("created_at", { ascending: false }).limit(5),
  ]);
  f.completed = !!apps?.length || (att ?? []).some((a: any) => a.status === "succeeded");
  f.itemName = j.item_name;
  return f;
}

async function loadFacts(sb: any, j: any): Promise<Facts> {
  switch (j.source_table) {
    case "event_tickets": return eventFacts(sb, j);
    case "pending_class_pass_checkouts": return classFacts(sb, j);
    case "spa_guest_checkouts": return spaFacts(sb, j);
    case "gift_cards": return giftFacts(sb, j);
    case "application_submit_attempts": return membershipFacts(sb, j);
    default: return { ...baseFacts(SITE), available: false, unavailableReason: "unknown_checkout" };
  }
}

const wordingOf = (t: any, step: 1 | 2): Wording | null =>
  t ? { subject: t[`step${step}_subject`] ?? "", body: t[`step${step}_body`] ?? "", button: t[`step${step}_button`] ?? "" } : null;

function build(w: Wording, v: { firstName: string | null; item: string | null; date: string | null; time: string | null; link: string; imageUrl: string | null; imageAlt: string | null }) {
  return {
    subject: fill(w.subject, v).trim(),
    html: checkoutOutreachHtml({ body: fill(w.body, v), button: fill(w.button, v).trim(), link: v.link, imageUrl: v.imageUrl, imageAlt: v.imageAlt }),
  };
}

/** Real details to show in a preview: this template's own event or treatment, or a current one from the category. */
async function sampleFor(sb: any, t: any) {
  const v = { item: null as string | null, date: null as string | null, time: null as string | null, link: SITE, imageUrl: (t.image_url as string | null) ?? null, imageAlt: null as string | null };
  if (t.category === "event") {
    let q = sb.from("events").select("slug, title, starts_at, image_url, email_image_url, image_alt");
    q = t.override_id ? q.eq("id", t.override_id) : q.eq("status", "on_sale").gte("starts_at", new Date().toISOString()).order("starts_at").limit(1);
    const { data } = await q; const ev = data?.[0];
    if (ev) { v.item = ev.title; v.link = `${SITE}/events/${ev.slug}`; v.imageUrl = v.imageUrl || ev.email_image_url || ev.image_url; v.imageAlt = ev.image_alt || ev.title;
      if (ev.starts_at) { v.date = dayLabel(new Date(ev.starts_at)); v.time = timeLabel(new Date(ev.starts_at)); } }
  } else if (t.category === "spa") {
    let q = sb.from("spa_services").select("name");
    q = t.override_id ? q.eq("id", t.override_id) : q.eq("is_active", true).order("display_order").limit(1);
    const { data } = await q; v.item = data?.[0]?.name ?? null; v.link = `${SITE}/spa`;
  } else if (t.category === "class") v.link = `${SITE}/schedule#passes`;
  else if (t.category === "membership") v.link = `${SITE}/apply`;
  else if (t.category === "other") v.link = `${SITE}/shop#gift-cards`;
  return v;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const body = parsed.data;
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });

  if (body.action !== "run") {
    const staff = await requireStaff(req);
    if (!staff.ok) return staff.response;
    if (staff.userId === "service_role") return json({ error: "Sign in to preview" }, 403);
    const { data: t } = await sb.from("checkout_outreach_templates").select("*").eq("id", body.template_id).maybeSingle();
    if (!t) return json({ error: "Wording not found" }, 404);
    const w = wordingOf(t, body.step)!;
    if (!w.subject.trim() || !w.body.trim() || !w.button.trim()) return json({ ok: false, error: "Add the subject, note and button words first" });
    const { data: me } = await sb.from("profiles").select("first_name, email").eq("user_id", staff.userId).maybeSingle();
    const { data: au } = await sb.auth.admin.getUserById(staff.userId);
    const myEmail = norm(au?.user?.email ?? me?.email);
    const built = build(w, { firstName: me?.first_name ?? null, ...(await sampleFor(sb, t)) });
    if (body.action === "preview") return json({ ok: true, subject: built.subject, html: built.html });
    if (!myEmail) return json({ ok: false, error: "Your account has no email address" });
    const key = Deno.env.get("RESEND_API_KEY");
    if (!key) return json({ ok: false, error: "Email is not set up" }, 500);
    const resp: any = await new Resend(key).emails.send({ from: FROM, to: [myEmail], subject: `[TEST] ${built.subject}`,
      html: await withMarketingFooter(built.html, myEmail), text: htmlToText(built.html), reply_to: "admin@stormwellnessclub.com", headers: await marketingHeaders(myEmail) } as any);
    const err = resp?.error?.message ?? null;
    await sb.from("email_audit_log").insert({ recipient_email: myEmail, email_type: "checkout_outreach_test", trigger_source: "checkout_outreach",
      triggered_by: staff.userId, subject: `[TEST] ${built.subject}`, status: err ? "failed" : "sent", error_message: err });
    return json(err ? { ok: false, error: err } : { ok: true, to: myEmail });
  }

  if (!(await isValidInternalToken(presentedInternalToken(req)))) return json({ error: "Forbidden" }, 403);
  const now = new Date().toISOString();
  // Claim the follow-up so a repeated call can never send twice.
  const { data: send } = await sb.from("checkout_outreach_sends").update({ processed_at: now })
    .eq("id", body.send_id).eq("status", "scheduled").is("processed_at", null).select("id, journey_id, step").maybeSingle();
  if (!send) return json({ ok: true, skipped: "already_handled" });
  const finish = (patch: Record<string, unknown>) => sb.from("checkout_outreach_sends").update(patch).eq("id", send.id);

  try {
    const { data: j } = await sb.from("checkout_outreach_journeys").select("*").eq("id", send.journey_id).maybeSingle();
    if (!j) { await finish({ status: "skipped", skip_reason: "checkout_not_found" }); return json({ ok: true, skipped: "checkout_not_found" }); }
    const [{ data: t }, facts, suppressed, { data: first }] = await Promise.all([
      sb.rpc("checkout_outreach_template_for", { _category: j.category, _item_id: j.item_id }),
      loadFacts(sb, j),
      isSuppressed(sb, j.email),
      sb.from("checkout_outreach_sends").select("status").eq("journey_id", j.id).eq("step", 1).maybeSingle(),
    ]);
    const tpl = (Array.isArray(t) ? t[0] : t) as any;
    const template = tpl?.id ? tpl : null;
    let wording = wordingOf(template, send.step as 1 | 2);
    const payment: PaymentState = facts.completed ? "completed" : facts.declinedOnRecord ? "failed_payment" : await stripeState(facts.stripeRef);
    let available = facts.available, unavailableReason = facts.unavailableReason;
    // Never name a date or time that is no longer open.
    if (available && wording && !facts.slotOpen && namesDateOrTime(wording)) { available = false; unavailableReason = "time_no_longer_available"; }

    const d = decide({ step: send.step as 1 | 2, wording, journeyState: j.state, payment, completedOnRecord: facts.completed,
      available, unavailableReason, suppressed, firstStepSent: first?.status === "sent" });

    if (d.action === "complete") {
      await finish({ status: "skipped", skip_reason: "completed" });
      await sb.rpc("complete_checkout_outreach", { _category: j.category, _item_key: j.item_key, _email: j.email, _user_id: j.user_id, _payment_intent: facts.paymentIntentId });
      return json({ ok: true, skipped: "completed" });
    }
    if (d.action === "skip") {
      await finish({ status: "skipped", skip_reason: d.reason });
      if (d.state) await sb.from("checkout_outreach_journeys").update({ state: d.state, suppress_reason: d.state === "suppressed" ? d.reason : null }).eq("id", j.id).neq("state", "completed");
      return json({ ok: true, skipped: d.reason });
    }

    wording = wording!;
    const built = build(wording, { firstName: j.first_name, item: facts.itemName ?? j.item_name, date: facts.date, time: facts.time, link: facts.link,
      imageUrl: template.image_url || facts.imageUrl, imageAlt: facts.imageAlt });
    const html = await addCampaignTracking(built.html, send.id, j.email);
    const resp: any = await sendMarketingEmail(sb, new Resend(Deno.env.get("RESEND_API_KEY")), {
      from: FROM, to: [j.email], subject: built.subject, html, text: htmlToText(built.html), reply_to: "admin@stormwellnessclub.com" });
    if (resp?.skipped) {
      await finish({ status: "skipped", skip_reason: "unsubscribed_or_blocked" });
      await sb.from("checkout_outreach_journeys").update({ state: "suppressed", suppress_reason: "unsubscribed_or_blocked" }).eq("id", j.id).neq("state", "completed");
      return json({ ok: true, skipped: "unsubscribed_or_blocked" });
    }
    const err = resp?.error?.message ?? null;
    const providerId = resp?.data?.id ?? null;
    await sb.from("email_audit_log").insert({ recipient_email: j.email, recipient_name: j.first_name, email_type: `campaign_${send.id}`,
      trigger_source: "checkout_outreach", subject: built.subject, status: err ? "failed" : "sent", error_message: err, provider_message_id: providerId });
    if (err) { await finish({ status: "failed", skip_reason: String(err).slice(0, 300), subject: built.subject }); return json({ ok: false, error: "Send failed" }); }
    await finish({ status: "sent", sent_at: new Date().toISOString(), subject: built.subject, provider_message_id: providerId });

    // The second and last follow-up, only when this category has wording for it.
    const second = wordingOf(template, 2);
    if (send.step === 1 && second && second.subject.trim() && second.body.trim() && second.button.trim()) {
      const due = new Date(Date.now() + SECOND_DELAY_HOURS * 3600_000).toISOString();
      const { data: s2 } = await sb.from("checkout_outreach_sends").insert({ journey_id: j.id, step: 2, due_at: due }).select("id").maybeSingle();
      if (s2?.id) await sb.rpc("arm_checkout_outreach_send", { _id: s2.id, _at: due });
    }
    return json({ ok: true, status: "sent" });
  } catch (e) {
    console.error("[checkout-outreach]", (e as Error).message);
    await finish({ status: "failed", skip_reason: "error" });
    return json({ error: "Follow-up failed" }, 500);
  }
});
