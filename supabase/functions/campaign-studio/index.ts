// Campaign Studio: one sender for every marketing email and text.
// Actions: audiences, preview, test_email, test_sms, send, run_scheduled (internal timer), ai_draft.
// Email always goes through _shared/marketingEmail.ts (unsubscribe link + headers + suppression).
// Texts always go through send-sms (consent enforced; account opt-out wins). Never bypassConsent.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { addCampaignTracking, htmlToText } from "../_shared/campaignTracking.ts";
import { requireStaff } from "../_shared/requireStaff.ts";
import { currentInternalToken, isValidInternalToken, presentedInternalToken } from "../_shared/internalTaskToken.ts";
import { isAllowedTestPhone, isAllowedTestRecipient } from "../_shared/security.ts";
import { loadSuppressedEmails, marketingHeaders, UNSUB_PLACEHOLDER, withMarketingFooter } from "../_shared/marketingEmail.ts";
import { PROMO_SMS_GAP_MS, smsBlockingIssues, smsWordingWarnings } from "../_shared/smsPromoRules.ts";
import { blocksText, brandIssues, renderCampaignHtml, type Block } from "../_shared/campaignRender.ts";
import { runGoogleReviewTick, readGoogleReviews } from "../_shared/googleReviewFlow.ts";
import { seasonalWeekDrafts, SEASONAL_WEEK_PREFIX } from "../_shared/seasonalCampaignWeek.ts";
import { latestInterest, normalizeCampaignEmail, purchasedAfterInterest, recentlyActive } from "../_shared/seasonalCampaignAudience.ts";

import { eventReservationsClosed } from "../_shared/eventReservationDeadline.ts";
import { excludedEventSlug, includesActiveMemberTexts, withActiveMemberTexts, withoutPaidEventPeople } from "../_shared/eventCampaignAudience.ts";
import { clubLinkIn, interestedEmails, withPersonalLink } from "../_shared/campaignSmsLink.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const FROM = "Storm Wellness Club <admin@stormwellnessclub.com>";
const norm = (e: unknown) => String(e ?? "").trim().toLowerCase();
const digits = (p: unknown) => String(p ?? "").replace(/\D/g, "").slice(-10);

type Person = { email: string; first_name: string | null; last_name: string | null; phone: string | null; user_id: string | null; member_id: string | null };

export const AUDIENCES: Record<string, string> = {
  hss_roster: "Higher Self Society roster",
  hss_no_rsvp: "Higher Self Society: no RSVP yet (Dec 3)",
  hss_rsvp_yes: "Higher Self Society: RSVP'd yes (Dec 3)",
  all_accounts_and_contacts: "Members, non-member accounts and transferred contacts",
  active_members: "Active and frozen members",
  active_only: "Active members only (no frozen)",
  non_members: "Non-members with an account",
  email_list: "Everyone on the email list",
  email_list_non_members: "Email list only: non-members without an account",
  seasonal_recent_non_members: "Seasonal Edit: non-members active in past 12 months",
  seasonal_engaged_imported: "Seasonal Edit: imported contacts with opens or clicks",
  seasonal_interest_pt: "Seasonal Edit: training clickers, no later purchase",
  seasonal_interest_classes: "Seasonal Edit: class clickers, no later purchase",
  seasonal_interest_spa: "Seasonal Edit: massage clickers, no later purchase",
  seasonal_interest_gifts: "Seasonal Edit: gift clickers, no later purchase",
  seasonal_engaged_this_year: "Seasonal Edit: members + non-members active this year (no imported list)",
  "event_interested:the-2027-blueprint": "The 2027 Blueprint: clicked or started reserving, no place yet",
};

async function pageAll(sb: any, table: string, cols: string, apply: (q: any) => any = (q) => q) {
  const out: any[] = [];
  for (let f = 0; ; f += 1000) {
    const { data, error } = await apply(sb.from(table).select(cols)).range(f, f + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function loadAudience(sb: any, key: string): Promise<Person[]> {
  const by = new Map<string, Person>();
  const add = (p: Person) => { const e = norm(p.email); if (e && !by.has(e)) by.set(e, { ...p, email: e }); };
  const members = await pageAll(sb, "members", "id, user_id, first_name, last_name, email, phone, status", (q) => q.in("status", ["active", "frozen"]));
  const memberByEmail = new Map(members.map((m: any) => [norm(m.email), m]));

  if (key === "all_accounts_and_contacts") {
    for (const audience of ["active_members", "non_members", "email_list_non_members"])
      for (const p of await loadAudience(sb, audience)) add(p);
  } else if (key === "seasonal_engaged_this_year") {
    // Members plus recently active non-member accounts; never the imported list (high bounce rate).
    for (const p of await loadAudience(sb, "active_members")) add(p);
    for (const p of await loadAudience(sb, "seasonal_recent_non_members")) add(p);
  } else if (key.startsWith("seasonal_")) {
    // Reuse the single staff activity source; the service role is permitted for timer execution.
    const { data: activity, error: activityError } = await sb.rpc("admin_person_activity");
    if (activityError) throw activityError;
    const cutoff = new Date(); cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
    const purchases = await pageAll(sb, "revenue_ledger", "stripe_customer_id,occurred_at,area,gross_cents,kind", q => q.eq("kind", "sale").gt("gross_cents", 0).gte("occurred_at", cutoff.toISOString()));
    const accounts = await pageAll(sb, "non_member_profiles", "user_id,email,stripe_customer_id", q => q.is("merged_into_user_id", null));
    const allMembers = await pageAll(sb, "members", "user_id,email,stripe_customer_id");
    const customers = new Map([...accounts, ...allMembers].filter(r => r.stripe_customer_id).map(r => [normalizeCampaignEmail(r.email ?? ""), r.stripe_customer_id]));
    const accountEmails = new Set(accounts.map(r => normalizeCampaignEmail(r.email ?? "")));
    const campaignRows = await pageAll(sb, "marketing_campaigns", "id,name", q => q.ilike("name", "%Seasonal Edit%"));
    const ids = campaignRows.map(r => r.id);
    const events: any[] = [];
    for (let i = 0; i < ids.length; i += 200) events.push(...await pageAll(sb, "marketing_email_events", "email,event,last_url,last_at", q => q.in("campaign_id", ids.slice(i, i + 200)).in("event", ["opened", "clicked"])));
    const engaged = new Set(events.map(e => normalizeCampaignEmail(e.email)));
    const interest = latestInterest(events);
    const imported = await pageAll(sb, "marketing_contacts", "email,first_name,last_name,phone", q => q.eq("opted_in_email", true).is("unsubscribed_at", null));
    if (key === "seasonal_engaged_imported") {
      for (const p of imported) {
        const email = normalizeCampaignEmail(p.email ?? "");
        if (engaged.has(email) && !accountEmails.has(email) && !memberByEmail.has(email)) add({ ...p, user_id: null, member_id: null });
      }
    } else {
      for (const p of activity ?? []) {
        const email = normalizeCampaignEmail(p.email ?? "");
        const customer = customers.get(email) ?? null;
        if (key === "seasonal_recent_non_members") {
          if (memberByEmail.has(email) || !accountEmails.has(email)) continue;
          const bought = purchases.some(r => customer && r.stripe_customer_id === customer);
          if (!recentlyActive(p, bought, Date.now())) continue;
        } else {
          const selected = interest.get(email);
          if (!selected || selected.category !== key.replace("seasonal_interest_", "") || purchasedAfterInterest(purchases, customer, selected.at)) continue;
        }
        add({ email, first_name: p.first_name, last_name: p.last_name, phone: p.phone, user_id: p.user_id, member_id: p.member_id });
      }
    }
  } else if (key.startsWith("hss_")) {
    const rows = await pageAll(sb, "higher_self_society_interest", "user_id, full_name, email, phone, joined_round_key");
    let keep: ((r: any) => boolean) = () => true;
    if (key !== "hss_roster") {
      const rs = await pageAll(sb, "society_meeting_rsvps", "user_id, response, event_id", (q) => q.eq("round_key", "round-1"));
      // Closing the RSVP box ("dismissed") is not an answer, so those people still count as no RSVP.
      const replied = new Set(rs.filter((r: any) => r.response !== "dismissed").map((r: any) => r.user_id));
      const yes = new Set(rs.filter((r: any) => r.response === "yes").map((r: any) => r.user_id));
      // "No RSVP" = Round 1 roster members only (not Round 2 sign-ups), minus anyone holding an event spot.
      const eventId = rs.find((r: any) => r.event_id)?.event_id;
      const spots = eventId ? await pageAll(sb, "event_tickets", "user_id", (q) => q.eq("event_id", eventId).eq("status", "paid")) : [];
      const spotUsers = new Set(spots.map((t: any) => t.user_id).filter(Boolean));
      const inRound1 = (r: any) => !r.joined_round_key || r.joined_round_key === "round-1";
      keep = key === "hss_no_rsvp"
        ? (r) => inRound1(r) && !(r.user_id && (replied.has(r.user_id) || spotUsers.has(r.user_id)))
        : (r) => !!r.user_id && yes.has(r.user_id);
    }
    for (const r of rows) {
      if (!keep(r)) continue;
      const m: any = memberByEmail.get(norm(r.email));
      const [first, ...rest] = String(r.full_name || "").trim().split(/\s+/);
      add({ email: r.email, first_name: first || m?.first_name || null, last_name: rest.join(" ") || m?.last_name || null,
        phone: r.phone || m?.phone || null, user_id: r.user_id || m?.user_id || null, member_id: m?.id ?? null });
    }
  } else if (/^event_interested:[a-z0-9-]+$/.test(key)) {
    // Clicked an email link or tapped a text link to the event page, or started reserving; never anyone with a paid place.
    const slug = key.split(":")[1];
    const { data: ev, error: evErr } = await sb.from("events").select("id").eq("slug", slug).maybeSingle();
    if (evErr || !ev) throw new Error("Could not find that event");
    const tickets = await pageAll(sb, "event_tickets", "status, user_id, buyer_email, attendee_email, buyer_first_name, buyer_last_name, buyer_phone", (q) => q.eq("event_id", ev.id));
    const clicks = await pageAll(sb, "marketing_email_events", "email", (q) => q.eq("event", "clicked").ilike("last_url", `%/events/${slug}%`));
    const taps = await pageAll(sb, "campaign_sms_links", "email", (q) => q.gt("clicks", 0).ilike("url", `%/events/${slug}%`));
    const accounts = await pageAll(sb, "non_member_profiles", "user_id, first_name, last_name, email, phone", (q) => q.is("merged_into_user_id", null));
    const contacts = await pageAll(sb, "marketing_contacts", "email, first_name, last_name, phone");
    const accountBy = new Map(accounts.map((r: any) => [norm(r.email), r]));
    const contactBy = new Map(contacts.map((r: any) => [norm(r.email), r]));
    const ticketBy = new Map(tickets.map((t: any) => [norm(t.buyer_email), t]));
    for (const e of interestedEmails(clicks, taps, tickets)) {
      const m: any = memberByEmail.get(e), a: any = accountBy.get(e), c: any = contactBy.get(e), t: any = ticketBy.get(e);
      add({ email: e, first_name: m?.first_name ?? a?.first_name ?? c?.first_name ?? t?.buyer_first_name ?? null,
        last_name: m?.last_name ?? a?.last_name ?? c?.last_name ?? t?.buyer_last_name ?? null,
        phone: m?.phone ?? a?.phone ?? c?.phone ?? t?.buyer_phone ?? null, user_id: m?.user_id ?? a?.user_id ?? t?.user_id ?? null, member_id: m?.id ?? null });
    }
  } else if (key === "active_members") {
    for (const m of members) add({ email: m.email, first_name: m.first_name, last_name: m.last_name, phone: m.phone, user_id: m.user_id, member_id: m.id });
  } else if (key === "active_only") {
    for (const m of members) if (m.status === "active") add({ email: m.email, first_name: m.first_name, last_name: m.last_name, phone: m.phone, user_id: m.user_id, member_id: m.id });
  } else if (key === "non_members") {
    const rows = await pageAll(sb, "non_member_profiles", "user_id, first_name, last_name, email, phone", (q) => q.is("merged_into_user_id", null));
    for (const r of rows) if (!memberByEmail.has(norm(r.email))) add({ ...r, member_id: null });
  } else if (key === "email_list_non_members") {
    // The imported/added email list, minus active or frozen members and minus anyone who has a
    // non-member account (those people are already covered by the "non_members" audience).
    const accounts = await pageAll(sb, "non_member_profiles", "email", (q) => q.is("merged_into_user_id", null));
    const accountEmails = new Set(accounts.map((r: any) => norm(r.email)));
    const rows = await pageAll(sb, "marketing_contacts", "email, first_name, last_name, phone", (q) => q.eq("opted_in_email", true).is("unsubscribed_at", null));
    for (const r of rows) {
      const e = norm(r.email);
      if (!e || memberByEmail.has(e) || accountEmails.has(e)) continue;
      add({ ...r, user_id: null, member_id: null });
    }
  } else if (key === "email_list") {
    const rows = await pageAll(sb, "marketing_contacts", "email, first_name, last_name, phone", (q) => q.eq("opted_in_email", true).is("unsubscribed_at", null));
    for (const r of rows) add({ ...r, user_id: null, member_id: null });
    for (const m of members) add({ email: m.email, first_name: m.first_name, last_name: m.last_name, phone: m.phone, user_id: m.user_id, member_id: m.id });
  } else {
    throw new Error("Unknown audience");
  }
  // Fill phones from profiles for account holders.
  const need = [...by.values()].filter((p) => !p.phone && p.user_id).map((p) => p.user_id!);
  const phones = new Map<string, string>();
  for (let i = 0; i < need.length; i += 300) {
    const { data } = await sb.from("profiles").select("user_id, phone").in("user_id", need.slice(i, i + 300));
    for (const p of data ?? []) if (p.phone) phones.set(p.user_id, p.phone);
  }
  return [...by.values()].map((p) => ({ ...p, phone: p.phone || (p.user_id ? phones.get(p.user_id) ?? null : null) }));
}

async function sendSms(url: string, key: string, phone: string, userId: string | null, idem: string, text: string, media?: string | null) {
  const r = await fetch(`${url}/functions/v1/send-sms`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ templateKey: "admin-custom", idempotencyKey: idem, to: userId ? { userId, phone } : { phone },
      variables: { customBody: text }, metadata: { campaign: idem.split(":")[0] }, ...(media ? { mediaUrls: [media] } : {}) }),
  });
  const d = await r.json().catch(() => ({}));
  const blocked = d?.error === "no_consent" || d?.error === "blocked";
  return { ok: r.ok && d?.success !== false && !d?.error, blocked, error: d?.error };
}

/** Reasons a campaign's texts may not go out: >1 link, or a big/imported list as the first promo after a quiet spell. */
async function smsSendBlock(sb: any, c: any): Promise<string | null> {
  const linkIssue = smsBlockingIssues(c.sms_body)[0];
  if (linkIssue) return linkIssue;
  const { count } = await sb.from("sms_messages").select("id", { count: "exact", head: true })
    .like("idempotency_key", "mkt-%").not("idempotency_key", "like", "mkt-test-%").eq("status", "delivered")
    .gte("created_at", new Date(Date.now() - 14 * 86_400_000).toISOString());
  if ((count ?? 0) === 0 && /^(email_list|email_list_non_members|seasonal_engaged_imported)$/.test(String(c.audience_key)))
    return "The first promo text after a quiet spell must go to members and recent clients only, not the imported list. Choose a smaller audience for texts.";
  return null;
}

const smsWithStop = (t: string) => /reply stop/i.test(t) ? t : `${t.trim()} Reply STOP to opt out.`;

// Big lists are sent in time-limited rounds: each round stops before the function's time
// limit and hands the rest to a fresh round. Everyone already handled is skipped, so a
// round never emails or texts the same person twice.
const ROUND_MS = 110_000;
const MAX_ROUNDS = 60;
const MAX_SMS_ROUNDS = 400; // texts go out slowly (see smsPromoRules), so they need more rounds
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isRateLimited = (err: any) => !!err && (err.statusCode === 429 || err.name === "rate_limit_exceeded" || /rate limit|too many requests/i.test(String(err.message ?? "")));

async function startNextRound(id: string) {
  const token = await currentInternalToken();
  if (!token) throw new Error("Internal token unavailable");
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/campaign-studio`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-internal-token": token },
    body: JSON.stringify({ action: "continue_campaign", id }),
  });
  if (!r.ok) throw new Error(`Next round did not start (${r.status})`);
}

/** An owner-supplied finished email is sent as given; it must carry its own working unsubscribe spot. */
export function campaignEmailHtml(c: any, firstName: string | null): string {
  const own = typeof c.custom_html === "string" ? c.custom_html.trim() : "";
  if (!own) return renderCampaignHtml(c.blocks, { firstName, preheader: c.preheader });
  if (!own.includes(UNSUB_PLACEHOLDER)) throw new Error("This email has no unsubscribe link, so it cannot be sent");
  return own;
}

/** Marks a campaign as sending only if it is still in `from` status; false if someone else got it first. */
async function claimCampaign(sb: any, id: string, from: string[]) {
  const { data } = await sb.from("marketing_campaigns").update({ status: "sending", last_error: null }).eq("id", id).in("status", from).select("id");
  return (data?.length ?? 0) > 0;
}

async function runCampaign(sb: any, c: any, triggeredBy: string | null) {
  const url = Deno.env.get("SUPABASE_URL")!, key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const deadline = Date.now() + ROUND_MS;
  const round = (Number(c.stats?.round) || 0) + 1;
  let more = false;
  let people = await loadAudience(sb, c.audience_key);
  const excludeSlug = excludedEventSlug(c.event_tag);
  let reservationDeadline: string | null = null;
  if (excludeSlug) {
    const { data: event, error } = await sb.from("events").select("id,signup_closes_at").eq("slug", excludeSlug).single();
    if (error || !event) throw new Error("Could not verify the event before excluding paid reservations");
    reservationDeadline = event.signup_closes_at;
    const tickets = await pageAll(sb, "event_tickets", "user_id,buyer_email,attendee_email", q => q.eq("event_id", event.id).eq("status", "paid"));
    people = withoutPaidEventPeople(people, tickets);
  }
  const emailType = `campaign_${c.id}`;
  const stats: any = { audience: people.length, round, email: { sent: 0, skipped: 0, failed: 0 }, sms: { sent: 0, skipped: 0, failed: 0 } };
  try {
    if (c.send_email) {
      const resendKey = Deno.env.get("RESEND_API_KEY");
      if (!resendKey) throw new Error("Email service is not configured");
      const resend = new Resend(resendKey);
      const suppressed = await loadSuppressedEmails(sb);
      const prior = await pageAll(sb, "email_audit_log", "recipient_email, status", (q) => q.eq("email_type", emailType));
      const done = new Set(prior.filter((r: any) => r.status === "sent").map((r: any) => norm(r.recipient_email)));
      const failedBefore = new Set(prior.filter((r: any) => r.status === "failed").map((r: any) => norm(r.recipient_email)));
      for (const p of people) {
        if (eventReservationsClosed(reservationDeadline)) { stats.stopped_reason = "Reservation deadline reached"; break; }
        if (done.has(p.email)) { stats.email.sent++; continue; }
        if (suppressed.has(p.email)) { stats.email.skipped++; continue; }
        if (failedBefore.has(p.email)) { stats.email.failed++; continue; }
        if (Date.now() > deadline) { more = true; break; }
        let err: any = null;
        let providerId: string | null = null;
        try {
          for (let attempt = 0; attempt < 4; attempt++) {
            // Tracked links + open image, then the unsubscribe footer (left untracked), plus a plain-text twin.
            const html = await withMarketingFooter(await addCampaignTracking(campaignEmailHtml(c, p.first_name), c.id, p.email), p.email);
            const resp = await resend.emails.send({ from: FROM, to: [p.email], subject: c.subject, html, text: htmlToText(html),
              reply_to: "admin@stormwellnessclub.com", headers: await marketingHeaders(p.email) } as any);
            err = (resp as any)?.error ?? null;
            providerId = (resp as any)?.data?.id ?? null;
            if (!isRateLimited(err)) break;
            await sleep(1500 * (attempt + 1));
          }
        } catch (e) { err = { message: String((e as Error)?.message ?? e) }; }
        const msg = err ? String(err.message ?? "Send failed") : null;
        await sb.from("email_audit_log").insert({ recipient_email: p.email, recipient_name: [p.first_name, p.last_name].filter(Boolean).join(" ") || null,
          email_type: emailType, trigger_source: "campaign_studio", triggered_by: triggeredBy, member_id: p.member_id,
          subject: c.subject, status: msg ? "failed" : "sent", error_message: msg, provider_message_id: providerId });
        if (msg) stats.email.failed++; else stats.email.sent++;
        await sleep(550);
      }
    }
    if (c.send_sms && c.sms_body && !more) {
      const textPeople = includesActiveMemberTexts(c.event_tag)
        ? withActiveMemberTexts(people, await loadAudience(sb, "active_only"))
        : people;
      stats.sms.audience = textPeople.length;
      // Numbers this campaign already handled (sent, failed, or blocked for no consent) are not tried again.
      const handled = new Map<string, string>();
      for (const r of await pageAll(sb, "sms_messages", "idempotency_key, status", (q) => q.like("idempotency_key", `mkt-${c.id}:%`)))
        handled.set(String(r.idempotency_key).split(":")[1], String(r.status));
      const seen = new Set<string>();
      const text = smsWithStop(`Storm Wellness Club: ${c.sms_body.replace(/^storm wellness club:\s*/i, "")}`);
      // Short links only once the published site can open them (go-ready.txt ships with the /go page).
      const goReady = await fetch("https://stormwellnessclub.com/go-ready.txt", { signal: AbortSignal.timeout(5000) })
        .then(async (r) => r.ok && (await r.text()).trim() === "ok").catch(() => false);
      const clubUrl = clubLinkIn(text);
      for (const p of textPeople) {
        const ph = digits(p.phone);
        if (ph.length !== 10 || seen.has(ph)) { stats.sms.skipped++; continue; }
        seen.add(ph);
        const prev = handled.get(ph);
        if (prev) {
          if (prev === "failed" || prev === "undelivered") stats.sms.failed++;
          else if (prev === "blocked_no_consent") stats.sms.skipped++;
          else stats.sms.sent++;
          continue;
        }
        if (Date.now() > deadline) { more = true; break; }
        await sleep(PROMO_SMS_GAP_MS);
        if (eventReservationsClosed(reservationDeadline)) { stats.stopped_reason = "Reservation deadline reached"; break; }
        // Personal short link so a tap is recorded; if that can't be set up the text goes out as written.
        let personal = text;
        if (clubUrl) {
          try {
            const { data: link } = await sb.from("campaign_sms_links")
              .upsert({ campaign_id: c.id, phone: ph, user_id: p.user_id, email: p.email, url: clubUrl }, { onConflict: "campaign_id,phone" })
              .select("code").single();
            if (link?.code) personal = withPersonalLink(text, clubUrl, link.code, goReady ? undefined : `${url}/functions/v1/campaign-track`);
          } catch (e) { console.error("[campaign-studio] text link", (e as Error).message); }
        }
        const r = await sendSms(url, key, ph, p.user_id, `mkt-${c.id}:${ph}`, personal, c.sms_image_url);
        if (r.ok) stats.sms.sent++; else if (r.blocked) stats.sms.skipped++; else stats.sms.failed++;
      }
    }
    if (more) {
      if (round >= (c.send_sms ? MAX_SMS_ROUNDS : MAX_ROUNDS)) throw new Error("Stopped after too many rounds. Press Send to finish the rest; nobody gets it twice.");
      await sb.from("marketing_campaigns").update({ stats: { ...stats, in_progress: true } }).eq("id", c.id);
      try { await startNextRound(c.id); }
      catch (e) { throw new Error(`Paused partway (${(e as Error).message}). Press Send to finish the rest; nobody gets it twice.`); }
      return { ...stats, in_progress: true };
    }
    await sb.from("marketing_campaigns").update({ status: "sent", sent_at: new Date().toISOString(), stats }).eq("id", c.id);
    return stats;
  } catch (e) {
    await sb.from("marketing_campaigns").update({ status: "failed", stats, last_error: String((e as Error).message) }).eq("id", c.id);
    throw e;
  }
}

const BRAND_RULES = `You write marketing for Storm Wellness Club, a premium training, recovery and spa club in Livonia, Michigan (serving Livonia, Northville, Plymouth, Dearborn, Novi, Canton, Farmington Hills).
Voice: confident, restrained, editorial, human, concise. Premium through precision, not adjectives. Always write "Storm Wellness Club" in full. Anchor line: "Built with intention. Guided by science."
Never use: the word "free", "buy tickets", sanctuary, "your body called", "you deserve this", "unleash your potential", generic wellness slogans, emojis, more than one exclamation point, aggressive sales language, gendered defaults, founder first-person, medical claims.
The reading circle is always called "Higher Self Society", never "book club".
Only Reformer and aerobics/studio classes are launched; never present cycling or yoga as available. Grip socks are required for classes.
Address readers warmly; you may use {first_name}. Sign-off is added automatically, don't write one. Texts: under 300 characters, plain, no emojis, include one link if provided.`;

const DRAFT_SCHEMA = {
  type: "object", additionalProperties: false,
  required: ["name", "subject_options", "preheader", "eyebrow", "heading", "body", "button_label", "sms"],
  properties: {
    name: { type: "string" }, subject_options: { type: "array", items: { type: "string" } }, preheader: { type: "string" },
    eyebrow: { type: "string" }, heading: { type: "string" }, body: { type: "string", description: "Paragraphs separated by blank lines" },
    button_label: { type: "string" }, sms: { type: "string" },
  },
};

async function aiDraft(goal: string, current: string) {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) throw new Error("AI is not configured");
  const resp = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey, Authorization: `Bearer ${apiKey}`, "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: "openai/gpt-6-astra", stream: true, store: false, reasoning: { effort: "low" },
      instructions: BRAND_RULES,
      input: [{ role: "user", content: `Campaign goal: ${goal}\n${current ? `Current draft to improve:\n${current}\n` : ""}Write one email (3 subject line options) and a matching text message.` }],
      text: { format: { type: "json_schema", name: "campaign_draft", strict: true, schema: DRAFT_SCHEMA } },
    }),
  });
  if (!resp.ok || !resp.body) {
    const t = await resp.text().catch(() => "");
    const msg = resp.status === 402 ? "AI credits have run out. Add credits in Settings, then try again." :
      resp.status === 429 ? "AI is busy right now. Try again in a minute." : `AI request failed (${resp.status}) ${t.slice(0, 200)}`;
    const e = new Error(msg); (e as any).status = resp.status; throw e;
  }
  const reader = resp.body.getReader(); const dec = new TextDecoder();
  let buf = "", out = "";
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const d = line.slice(5).trim(); if (!d || d === "[DONE]") continue;
      try { const ev = JSON.parse(d); if (ev.type === "response.output_text.delta") out += ev.delta ?? ""; } catch { /* skip */ }
    }
  }
  if (!out) throw new Error("The AI didn't return a draft. Try describing the goal differently.");
  return JSON.parse(out);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  try {
    const presented = presentedInternalToken(req);
    if (presented) {
      if (!(await isValidInternalToken(presented)) || !["run_scheduled", "continue_campaign", "review_tick"].includes(body.action)) return json({ error: "Forbidden" }, 403);
      if (body.action === "review_tick") return json(await runGoogleReviewTick(sb));
      const { data: c } = await sb.from("marketing_campaigns").select("*").eq("id", body.id).maybeSingle();
      if (!c) return json({ ok: false, skipped: "not found" });
      if (body.action === "run_scheduled") {
        if (c.status !== "scheduled") return json({ ok: false, skipped: "not scheduled" });
        const smsBlock = c.send_sms && c.sms_body ? await smsSendBlock(sb, c) : null;
        if (smsBlock) {
          await sb.from("marketing_campaigns").update({ status: "failed", last_error: smsBlock }).eq("id", c.id).eq("status", "scheduled");
          return json({ ok: false, skipped: smsBlock });
        }
        if (!(await claimCampaign(sb, c.id, ["scheduled"]))) return json({ ok: false, skipped: "not scheduled" });
        c.stats = null; // a fresh send starts at round 1
      } else if (c.status !== "sending") return json({ ok: false, skipped: "not sending" });
      // Answer right away; the round keeps running in the background.
      const work = runCampaign(sb, c, null).catch((e) => console.error("campaign-studio round", e));
      // @ts-ignore EdgeRuntime is provided by the runtime
      if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(work); else await work;
      return json({ ok: true, started: true }, 202);
    }

    const gate = await requireStaff(req, ["super_admin", "admin", "manager"]);
    if (!gate.ok) return gate.response;
    const uid = gate.userId === "service_role" ? null : gate.userId;

    switch (body.action) {
      case "google_reviews": return json(await readGoogleReviews());
      case "prepare_seasonal_week": {
        const existing = await pageAll(sb, "marketing_campaigns", "name", q => q.like("name", `${SEASONAL_WEEK_PREFIX}%`));
        const names = new Set(existing.map(c => c.name));
        const drafts = seasonalWeekDrafts().filter(c => !names.has(c.name)).map(c => ({ ...c, created_by: uid }));
        if (drafts.length) {
          const { error } = await sb.from("marketing_campaigns").insert(drafts);
          if (error) throw error;
        }
        return json({ ok: true, created: drafts.length, total: seasonalWeekDrafts().length });
      }
      case "review_people": {
        const search = String(body.search ?? "").trim().replace(/[%_,()]/g, "").slice(0, 100);
        if (search.length < 2) return json({ ok: true, people: [] });
        const { data, error } = await sb.from("profiles").select("user_id,first_name,last_name,email,phone").or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%`).limit(30);
        if (error) throw error;
        return json({ ok: true, people: data });
      }
      case "audiences": {
        const out: any[] = [];
        for (const [k, label] of Object.entries(AUDIENCES)) {
          const people = await loadAudience(sb, k);
          out.push({ key: k, label, count: people.length, withPhone: people.filter((p) => digits(p.phone).length === 10).length });
        }
        return json({ ok: true, audiences: out });
      }
      case "preview": {
        const blocks: Block[] = Array.isArray(body.blocks) ? body.blocks : [];
        const issues = [...brandIssues(`${body.subject ?? ""}\n${body.preheader ?? ""}\n${blocksText(blocks)}\n${body.sms ?? ""}`),
          ...(body.sms ? [...smsBlockingIssues(body.sms), ...smsWordingWarnings(body.sms)] : [])];
        return json({ ok: true, html: renderCampaignHtml(blocks, { firstName: "Jane", preheader: body.preheader }), issues });
      }
      case "test_email": {
        const email = norm(body.email);
        if (!(await isAllowedTestRecipient(req, email))) return json({ ok: false, error: "Tests can only go to club addresses or your own email" });
        const resendKey = Deno.env.get("RESEND_API_KEY"); if (!resendKey) return json({ ok: false, error: "Email service is not configured" });
        const testHtml = await withMarketingFooter(renderCampaignHtml(body.blocks ?? [], { firstName: "Team", preheader: body.preheader }), email);
        const resp = await new Resend(resendKey).emails.send({ from: FROM, to: [email], subject: `[TEST] ${body.subject || "Campaign"}`,
          html: testHtml, text: htmlToText(testHtml),
          reply_to: "admin@stormwellnessclub.com", headers: await marketingHeaders(email) } as any);
        const err = (resp as any)?.error?.message ?? null;
        await sb.from("email_audit_log").insert({ recipient_email: email, email_type: "campaign_test", trigger_source: "campaign_studio",
          triggered_by: uid, subject: `[TEST] ${body.subject ?? ""}`, status: err ? "failed" : "sent", error_message: err });
        return json(err ? { ok: false, error: err } : { ok: true });
      }
      case "test_sms": {
        const ph = digits(body.phone);
        if (ph.length !== 10) return json({ ok: false, error: "Enter a 10-digit phone number" });
        if (!(await isAllowedTestPhone(req, ph))) return json({ ok: false, error: "Test texts can only go to the phone number saved on your own account" });
        const text = smsWithStop(`Storm Wellness Club: ${String(body.sms ?? "").replace(/^storm wellness club:\s*/i, "")}`);
        const r = await sendSms(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, ph, null, `mkt-test-${Date.now()}:${ph}`, text, body.image ?? null);
        return json(r.ok ? { ok: true } : { ok: false, error: r.blocked ? "That number hasn't agreed to texts from the club" : (r.error || "Text not sent") });
      }
      case "send": {
        const { data: c } = await sb.from("marketing_campaigns").select("*").eq("id", body.id).maybeSingle();
        if (!c) return json({ ok: false, error: "Campaign not found" });
        if (c.status === "sent" || c.status === "sending") return json({ ok: false, error: "This campaign was already sent" });
        if (!c.subject && c.send_email) return json({ ok: false, error: "Add a subject first" });
        if (c.status === "scheduled") return json({ ok: false, error: "This campaign is scheduled. Stop the schedule first to send it now." });
        const smsBlock = c.send_sms && c.sms_body ? await smsSendBlock(sb, c) : null;
        if (smsBlock) return json({ ok: false, error: smsBlock });
        if (!(await claimCampaign(sb, c.id, ["draft", "failed"]))) return json({ ok: false, error: "This campaign is already sending" });
        c.stats = null;
        return json({ ok: true, stats: await runCampaign(sb, c, uid) });
      }
      case "ai_draft": {
        const goal = String(body.goal ?? "").trim().slice(0, 1500);
        if (!goal) return json({ ok: false, error: "Describe what this campaign is for" });
        return json({ ok: true, draft: await aiDraft(goal, String(body.current ?? "").slice(0, 4000)) });
      }
      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    console.error("campaign-studio", e);
    return json({ ok: false, error: String((e as Error).message ?? e) });
  }
});
