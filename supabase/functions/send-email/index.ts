import { spaCancellationExempt, SPA_CANCELLATION_NOTICE } from '../_shared/spaCancellationPolicy.ts';
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { spaArrivalNote } from "../_shared/spaArrival.ts";
import { intakeCopy, preparationHtml } from "../_shared/spaPreparationEmail.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { likeLiteral, publicConfirmationDecision } from "../_shared/applicationCustomer.ts";
import { isValidInternalToken, presentedInternalToken } from "../_shared/internalTaskToken.ts";
import { withMarketingFooter, marketingHeaders, isSuppressed } from "../_shared/marketingEmail.ts";
import { renewalReminderCopy, cardExpiringCopy } from "../_shared/renewalEmailCopy.ts";
import { formatLongDate } from "../_shared/renewalReminders.ts";
import { sponsoredEndingCopy } from "../_shared/sponsoredEndingCopy.ts";
import { attachmentPreview, validatePdfAttachments, validateScheduledSend, sendPdfEmail } from "./pdfAttachments.ts";
import { z } from "npm:zod@3.25.76";
import { AFTER_HOURS_REPLY } from "../_shared/supportHours.ts";
import { memberWelcomePreview } from "./memberWelcomePreview.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-internal-token, x-internal-task-token, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Types that can be safely invoked without authentication (e.g., from the public
// application submission flow). All other types require a valid JWT or service-role key.
const PUBLIC_EMAIL_TYPES = new Set<string>([
  'application_submitted',
]);



// Staff may only email people the club already has on record. These types are the
// exception because they invite someone new (a new team member or a referred friend).
const STAFF_NEW_RECIPIENT_TYPES = new Set<string>(['staff_invite', 'referral_invite']);

/** True when the address belongs to a member, client, applicant, guest, gift recipient or event client on record. */
async function isKnownClubContact(admin: ReturnType<typeof createClient>, email: string): Promise<boolean> {
  const e = email.trim().toLowerCase();
  if (!e || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(e)) return false;
  if (e.endsWith('@stormwellnessclub.com')) return true;
  const pattern = e.replace(/[\\%_]/g, (c) => `\\${c}`);
  const checks: Array<[string, string]> = [
    ['profiles', 'email'], ['members', 'email'], ['non_member_profiles', 'email'],
    ['membership_applications', 'email'], ['marketing_contacts', 'email'], ['guest_passes', 'guest_email'],
    ['gift_cards', 'recipient_email'], ['gift_cards', 'purchaser_email'], ['member_referrals', 'referred_email'],
    ['private_event_requests', 'email'], ['event_financials', 'client_email'],
    ['spa_appointments', 'guest_email'], ['spa_guest_checkouts', 'guest_email'],
  ];
  const results = await Promise.all(checks.map(([table, col]) =>
    admin.from(table).select(col).ilike(col, pattern).limit(1).then((r: any) => !r.error && (r.data?.length ?? 0) > 0, () => false)));
  return results.some(Boolean);
}

async function authorizeRequest(req: Request, type: string, to?: string, preview = false): Promise<{ ok: true; publicCaller?: boolean; quiet?: boolean } | { ok: false; status: number; error: string }> {
  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

  // Allow service-role key (used by other edge functions calling send-email).
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (token && serviceRoleKey && token === serviceRoleKey) {
    return { ok: true };
  }
  // Allow trusted internal jobs presenting the internal task token (vault-held).
  const presented = presentedInternalToken(req);
  if (presented && await isValidInternalToken(presented)) {
    return { ok: true };
  }

  // The Executive Assistant invitation is sent only by the founder-invite function, never from a staff sign-in.
  if (type === 'executive_invitation') return { ok: false, status: 403, error: 'This invitation is sent from Team Access.' };

  // Public email types are allowed without auth, but only to an address that
  // just submitted an application (prevents using our domain to mail anyone).
  if (PUBLIC_EMAIL_TYPES.has(type)) {
    const email = String(to || '').trim().toLowerCase();
    if (!email) return { ok: false, status: 400, error: 'Recipient required' };
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const [{ data: apps }, { data: sent }] = await Promise.all([
      admin.from('membership_applications').select('id').ilike('email', likeLiteral(email)).gte('created_at', since).limit(1),
      admin.from('email_audit_log').select('id').eq('email_type', type).ilike('recipient_email', likeLiteral(email)).gte('created_at', since).limit(1),
    ]);
    // Same answer whether or not this address applied, and one confirmation per application:
    // the caller can neither learn who applied nor make the email send again.
    const decision = publicConfirmationDecision(!!apps?.length, !!sent?.length);
    return { ok: true, publicCaller: true, quiet: preview || decision === 'quiet' };
  }

  // All other email types require a STAFF JWT. A plain authenticated member
  // must not be able to send official templates (approvals, dunning, etc.)
  // through this function — that would enable phishing via our domain.
  if (!token) {
    return { ok: false, status: 401, error: 'Unauthorized' };
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, serviceKey);
    // Verify the caller's JWT with the service client (works with both legacy
    // HS256 secrets and the new asymmetric signing keys).
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data?.user) {
      console.warn('send-email auth: token verification failed', error?.message);
      return { ok: false, status: 401, error: 'Session expired — please sign in again and retry.' };
    }
    const { data: roles } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', data.user.id);
    const STAFF_ROLES = new Set([
      'super_admin', 'admin', 'manager', 'front_desk',
      'cafe_staff', 'childcare_staff', 'spa_staff', 'class_instructor',
    ]);
    const isStaff = (roles ?? []).some((r: any) => STAFF_ROLES.has(r.role));
    if (!isStaff) {
      console.warn('send-email auth: no staff role for user', data.user.id);
      return { ok: false, status: 403, error: 'Staff role required' };
    }
    // Staff sends must go to someone the club already has on record, so a staff
    // sign-in cannot be used to mail arbitrary outside addresses from club senders.
    // Previews render only and never send, so they need no recipient check.
    if (!preview && (typeof to !== 'string' || !to.trim())) {
      return { ok: false, status: 400, error: 'Recipient required' };
    }
    if (!preview && !STAFF_NEW_RECIPIENT_TYPES.has(type) && !(await isKnownClubContact(admin, String(to ?? '')))) {
      console.warn('send-email auth: recipient not on record for type', type);
      return { ok: false, status: 403, error: 'This address is not on record as a member, client, applicant or guest.' };
    }
    return { ok: true };
  } catch (e) {
    console.warn('send-email auth: unexpected error', String(e));
    return { ok: false, status: 401, error: 'Unauthorized' };
  }
}


interface EmailRequest {
  type: 'member_welcome_preview' | 'gift_card_sent_confirmation' | 'application_submitted' | 'approval_with_deadline' | 'approval_letter' | 'approval_letter_personalized' | 'application_rejected' | 'booking_confirmation' | 'booking_cancellation' | 'class_cancelled_by_admin' | 'waiver_reminder' | 'class_reminder' | 'waitlist_notification' | 'waitlist_claim_confirmation' | 'waitlist_joined' | 'spa_appointment_confirmation' | 'spa_appointment_reminder' | 'spa_appointment_cancellation' | 'activation_reminder_day3' | 'activation_reminder_day5' | 'membership_activated' | 'payment_update_request' | 'charge_confirmation' | 'pos_charge_receipt' | 'spa_receipt' | 'pos_charge_failed' | 'application_approved_locked_date' | 'add_card_for_dues' | 'staff_reply' | 'payment_failed' | 'activation_payment_failed' | 'application_card_declined' | 'freeze_completed' | 'freeze_request_rejected' | 'freeze_payment_request' | 'annual_fee_payment_request' | 'annual_fee_final_notice' | 'setup_instructions' | 'member_activation_setup' | 'pwa_reinstall_instructions' | 'phase_one_setup' | 'waiver_reminder_email' | 'admin_payment_failed_alert' | 'membership_scheduled' | 'membership_cancelled' | 'application_cancelled' | 'incomplete_membership_cancelled' | 'guest_pass_promo' | 'guest_pass_credit_granted' | 'guest_visit_feedback' | 'guest_pass_purchase_confirmation' | 'guest_pass_invite' | 'soft_launch_hours' | 'staff_invite' | 'team_login_ready' | 'account_activation_invite' | 'payment_link_welcome' | 'referral_invite' | 'referral_notification' | 'spa_review_request' | 'dunning_day_0' | 'dunning_day_1' | 'dunning_day_3' | 'dunning_day_5' | 'dunning_day_7' | 'dunning_recovered' | 'upcoming_payment_reminder' | 'renewal_monthly_dues_3day' | 'renewal_annual_dues_14day' | 'renewal_annual_fee_14day' | 'renewal_annual_fee_3day' | 'past_due_formal_notice' | 'card_expiring' | 'class_booking_moved' | 'spa_setup_reminder' | 'spa_hold_alert' | 'membership_documents' | 'membership_invitation' | 'executive_invitation' | 'sponsored_membership_ending';
  to: string;
  data: Record<string, any>;
}

import { membershipInvitationCopy } from "../_shared/membershipInvitationCopy.ts";
import { addCampaignTracking } from "../_shared/campaignTracking.ts";

const BASE_URL = Deno.env.get('APP_BASE_URL') ?? 'https://stormwellnessclub.com';

// Email template styling - Brand colors: Smoked Umber #1C170F, Limestone Haze #DEDACE, Still Sand #C1B19C, Golden Dune #F0DFC4, Gold Accent #B8A068
const emailStyles = {
  container: 'font-family: Georgia, "Times New Roman", Times, serif; max-width: 600px; margin: 0 auto; padding: 0;',
  header: 'background: #DEDACE; padding: 40px 30px; text-align: center;',
  content: 'background: #ffffff; padding: 30px; border-left: 1px solid #C1B19C; border-right: 1px solid #C1B19C;',
  footer: 'background: #1C170F; padding: 25px; text-align: center; color: #DEDACE;',
  button: 'display: inline-block; background: #1C170F; color: #DEDACE; padding: 14px 32px; text-decoration: none; border-radius: 4px; font-weight: 600; font-family: Georgia, serif; letter-spacing: 0.5px; margin: 10px 5px;',
  buttonSecondary: 'display: inline-block; background: #C1B19C; color: #1C170F; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: 500; font-family: Georgia, serif; margin: 10px 5px;',
  link: 'color: #6C5D3E; text-decoration: underline;',
  muted: 'color: #88766B; font-size: 14px; font-family: Georgia, serif;',
  heading: 'color: #1C170F; margin-top: 0; font-family: Georgia, serif; font-weight: 500;',
  // Brand accent boxes
  infoBox: 'background: #F0DFC4; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;',
  warningBox: 'background: #F0DFC4; border: 2px solid #B8A068; border-radius: 8px; padding: 20px; margin: 25px 0;',
  successBox: 'background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 20px 0;',
};

const getEmailHeader = () => `
  <div style="${emailStyles.header}">
    <img src="${BASE_URL}/storm-logo-gold.png" alt="Storm Wellness Club" height="80" style="display: block; margin: 0 auto;" />
  </div>
  <div style="height: 4px; background: linear-gradient(90deg, #B8A068, #C1B19C, #B8A068);"></div>
`;

const getEmailFooter = () => `
  <div style="height: 1px; background: #C1B19C;"></div>
  <div style="${emailStyles.footer}">
    <p style="color: #B8A068; font-size: 14px; margin: 0 0 15px 0; font-family: Georgia, serif;">
      Have questions? Visit your member portal
    </p>
    <p style="margin: 0 0 15px 0;">
      <a href="${BASE_URL}/member/support" style="color: #DEDACE; text-decoration: none; margin: 0 10px;">Contact Support</a> · 
      <a href="${BASE_URL}/member/bookings" style="color: #DEDACE; text-decoration: none; margin: 0 10px;">Manage Bookings</a>
    </p>
    <p style="color: #88766B; font-size: 12px; margin: 15px 0 0 0; font-family: Georgia, serif;">
      Storm Wellness Club · <a href="${BASE_URL}" style="color: #88766B;">stormwellnessclub.com</a>
    </p>
  </div>
`;

// Minimal footer for receipts/applicant emails - no portal links
const getReceiptFooter = () => `
  <div style="${emailStyles.footer}">
    <p style="${emailStyles.muted}">
      Questions about this charge? Reply to this email or contact us.
    </p>
    <p style="${emailStyles.muted}">
      Storm Wellness Club
    </p>
  </div>
`;

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  
  if (!resendApiKey) {
    console.error("RESEND_API_KEY is not configured");
    return new Response(
      JSON.stringify({ error: "Email service not configured" }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }

  const resend = new Resend(resendApiKey);

  try {
    const { type, to, data, preview, attachments: inputAttachments, scheduledAt: inputScheduledAt, idempotencyKey }: EmailRequest & { preview?: boolean; attachments?: unknown; scheduledAt?: unknown; idempotencyKey?: unknown } = await req.json();

    // Authorize: require service-role key or valid JWT, except for whitelisted public types
    const authz = await authorizeRequest(req, type, to, preview === true);
    if (!authz.ok) {
      console.warn(`Unauthorized send-email request for type: ${type}`);
      return new Response(
        JSON.stringify({ error: authz.error }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: authz.status }
      );
    }

    let attachments;
    let scheduledAt;
    try {
      attachments = validatePdfAttachments(inputAttachments, !authz.publicCaller);
      scheduledAt = validateScheduledSend(inputScheduledAt, idempotencyKey);
      if (scheduledAt && (authz.publicCaller || type !== 'membership_documents')) throw new Error('Scheduling is supported only for staff membership-document emails.');
      if (attachments.length && !idempotencyKey) throw new Error('PDF emails require an idempotency key.');
      if (type === 'membership_documents' && !attachments.length) throw new Error('Membership document emails require a PDF attachment.');
    } catch (error) {
      return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Invalid attachment request' }),
        { status: authz.publicCaller ? 403 : 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const publicOk = { success: true };
    if (authz.publicCaller && authz.quiet) {
      return new Response(JSON.stringify(publicOk), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
    }

    // One approval letter per application: skip repeats within 10 minutes (double taps, two staff).
    if (type === 'approval_letter_personalized' && !preview && to) {
      try {
        const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
        const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
        const { data: recent } = await admin.from('email_audit_log').select('id')
          .eq('email_type', 'approval_letter_personalized').ilike('recipient_email', String(to).trim())
          .gte('created_at', since).limit(1);
        if (recent && recent.length) {
          return new Response(JSON.stringify({ success: true, skipped: 'duplicate' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
        }
      } catch (dupErr) { console.warn('Approval duplicate check failed:', dupErr); }
    }

    // Unauthenticated callers supply plain text only: escape every string field.
    if (PUBLIC_EMAIL_TYPES.has(type) && data && typeof data === 'object') {
      const esc = (v: unknown) => String(v ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;').slice(0, 200);
      for (const k of Object.keys(data)) {
        if (typeof (data as any)[k] === 'string') (data as any)[k] = esc((data as any)[k]);
      }
    }

    // Gift-card emails carry buyer-typed text: escape those fields as plain text.
    if ((type as string) === 'gift_card_delivery' && data && typeof data === 'object') {
      const escT = (v: unknown) => String(v ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;').slice(0, 1000);
      for (const k of ['customMessage', 'senderName', 'recipientName', 'name', 'serviceLabel', 'code']) {
        if (typeof (data as any)[k] === 'string') (data as any)[k] = escT((data as any)[k]);
      }
    }

    const maskedTo = String(to ?? '').replace(/^(.).*(@.*)$/, '$1***$2');
    console.log(`Processing email type: ${type} for: ${maskedTo}`);

    let subject = '';
    let html = '';

    switch (type) {
      case 'member_welcome_preview': {
        try {
          if (idempotencyKey !== 'owner-member-welcome-preview-2026-12-27') throw new Error('The approved welcome preview send key is required.');
          const sample = memberWelcomePreview(to, data?.images);
          subject = sample.subject;
          html = sample.html;
        } catch (error) {
          return new Response(JSON.stringify({ error: (error as Error).message }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        break;
      }
      case 'membership_invitation': {
        // Wording approved by the owner; the link is always the club's own application page.
        const parsed = z.object({
          firstName: z.string().trim().min(1).max(80),
          inviteToken: z.string().uuid(),
          reminder: z.boolean().optional(),
        }).safeParse(data);
        if (!parsed.success) return new Response(JSON.stringify({ error: 'An invitation needs a first name and a private link.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        const invite = membershipInvitationCopy(parsed.data.reminder === true);
        const firstName = parsed.data.firstName.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const link = `https://stormwellnessclub.com/apply?invite=${parsed.data.inviteToken.toLowerCase()}`;
        subject = invite.subject;
        data.replyTo = 'admin@stormwellnessclub.com';
        html = `<div style="${emailStyles.container}">
          <div style="background:#DEDACE;padding:32px;text-align:center;"><img src="${BASE_URL}/storm-logo-gold.png" alt="Storm Wellness Club" height="80" style="display:block;margin:0 auto;" /></div>
          <div style="background:#ffffff;padding:36px 30px;">
            ${invite.heading ? `<h1 style="${emailStyles.heading}font-size:34px;line-height:1.15;margin-bottom:30px;">${invite.heading}</h1>` : ''}
            <p style="font-size:16px;line-height:1.8;color:#1C170F;margin:0 0 18px;">Dear ${firstName},</p>
            ${invite.paragraphs.map((p) => `<p style="font-size:16px;line-height:1.8;color:#1C170F;margin:0 0 18px;">${p}</p>`).join('')}
            <p style="margin:30px 0;"><a href="${link}" style="${emailStyles.button}border-radius:0;margin:0;">${invite.button}</a></p>
            ${invite.review ? `<p style="font-size:14px;line-height:1.8;color:#6C5D3E;margin:0;">${invite.review}</p>` : ''}
          </div>
          <div style="${emailStyles.footer}">
            <p style="font-size:17px;color:#DEDACE;margin:0 0 12px;">Storm Wellness Club</p>
            ${invite.heading ? '<p style="font-size:16px;font-style:italic;color:#DEDACE;margin:0 0 24px;">Belong to Something Different.</p>' : ''}
            <p style="font-family:Arial,sans-serif;font-size:13px;line-height:1.9;margin:0;">
              This email was sent from a no-reply address. Please send replies to <a href="mailto:admin@stormwellnessclub.com" style="color:#DEDACE;">admin@stormwellnessclub.com</a>.<br />
              <a href="tel:+12482328487" style="color:#DEDACE;">(248) 232-8487</a><br />
              18340 Middlebelt Rd, Livonia, MI 48152<br />
              <a href="${BASE_URL}" style="color:#DEDACE;">stormwellnessclub.com</a>
            </p>
          </div>
        </div>`;
        break;
      }
      case 'executive_invitation': {
        const parsed = z.object({ firstName: z.string().trim().min(1).max(80), inviteToken: z.string().regex(/^[0-9a-f]{64}$/) }).safeParse(data);
        if (!parsed.success) return new Response(JSON.stringify({ error: 'An invitation needs a first name and a private link.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        const firstName = parsed.data.firstName.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const link = `https://stormwellnessclub.com/assistant-invite#${parsed.data.inviteToken}`;
        // The saved copy of this email must not hold a working link.
        data.inviteToken = 'hidden';
        subject = 'Your invitation to the Executive Office';
        html = `<div style="${emailStyles.container}">
          <div style="background:#DEDACE;padding:32px;text-align:center;"><img src="${BASE_URL}/storm-logo-gold.png" alt="Storm Wellness Club" height="80" style="display:block;margin:0 auto;" /></div>
          <div style="background:#ffffff;padding:36px 30px;">
            <p style="font-size:16px;line-height:1.8;color:#1C170F;margin:0 0 18px;">Dear ${firstName},</p>
            <p style="font-size:16px;line-height:1.8;color:#1C170F;margin:0 0 18px;">Storm has invited you to open your own office as Executive Assistant at Storm Wellness Club.</p>
            <p style="font-size:16px;line-height:1.8;color:#1C170F;margin:0 0 18px;">The button below is private to you and works once, for the next 7 days. You will choose your own password.</p>
            <p style="margin:30px 0;"><a href="${link}" style="${emailStyles.button}border-radius:0;margin:0;">Open Your Office</a></p>
            <p style="font-size:14px;line-height:1.8;color:#6C5D3E;margin:0;">If you were not expecting this, you can ignore it. Nothing opens until you choose a password.</p>
          </div>
          <div style="${emailStyles.footer}"><p style="font-size:17px;color:#DEDACE;margin:0;">Storm Wellness Club</p></div>
        </div>`;
        break;
      }
      case 'membership_documents': {
        const parsed = z.object({ body: z.string().min(1).max(20000), replyTo: z.literal('admin@stormwellnessclub.com') }).safeParse(data);
        if (!parsed.success) return new Response(JSON.stringify({ error: 'A document email requires body text and the club reply address.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        subject = 'Requested Membership Documents';
        const escaped = parsed.data.body.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        html = `<div style="${emailStyles.container}">
          ${getEmailHeader()}
          <div style="${emailStyles.content}">
            <div style="font-size:16px;line-height:1.8;color:#1C170F;white-space:pre-wrap;">${escaped}</div>
          </div>
          <div style="${emailStyles.footer}">
            <p style="font-size:17px;color:#DEDACE;margin:0 0 12px;">Storm Wellness Club<br /><span style="font-size:14px;">Administration</span></p>
            <p style="font-family:Arial,sans-serif;font-size:13px;line-height:1.9;margin:0;">
              This email was sent from a no-reply address. Please send replies to <a href="mailto:admin@stormwellnessclub.com" style="color:#DEDACE;">admin@stormwellnessclub.com</a>.<br />
              <a href="tel:+12482328487" style="color:#DEDACE;">(248) 232-8487</a><br />
              18340 Middlebelt Rd, Livonia, MI 48152<br />
              <a href="${BASE_URL}" style="color:#DEDACE;">stormwellnessclub.com</a>
            </p>
          </div>
        </div>`;
        break;
      }

      case 'application_submitted':
        subject = 'We received your application — Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${data.firstName || data.name},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for applying to Storm Wellness Club.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                In the meantime, feel free to explore what awaits you:
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/amenities" style="${emailStyles.button}">Our Amenities</a>
                <a href="${BASE_URL}/spa" style="${emailStyles.buttonSecondary}">Aella Spa</a>
                <a href="${BASE_URL}/classes" style="${emailStyles.buttonSecondary}">Class Schedule</a>
              </div>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 5px;">
                Talk soon,
              </p>
              <p style="font-size: 16px; font-weight: 600; color: #1C170F; margin-bottom: 0;">
                The Storm Wellness Club Team
              </p>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'approval_with_deadline':
        subject = 'Your Application to Storm Wellness Club is Approved';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Your application to Storm Wellness Club is approved.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                The way you choose to care for yourself matters. Storm Wellness Club was built for people who value intention, depth, and an environment that supports the whole person—physically, mentally, and through recovery.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Every element of Storm Wellness Club is designed with care and precision, so your time, energy, and well-being are respected the moment you step inside.
              </p>
              
              <div style="background: #F0DFC4; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  ⏰ Please sign in to your member portal within the next 7 days to select your membership start date.
                </p>
                <p style="margin: 10px 0 0 0; color: #6C5D3E; font-size: 14px; font-family: Georgia, serif;">
                  Your billing will begin on the date you choose. If no date is selected by <strong>${data.activationDeadline || 'the deadline'}</strong>, your membership will automatically begin on that date.
                </p>
              </div>
              
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-size: 14px; color: #1C170F; font-family: Georgia, serif;">
                  <strong>📧 Important:</strong> When creating your member account, please use the same email address you applied with: <strong>${data.email || to}</strong>. This ensures your membership is automatically linked to your account.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth" style="${emailStyles.button}">Choose Your Start Date</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We look forward to welcoming you inside Storm Wellness Club.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm</p>
                <p style="color: #6b7280; margin: 0;">Founder, Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'approval_letter':
        subject = 'Welcome to Storm Wellness Club - Application Approved!';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We are delighted to inform you that your application to Storm Wellness Club has been approved.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                The way you choose to care for yourself matters. Storm Wellness Club was built for people who value intention, depth, and an environment that supports the whole person—physically, mentally, and through recovery.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                You will receive your member account activation details shortly. Once your account is set up, your personalized member portal will guide you through any remaining steps.
              </p>
              
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  ✓ Your spot is secured as a <strong>${data.membershipTier}</strong> member.
                </p>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We look forward to seeing you at the club.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">The Storm Wellness Club Team</p>
              </div>
            </div>
            <div style="${emailStyles.footer}">
              <p style="${emailStyles.muted}">
                Storm Wellness Club
              </p>
            </div>
          </div>
        `;
        break;

      case 'application_rejected':
        subject = 'Application Update - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for your interest in Storm Wellness Club. After careful review of your application, we are unable to proceed with your membership request at this time.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We appreciate you taking the time to apply, and we encourage you to explore our public services and facilities. We offer spa services, cafe amenities, and various wellness programs that are available without membership.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/spa" style="${emailStyles.buttonSecondary}">Explore Our Spa</a>
                <a href="${BASE_URL}/cafe" style="${emailStyles.buttonSecondary}">Visit Our Cafe</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions or would like to discuss this decision further, please don't hesitate to reach out to us.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Best regards,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
                <p style="color: #6b7280; margin: 0;">
                  <a href="${BASE_URL}/member/support" style="${emailStyles.link}">Contact Support</a>
                </p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'activation_reminder_day3':
        subject = 'Choose Your Start Date at Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                You're just a few steps away from beginning your Storm Wellness Club membership.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Sign in to your member portal to select your start date. You have <strong>4 days remaining</strong> to make your selection before your membership automatically begins.
              </p>
              
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-size: 14px; color: #1C170F; font-family: Georgia, serif;">
                  <strong>📧 Important:</strong> When signing in or creating your account, please use the same email address you applied with: <strong>${data.email || to}</strong>.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth" style="${emailStyles.button}">Choose My Start Date</a>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'activation_reminder_day5':
        subject = '2 Days Remaining to Choose Your Start Date';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <div style="background: #F0DFC4; border: 2px solid #B8A068; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  ⏰ Your membership activation window closes in 2 days.
                </p>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, serif;">
                Please sign in to select your preferred start date. If no date is selected by <strong>${data.activationDeadline}</strong>, your membership will automatically begin on that date.
              </p>
              
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-size: 14px; color: #1C170F; font-family: Georgia, serif;">
                  <strong>📧 Important:</strong> When signing in or creating your account, please use the same email address you applied with: <strong>${data.email || to}</strong>.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth" style="${emailStyles.button}">Choose My Start Date</a>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'membership_activated':
        subject = 'Welcome to Storm Wellness Club - Membership Activated!';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Welcome, ${data.name}! 🎉</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Your membership is now active. We're thrilled to have you as part of the Storm Wellness Club community.
              </p>
              
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Membership Tier</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.membershipType}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Start Date</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.startDate}</td>
                  </tr>
                </table>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Here's what you can do next:
              </p>
              
              <ul style="color: #374151; line-height: 2;">
                <li>Browse and book classes in your member portal</li>
                <li>Complete your profile and sign your waivers</li>
                <li>Explore our amenities and spa services</li>
              </ul>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member" style="${emailStyles.button}">Access Member Portal</a>
                <a href="${BASE_URL}/schedule" style="${emailStyles.buttonSecondary}">Book a Class</a>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm</p>
                <p style="color: #6b7280; margin: 0;">Founder, Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'booking_confirmation':
        subject = `Booking Confirmed - ${data.className}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Booking Confirmed! ✓</h2>
              <p>You're all set for your upcoming class:</p>
              <div style="background: #f9fafb; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Class</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.className}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Date</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.date}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Time</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.time}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Instructor</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.instructor}</td>
                  </tr>
                  ${data.room ? `
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Room</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.room}</td>
                  </tr>
                  ` : ''}
                  ${data.remainingCreditsLabel ? `
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Credits</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.remainingCreditsLabel}</td>
                  </tr>
                  ` : ''}
                </table>
              </div>
              <div style="background: #FEF8E7; border-left: 3px solid #D4A84B; border-radius: 6px; padding: 14px 16px; margin: 20px 0;">
                <p style="margin: 0 0 4px 0; font-weight: 600; color: #1C170F; font-size: 14px;">Cancellation policy</p>
                <p style="margin: 0; color: #4B4537; font-size: 13px; line-height: 1.5;">Free cancellation up to 24 hours before class. Late cancellations forfeit your credit or pass.</p>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/bookings" style="${emailStyles.button}">View My Bookings</a>
                <a href="${BASE_URL}/schedule" style="${emailStyles.buttonSecondary}">Browse Schedule</a>
              </div>
              <p style="${emailStyles.muted}">Need to cancel? <a href="${BASE_URL}/member/bookings" style="${emailStyles.link}">Manage your booking here</a></p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'booking_cancellation':
        subject = `Booking Cancelled - ${data.className}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Booking Cancelled</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Hi ${data.name || 'there'}, your class booking has been cancelled. Here are the details:
              </p>
              <div style="${emailStyles.warningBox}">
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #6C5D3E;">Class</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.className}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6C5D3E;">Date</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.date}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6C5D3E;">Time</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.time}</td>
                  </tr>
                </table>
              </div>
              ${data.creditRefunded
                ? `<div style="${emailStyles.successBox}">
                    <p style="margin: 0; font-family: Georgia, serif; color: #1C170F;">
                      ✓ Your class credit has been refunded to your account.
                    </p>
                  </div>`
                : `<div style="background: #FEF3C7; border: 1px solid #F59E0B; border-radius: 8px; padding: 16px; margin: 20px 0;">
                    <p style="margin: 0; font-family: Georgia, serif; color: #1C170F;">
                      ⚠ Because this was cancelled less than 24 hours before class, your credit has been forfeited per our cancellation policy.
                    </p>
                  </div>`
              }
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We hope to see you in another class soon.
              </p>
              <div style="background: #FEF8E7; border-left: 3px solid #D4A84B; border-radius: 6px; padding: 14px 16px; margin: 20px 0;">
                <p style="margin: 0 0 4px 0; font-weight: 600; color: #1C170F; font-size: 14px;">Cancellation policy</p>
                <p style="margin: 0; color: #4B4537; font-size: 13px; line-height: 1.5;">Free cancellation up to 24 hours before class. Late cancellations forfeit your credit or pass.</p>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/schedule" style="${emailStyles.button}">Book Another Class</a>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'class_cancelled_by_admin':
        subject = `Class Cancelled - ${data.className}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Class Cancelled</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Hi ${data.name}, we're sorry to let you know that the following class has been cancelled by the studio:
              </p>
              <div style="${emailStyles.warningBox}">
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #6C5D3E;">Class</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.className}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6C5D3E;">Date</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.date}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6C5D3E;">Time</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.time}</td>
                  </tr>
                </table>
              </div>
              ${data.creditReturned === false ? '' : `<div style="${emailStyles.successBox}">
                <p style="margin: 0; font-family: Georgia, serif; color: #1C170F;">
                  ✓ Your class credit has been automatically refunded to your account.
                </p>
              </div>`}
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We apologize for the inconvenience. You're welcome to book another class at your convenience.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/schedule" style="${emailStyles.button}">Book Another Class</a>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'waiver_reminder':
        subject = 'Action Required: Sign Your Waiver';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Waiver Signature Required</h2>
              <p>Hi ${data.name},</p>
              <p>Please sign your liability waiver before your first class. This is required for your safety and ours.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/waivers" style="${emailStyles.button}">Sign Your Waiver</a>
              </div>
              <p style="${emailStyles.muted}">This only takes a minute and you'll be ready to join any class!</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'class_reminder':
        subject = `Reminder: ${data.class_name} Tomorrow at ${data.time}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Class Reminder ⏰</h2>
              <p>Don't forget - you have a class coming up tomorrow!</p>
              <div style="background: #F0DFC4; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Class</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.class_name}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Date</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.date}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Time</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.time}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Instructor</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.instructor}</td>
                  </tr>
                  ${data.room ? `
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280;">Room</td>
                    <td style="padding: 8px 0; font-weight: 600;">${data.room}</td>
                  </tr>
                  ` : ''}
                </table>
              </div>
              <p style="${emailStyles.muted}">Please arrive 5-10 minutes early to check in and prepare for your class.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/bookings" style="${emailStyles.button}">View My Bookings</a>
              </div>
              <p style="${emailStyles.muted}">Need to cancel? Please do so at least 24 hours in advance to avoid losing your credit.</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'waitlist_notification':
        subject = `Spot Available: ${data.class_name} - Claim Now!`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">A Spot Just Opened Up! 🎉</h2>
              <p>Great news! A spot has become available in a class you're on the waitlist for:</p>
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Class</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.class_name}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Date</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.date}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Time</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.time}</td>
                  </tr>
                </table>
              </div>
              <div style="background: #F0DFC4; border: 2px solid #B8A068; border-radius: 8px; padding: 15px; margin: 20px 0;">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">⏰ Act fast! You have 5 minutes to claim this spot.</p>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/schedule" style="${emailStyles.button}">Claim Your Spot Now</a>
              </div>
              <p style="${emailStyles.muted}">If you don't claim this spot within 5 minutes, it will be offered to the next person on the waitlist.</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'waitlist_claim_confirmation':
        subject = `Waitlist Spot Claimed! - ${data.class_name}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">You Got the Spot! 🎉</h2>
              <p>Congratulations! You successfully claimed your spot from the waitlist:</p>
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Class</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.class_name}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Date</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.date}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Time</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.time}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Instructor</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.instructor}</td>
                  </tr>
                  ${data.room ? `
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Room</td>
                    <td style="padding: 8px 0; font-weight: 600; color: #1C170F;">${data.room}</td>
                  </tr>
                  ` : ''}
                </table>
              </div>
              <p style="color: #1C170F; font-weight: 500; font-family: Georgia, serif;">✓ Your spot is now confirmed!</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/bookings" style="${emailStyles.button}">View My Bookings</a>
              </div>
              <p style="${emailStyles.muted}">Please arrive 5-10 minutes early to check in. Remember, cancellations must be made at least 24 hours in advance to avoid forfeiting your credit.</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'payment_update_request':
        subject = 'Action Required: Update Your Payment Information - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for your interest in joining Storm Wellness Club!
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                To complete your membership application, we need your payment information on file. This allows us to process your initiation fee and set up your billing.
              </p>
              
              <div style="background: #F0DFC4; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  Sign in or create an account using the same email address you applied with (${data.email}), and you'll be able to add your payment method securely.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth" style="${emailStyles.button}">Add Payment Information</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions, please don't hesitate to reach out to us.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm</p>
                <p style="color: #6b7280; margin: 0;">Founder, Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'membership_scheduled':
        subject = `Your Membership is Scheduled - Starting ${data.benefitsStartDate}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Membership Scheduled</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Dear ${data.name},
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Excellent! Your ${data.tier} membership has been scheduled and is ready to go.
              </p>
              
              <div style="${emailStyles.infoBox}">
                <h3 style="margin: 0 0 15px 0; color: #1C170F; font-family: Georgia, serif;">Membership Details</h3>
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Tier</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.tier}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Benefits Start</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.benefitsStartDate}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">First Charge Date</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.firstChargeDate}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Charge Amount</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; font-size: 18px; color: #1C170F;">$${data.amount}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Payment Method</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.cardBrand} •••• ${data.cardLast4}</td>
                  </tr>
                </table>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                On ${data.firstChargeDate}, we'll charge your card on file for your membership dues. Your benefits will begin immediately on ${data.benefitsStartDate}.
              </p>
              
              <div style="${emailStyles.successBox}">
                <p style="margin: 0; color: #1C170F; font-weight: 600;">
                  ✓ Your membership is confirmed and scheduled
                </p>
              </div>
              
              <p style="font-size: 14px; color: #88766B; margin-bottom: 20px; margin-top: 30px;">
                If you have any questions or need to make changes to your membership, please contact us or log into your member portal.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Thank you,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'charge_confirmation':
        // Enhanced receipt with optional Benefits Start date for "Charge Now, Activate Later" flow
        const paymentDate = data.paymentDate || data.date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const benefitsStartDate = data.benefitsStartDate;
        const nextBillingDate = data.nextBillingDate;
        const showBenefitsStart = benefitsStartDate && benefitsStartDate !== paymentDate;
        
        subject = `Payment Receipt - Storm Wellness Club`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Payment Confirmation</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Dear ${data.name},
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                This email confirms that your payment has been successfully processed.
              </p>
              
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #1C170F; font-family: Georgia, serif;">Receipt Details</h3>
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Description</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.description}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Amount</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; font-size: 18px; color: #1C170F;">$${data.amount}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Payment Date</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${paymentDate}</td>
                  </tr>
                  ${showBenefitsStart ? `
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Benefits Start</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${benefitsStartDate}</td>
                  </tr>
                  ` : ''}
                  ${nextBillingDate ? `
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Next Billing</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${nextBillingDate}</td>
                  </tr>
                  ` : ''}
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Payment Method</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.cardBrand} •••• ${data.cardLast4}</td>
                  </tr>
                </table>
              </div>
              
              <p style="font-size: 14px; color: #6b7280; margin-bottom: 20px;">
                Please keep this email as your receipt for your records.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions about this charge, please don't hesitate to contact us.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Thank you,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'pos_charge_receipt': {
        const posDate = data.chargedAt
          ? new Date(data.chargedAt).toLocaleString('en-US', {
              timeZone: 'America/Detroit',
              month: 'short', day: 'numeric', year: 'numeric',
              hour: 'numeric', minute: '2-digit',
            })
          : new Date().toLocaleString('en-US', { timeZone: 'America/Detroit' });

        const lineItemRows = Array.isArray(data.lineItems) && data.lineItems.length
          ? data.lineItems.map((li: any) => `
              <tr>
                <td style="padding: 6px 0; color: #1C170F;">${li.quantity}× ${li.name}</td>
                <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${(Number(li.unit_price) * Number(li.quantity)).toFixed(2)}</td>
              </tr>`).join('')
          : '';

        subject = `Your receipt from Storm Wellness Club — $${data.amount}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Receipt</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Hi ${data.name},
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thanks — here's your receipt for today's purchase at Storm Wellness Club.
              </p>

              ${data.note ? `
                <div style="background: #FFF8E7; border-left: 4px solid #C1B19C; padding: 14px 16px; border-radius: 6px; margin: 20px 0;">
                  <div style="font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #88766B; margin-bottom: 6px;">Note from the front desk</div>
                  <div style="color: #1C170F; font-size: 15px; line-height: 1.6;">${data.note}</div>
                </div>
              ` : ''}

              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #1C170F; font-family: Georgia, serif;">Receipt Details</h3>
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  ${lineItemRows ? `
                    <tr><td colspan="2" style="padding-bottom: 6px; color: #88766B; font-size: 12px; letter-spacing: .06em; text-transform: uppercase;">Items</td></tr>
                    ${lineItemRows}
                    <tr><td colspan="2" style="border-top: 1px solid #C1B19C; padding-top: 8px;"></td></tr>
                  ` : `
                    <tr>
                      <td style="padding: 8px 0; color: #88766B;">Description</td>
                      <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.description || 'Purchase'}</td>
                    </tr>
                  `}
                  ${data.subtotal ? `
                    <tr>
                      <td style="padding: 6px 0; color: #88766B;">Subtotal</td>
                      <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${data.subtotal}</td>
                    </tr>` : ''}
                  ${data.tax ? `
                    <tr>
                      <td style="padding: 6px 0; color: #88766B;">MI Sales Tax (6%)</td>
                      <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${data.tax}</td>
                    </tr>` : ''}
                  ${data.processingFee && Number(data.processingFee) > 0 ? `
                    <tr>
                      <td style="padding: 6px 0; color: #88766B;">Processing Fee</td>
                      <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${data.processingFee}</td>
                    </tr>` : ''}
                  <tr>
                    <td style="padding: 10px 0 4px; color: #1C170F; font-weight: 700;">Total Charged</td>
                    <td style="padding: 10px 0 4px; text-align: right; font-weight: 700; font-size: 18px; color: #1C170F;">$${data.amount}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Date</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${posDate}</td>
                  </tr>
                  ${data.cardBrand ? `
                    <tr>
                      <td style="padding: 8px 0; color: #88766B;">Payment Method</td>
                      <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.cardBrand} •••• ${data.cardLast4 || '****'}</td>
                    </tr>` : ''}
                </table>
              </div>

              <p style="font-size: 14px; color: #6b7280; margin-bottom: 20px;">
                Please keep this email as your receipt. If anything looks off, reply to this email and we'll take care of it.
              </p>

              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Thank you,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;
      }

      case 'spa_receipt': {
        const apptWhen = data.appointmentDate
          ? new Date(`${data.appointmentDate}T${data.appointmentTime || '00:00:00'}`).toLocaleString('en-US', {
              month: 'short', day: 'numeric', year: 'numeric',
              hour: 'numeric', minute: '2-digit',
            })
          : new Date().toLocaleString('en-US', { timeZone: 'America/Detroit' });

        const addonRows = Array.isArray(data.addons) && data.addons.length
          ? data.addons.map((a: any) => `
              <tr>
                <td style="padding: 6px 0; color: #1C170F;">${a.name}</td>
                <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${a.price}</td>
              </tr>`).join('')
          : '';

        const payLabel = data.cardLabel
          ? data.cardLabel
          : data.paymentMethod === 'cash'
          ? 'Cash'
          : data.paymentMethod === 'card'
          ? 'Card on file'
          : 'Other';

        subject = `Your spa receipt from Storm Wellness Club — $${data.amount}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Spa Receipt</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Hi ${data.name},
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for visiting the spa at Storm Wellness Club. Here's your itemized receipt.
              </p>

              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 6px 0; color: #1C170F;">
                      ${data.serviceName}${data.durationMinutes ? ` — ${data.durationMinutes} min` : ''}
                    </td>
                    <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${data.servicePrice}</td>
                  </tr>
                  ${addonRows}
                  <tr><td colspan="2" style="border-top: 1px solid #C1B19C; padding-top: 8px;"></td></tr>
                  <tr>
                    <td style="padding: 6px 0; color: #88766B;">Subtotal</td>
                    <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${data.subtotal}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #88766B;">Tip</td>
                    <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${data.tip || '0.00'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 10px 0 4px; color: #1C170F; font-weight: 700;">Total Charged</td>
                    <td style="padding: 10px 0 4px; text-align: right; font-weight: 700; font-size: 18px; color: #1C170F;">$${data.amount}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Date</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${apptWhen}</td>
                  </tr>
                  ${data.therapistName ? `
                    <tr>
                      <td style="padding: 8px 0; color: #88766B;">Therapist</td>
                      <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.therapistName}</td>
                    </tr>` : ''}
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Payment Method</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${payLabel}</td>
                  </tr>
                </table>
              </div>

              <p style="font-size: 14px; color: #6b7280; margin-bottom: 20px;">
                Please keep this email as your receipt. If anything looks off, reply to this email and we'll take care of it.
              </p>

              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Thank you,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;
      }



      case 'pos_charge_failed': {
        const attemptedAt = data.attemptedAt
          ? new Date(data.attemptedAt).toLocaleString('en-US', {
              timeZone: 'America/Detroit',
              month: 'short', day: 'numeric', year: 'numeric',
              hour: 'numeric', minute: '2-digit',
            })
          : new Date().toLocaleString('en-US', { timeZone: 'America/Detroit' });

        const failedLineItems = Array.isArray(data.lineItems) && data.lineItems.length
          ? data.lineItems.map((li: any) => `
              <tr>
                <td style="padding: 6px 0; color: #1C170F;">${li.quantity}× ${li.name}</td>
                <td style="padding: 6px 0; text-align: right; color: #1C170F;">$${(Number(li.unit_price) * Number(li.quantity)).toFixed(2)}</td>
              </tr>`).join('')
          : '';

        subject = `Payment declined — $${data.amount} at Storm Wellness Club`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Your card was declined</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Hi ${data.name},
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We tried to charge your card on file for a recent purchase at Storm Wellness Club, but it was declined. No charge was made.
              </p>

              <div style="background: #FEF2F2; border-left: 4px solid #DC2626; padding: 14px 16px; border-radius: 6px; margin: 20px 0;">
                <div style="font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #991B1B; margin-bottom: 6px;">Decline reason</div>
                <div style="color: #7F1D1D; font-size: 15px; line-height: 1.6;">${data.declineReason || 'Your card was declined.'}</div>
              </div>

              ${data.note ? `
                <div style="background: #FFF8E7; border-left: 4px solid #C1B19C; padding: 14px 16px; border-radius: 6px; margin: 20px 0;">
                  <div style="font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #88766B; margin-bottom: 6px;">Note from the front desk</div>
                  <div style="color: #1C170F; font-size: 15px; line-height: 1.6;">${data.note}</div>
                </div>
              ` : ''}

              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #1C170F; font-family: Georgia, serif;">Attempted Charge</h3>
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  ${failedLineItems ? `
                    <tr><td colspan="2" style="padding-bottom: 6px; color: #88766B; font-size: 12px; letter-spacing: .06em; text-transform: uppercase;">Items</td></tr>
                    ${failedLineItems}
                    <tr><td colspan="2" style="border-top: 1px solid #C1B19C; padding-top: 8px;"></td></tr>
                  ` : `
                    <tr>
                      <td style="padding: 8px 0; color: #88766B;">Description</td>
                      <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.description || 'Purchase'}</td>
                    </tr>
                  `}
                  <tr>
                    <td style="padding: 10px 0 4px; color: #1C170F; font-weight: 700;">Amount</td>
                    <td style="padding: 10px 0 4px; text-align: right; font-weight: 700; font-size: 18px; color: #1C170F;">$${data.amount}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Attempted</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${attemptedAt}</td>
                  </tr>
                  ${data.cardBrand ? `
                    <tr>
                      <td style="padding: 8px 0; color: #88766B;">Payment Method</td>
                      <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${data.cardBrand} •••• ${data.cardLast4 || '****'}</td>
                    </tr>` : ''}
                </table>
              </div>

              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Please update your payment method in your member portal or stop by the front desk so we can complete this purchase.
              </p>

              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Thank you,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;
      }



      case 'application_approved_locked_date':
        subject = `Your Membership is Approved - Starting ${data.lockedStartDate}!`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Great news! Your application to Storm Wellness Club has been approved.
              </p>
              
              <div style="background: #ecfdf5; border: 1px solid #10b981; border-radius: 8px; padding: 20px; margin: 25px 0; text-align: center;">
                <p style="margin: 0 0 10px 0; color: #065f46; font-size: 14px;">Your membership begins on</p>
                <p style="margin: 0; font-size: 24px; font-weight: 700; color: #065f46;">${data.lockedStartDate}</p>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                To complete your membership setup, please sign in to your member portal to:
              </p>
              
              <ul style="color: #374151; line-height: 2; margin: 20px 0;">
                <li>Add your payment information for your membership subscription</li>
                <li>Complete your profile</li>
                <li>Sign your membership agreement</li>
              </ul>
              
              <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; font-weight: 600; color: #92400e;">
                  ⏰ Please complete your setup before your start date to ensure uninterrupted access.
                </p>
              </div>
              
              <div style="background: #e0f2fe; border: 1px solid #0284c7; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-size: 14px; color: #0369a1;">
                  <strong>📧 Important:</strong> When creating your member account, please use the same email address you applied with: <strong>${data.email || to}</strong>. This ensures your membership is automatically linked to your account.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth" style="${emailStyles.button}">Complete Your Setup</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We look forward to welcoming you to Storm Wellness Club!
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm</p>
                <p style="color: #6b7280; margin: 0;">Founder, Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'add_card_for_dues':
        subject = 'Add Your Payment Method - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Your initiation fee has been received — thank you!
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                To prepare for your membership activation, please sign in to your member portal and add the payment method you'd like to use for your membership dues.
              </p>
              
              <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #312D28;">What you need to do:</h3>
                <ul style="color: #374151; line-height: 2; margin: 0; padding-left: 20px;">
                  <li>Sign in to your member portal</li>
                  <li>Go to Settings → Payment Methods</li>
                  <li>Add your preferred payment card</li>
                </ul>
              </div>
              
              <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; font-weight: 600; color: #92400e;">
                  Important Notes:
                </p>
                <ul style="color: #92400e; line-height: 1.8; margin: 10px 0 0 0; padding-left: 20px; font-size: 14px;">
                  <li>Your card will be securely saved for billing</li>
                  <li>You can change your payment method anytime in your Member Portal</li>
                  <li>Your membership will be activated when we open</li>
                </ul>
              </div>
              
              <div style="background: #e0f2fe; border: 1px solid #0284c7; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-size: 14px; color: #0369a1;">
                  <strong>📧 Important:</strong> When signing in, please use the same email address you applied with: <strong>${data.email || to}</strong>. This ensures your membership is automatically linked to your account.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth" style="${emailStyles.button}">Add Payment Method</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions, please don't hesitate to reach out.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm</p>
                <p style="color: #6b7280; margin: 0;">Founder, Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'staff_reply':
        if (data.autoReply === true) {
          if (typeof idempotencyKey !== 'string' || !/^support-after-hours:[0-9a-f-]{36}$/.test(idempotencyKey)) throw new Error('Automatic support replies require their saved claim key.');
          data.message = AFTER_HOURS_REPLY; data.plainNote = true;
        }
        subject = data.subject || 'Re: Your Message - Storm Wellness Club';
        // Route member replies to Resend Inbound on reply.stormwellnessclub.com.
        // If we have a conversationId, use plus-addressing so we can thread the reply
        // deterministically in receive-email.
        if (data?.conversationId && typeof data.conversationId === 'string') {
          data.replyTo = `reply+${data.conversationId}@reply.stormwellnessclub.com`;
        } else if (!data?.replyTo) {
          data.replyTo = 'reply@reply.stormwellnessclub.com';
        }
        // The greeting and the reply are plain text typed by staff: never treated as HTML.
        const replyText = (v: unknown) => String(v ?? '')
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              ${data.autoReply === true ? '' : `<h2 style="${emailStyles.heading}">Hello ${replyText(data.name || 'Member')},</h2>`}
              
              ${data.plainNote ? '' : `<p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for reaching out to us. We've received your message and wanted to respond:
              </p>`}
              
              <div style="background: #f9fafb; border-left: 4px solid #C9A227; padding: 20px; margin: 25px 0; border-radius: 4px;">
                <div style="white-space: pre-wrap; color: #374151; line-height: 1.8;">${replyText(data.message || '')}</div>
              </div>
              
${data.plainNote ? '' : `
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any further questions, you can simply reply to this email and we'll see it — or use your member portal.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/support" style="${emailStyles.button}">Open Member Portal</a>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Best regards,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club Team</p>
              </div>
              `}
            </div>
            ${data.autoReply === true ? `<div style="${emailStyles.footer}">Storm Wellness Club</div>` : getEmailFooter()}
          </div>
        `;
        break;

      case 'application_card_declined': {
        subject = 'A small hold on your Storm Wellness Club membership — action needed';
        const firstName = data.name || data.first_name || 'there';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}; font-family: Georgia, 'Times New Roman', Times, serif;">
              <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your application has been approved. We need a quick payment update to complete activation.</div>
              <h2 style="${emailStyles.heading}; font-family: Georgia, serif;">Dear ${firstName},</h2>

              <p style="font-size:16px;line-height:1.8;color:#374151;margin-bottom:20px;font-family:Georgia,serif;">
                Wonderful news — your Storm Wellness Club application has been approved. We're looking forward to welcoming you into the Club.
              </p>

              <p style="font-size:16px;line-height:1.8;color:#374151;margin-bottom:20px;font-family:Georgia,serif;">
                Before we can complete your activation, we ran into a small issue: your card on file was declined when we attempted your initial charge. This is typically due to a daily limit, an expired card, or a routine fraud check from your bank — nothing to be concerned about.
              </p>

              <p style="font-size:16px;line-height:1.8;color:#374151;margin-bottom:10px;font-family:Georgia,serif;">
                <strong>To complete your activation, please update your payment method:</strong>
              </p>
              <div style="text-align:center;margin:20px 0 30px;">
                <a href="${BASE_URL}/portal/payment-methods" style="${emailStyles.button}">Update Payment Method</a>
              </div>

              <div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:20px;margin:25px 0;">
                <p style="margin:0;font-weight:600;color:#92400e;font-family:Georgia,serif;font-size:15px;">
                  ⏰ Your approval is reserved for the next 7 days. If we don't receive a valid payment method by then, your approval will expire and a new application will be required to rejoin.
                </p>
              </div>

              <p style="font-size:16px;line-height:1.8;color:#374151;margin-bottom:20px;font-family:Georgia,serif;">
                Questions? Just reply to this email or give the Club a call — we're happy to help. To update your card, please use the secure link above.
              </p>

              <div style="margin-top:40px;padding-top:20px;border-top:1px solid #e5e7eb;">
                <p style="font-style:italic;color:#6b7280;margin-bottom:5px;font-family:Georgia,serif;">Warmly,</p>
                <p style="font-weight:600;color:#1f2937;margin:0;font-family:Georgia,serif;">The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'activation_payment_failed': {
        subject = 'Action needed to activate your Storm membership';
        const actAmount = data.amount ? `$${Number(data.amount).toFixed(2)}` : 'your first membership charge';
        const actReason = data.failureReason || data.declineReason || 'Your bank declined the charge';
        const duesLabel = data.duesLabel || 'membership dues';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Welcome, ${data.name}!</h2>

              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Your membership has been approved &mdash; but we were not able to complete the first charge for your ${duesLabel} (${actAmount}), so your membership is not active yet.
              </p>

              <div style="background: #fee2e2; border: 1px solid #ef4444; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; font-weight: 600; color: #991b1b;">${actReason}</p>
              </div>

              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Nothing else is needed from you beyond a working card &mdash; once a valid payment method is on file, we will run the charge again and your access, credits, and booking privileges will unlock right away.
              </p>

              <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #312D28;">To activate your membership:</h3>
                <ul style="color: #374151; line-height: 2; margin: 0; padding-left: 20px;">
                  <li>Sign in to your member portal</li>
                  <li>Go to Membership &rarr; Payment Methods</li>
                  <li>Add a card and set it as your default</li>
                </ul>
              </div>

              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/membership" style="${emailStyles.button}">Add Payment Method</a>
              </div>

              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you would prefer to use a different card or have questions about your billing option, simply reply to this email and our team will take care of it.
              </p>

              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'payment_failed':
        subject = 'Payment Issue - Storm Wellness Club';
        const amount = data.amount ? `$${data.amount.toFixed(2)}` : 'your membership dues';
        const nextRetry = data.nextRetryAt ? new Date(data.nextRetryAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : null;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We encountered an issue processing your payment for ${amount}.
              </p>
              
              <div style="background: #fee2e2; border: 1px solid #ef4444; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0 0 10px 0; font-weight: 600; color: #991b1b;">
                  Payment Failed: ${data.failureReason || data.declineReason || 'Unable to process payment'}
                </p>
                ${data.failureMessage ? `<p style="margin: 0; color: #991b1b; font-size: 14px;">${data.failureMessage}</p>` : ''}
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                To ensure uninterrupted access to your membership, please update your payment method as soon as possible.
              </p>
              
              ${nextRetry ? `
                <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 25px 0;">
                  <p style="margin: 0; font-weight: 600; color: #92400e;">
                    ⏰ We will automatically retry your payment on ${nextRetry}. Please update your payment method before then to avoid service interruption.
                  </p>
                </div>
              ` : `
                <div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 25px 0;">
                  <p style="margin: 0; font-weight: 600; color: #92400e;">
                    ⚠️ Please update your payment method to restore full access to your membership benefits.
                  </p>
                </div>
              `}
              
              <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #312D28;">What you need to do:</h3>
                <ul style="color: #374151; line-height: 2; margin: 0; padding-left: 20px;">
                  <li>Sign in to your member portal</li>
                  <li>Go to Membership → Payment Methods</li>
                  <li>Update your payment method or add a new card</li>
                </ul>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/membership" style="${emailStyles.button}">Update Payment Method</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Common reasons for payment failure include:
              </p>
              <ul style="color: #374151; line-height: 2; margin: 0 0 20px 0; padding-left: 20px;">
                <li>Insufficient funds</li>
                <li>Expired card</li>
                <li>Card number changed</li>
                <li>Bank declined the transaction</li>
              </ul>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions or need assistance, please don't hesitate to reach out to us.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Best regards,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'annual_fee_payment_request':
        subject = 'Complete Your Initiation Fee - Storm Wellness Club';
        const feeAmount = data.amount || 300;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}; font-family: Georgia, 'Times New Roman', Times, serif;">
              <h2 style="${emailStyles.heading}; font-family: Georgia, 'Times New Roman', Times, serif;">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                Congratulations on being approved to join Storm Wellness Club. To complete your membership setup, please pay your initiation fee using the secure link below.
              </p>
              
              <div style="background: #fef3c7; border: 2px solid #f59e0b; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; font-weight: 600; color: #92400e; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">
                  ⏰ Important: You have 3 days to complete this payment
                </p>
                <p style="margin: 10px 0 0 0; color: #92400e; font-size: 14px; font-family: Georgia, 'Times New Roman', Times, serif;">
                  If payment is not received within 3 days, your application will expire and you will need to reapply.
                </p>
              </div>
              
              <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr>
                    <td style="padding: 8px 0; color: #6b7280; font-family: Georgia, 'Times New Roman', Times, serif;">Initiation Fee</td>
                    <td style="padding: 8px 0; font-weight: 600; font-family: Georgia, 'Times New Roman', Times, serif;">$${feeAmount}</td>
                  </tr>
                </table>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${data.paymentUrl}" style="${emailStyles.button}; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">Complete Payment</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                Once your payment is received, our team will be in touch with next steps to <strong>activate your member account</strong> and welcome you to Storm Wellness Club.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px; font-family: Georgia, 'Times New Roman', Times, serif;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'annual_fee_final_notice':
        subject = 'Action Required by Sunday - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            
            <!-- COMPLETE INITIATION PAYMENT Header -->
            <div style="background: #DEDACE; padding: 30px 20px; text-align: center; border-bottom: 3px solid #B8A068;">
              <h1 style="color: #1C170F; font-size: 28px; font-weight: 500; margin: 0 0 8px 0; font-family: Georgia, 'Times New Roman', Times, serif; letter-spacing: 2px;">
                COMPLETE INITIATION PAYMENT
              </h1>
              <p style="color: #6C5D3E; font-size: 14px; font-weight: 700; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif; letter-spacing: 1px;">
                <strong>Action Required</strong>
              </p>
            </div>
            
            <div style="${emailStyles.content}; font-family: Georgia, 'Times New Roman', Times, serif;">
              <h2 style="${emailStyles.heading}; font-family: Georgia, 'Times New Roman', Times, serif;">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                We are thrilled to have you as part of our founding member community and cannot wait to welcome you to Storm Wellness Club.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                To confirm your place for our soft launch, we kindly ask that you complete your initiation fee payment by <strong>Sunday, February 8th at 5:00 PM</strong>.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                As we personalize each member's experience, we need to finalize our confirmed membership count to ensure we can deliver the exceptional service you deserve from day one. Unfortunately, we are unable to hold spots indefinitely for members who have not completed their enrollment.
              </p>
              
              <!-- Grace Period Option -->
              <div style="background: #F0DFC4; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; color: #1C170F; font-size: 15px; font-family: Georgia, 'Times New Roman', Times, serif;">
                  If you need additional time, we are able to offer a seven-day grace period to complete your payment. Simply reply to this email to request an extension.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${data.paymentUrl}" style="display: inline-block; background: #B8A068; color: #1C170F; padding: 16px 40px; text-decoration: none; font-weight: 600; border-radius: 4px; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px; letter-spacing: 0.5px;">
                  Complete Payment
                </a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                We truly hope to see you at the club soon.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-style: italic; color: #6C5D3E; margin-bottom: 5px; font-family: Georgia, 'Times New Roman', Times, serif;">Warmly,</p>
                <p style="font-weight: 600; color: #1C170F; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif;">The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'freeze_completed':
        // SAFETY CHECK: Only send if this is actually from a freeze completion
        // This prevents the email from being sent incorrectly during member activation
        console.log('[SEND-EMAIL] freeze_completed called', { source: data.source || 'unknown', hasFreezeId: !!data.freezeId });
        
        if (!data.freezeEndDate && !data.freezeId) {
          console.error('[SEND-EMAIL] freeze_completed called WITHOUT valid freeze data - BLOCKING email', { 
            source: data.source || 'unknown',
            reason: 'Missing freezeEndDate and freezeId - likely called incorrectly during activation'
          });
          // Return success but don't send the email
          return new Response(
            JSON.stringify({ 
              success: false, 
              blocked: true, 
              reason: 'freeze_completed requires freezeEndDate or freezeId - email blocked to prevent incorrect send'
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
          );
        }
        
        subject = 'Membership Reactivated - Welcome Back to Storm Wellness Club!';
        const freezeEndDate = data.freezeEndDate ? new Date(data.freezeEndDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'today';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Welcome back, ${data.name}! 🎉</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Your membership freeze has ended and your membership is now active again. We're excited to have you back!
              </p>
              
              <div style="background: #ecfdf5; border: 1px solid #10b981; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <p style="margin: 0 0 10px 0; font-weight: 600; color: #065f46;">
                  ✅ Membership Reactivated
                </p>
                <p style="margin: 0; color: #047857; font-size: 14px;">
                  Your membership freeze ended on ${freezeEndDate}. Full access to all facilities and services has been restored.
                </p>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                You now have full access to:
              </p>
              
              <ul style="color: #374151; line-height: 2; margin: 0 0 20px 0; padding-left: 20px;">
                <li>All fitness facilities and equipment</li>
                <li>Group classes and personal training</li>
                <li>Spa services and amenities</li>
                <li>Cafe and wellness services</li>
              </ul>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member" style="${emailStyles.button}">Access Member Portal</a>
                <a href="${BASE_URL}/schedule" style="${emailStyles.buttonSecondary}">Book a Class</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions or need assistance, please don't hesitate to reach out to our team.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Welcome back,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'freeze_request_rejected': {
        // Admin-composed freeze rejection email. Subject + body are passed in
        // (and edited in the admin UI before send). Body is plain text — we
        // escape it and convert line breaks into paragraphs so the message
        // renders cleanly inside the standard branded shell.
        subject = (data.subject && String(data.subject).trim()) || 'Regarding Your Freeze Request';

        const rawBody = String(data.bodyText ?? '').trim();
        const escapeHtml = (s: string) =>
          s.replace(/&/g, '&amp;')
           .replace(/</g, '&lt;')
           .replace(/>/g, '&gt;')
           .replace(/"/g, '&quot;')
           .replace(/'/g, '&#39;');

        const paragraphs = rawBody
          .split(/\n{2,}/)
          .map((para) => {
            const inner = escapeHtml(para).replace(/\n/g, '<br />');
            return `<p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin: 0 0 18px 0; font-family: Georgia, serif;">${inner}</p>`;
          })
          .join('\n');

        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              ${paragraphs}
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'freeze_payment_request': {
        subject = 'Action Required: Pay Your Freeze Fee — Storm Wellness Club';
        const firstName = String(data.firstName ?? data.name ?? '').trim();
        const startDate = data.startDate
          ? new Date(data.startDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
          : null;
        const endDate = data.endDate
          ? new Date(data.endDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
          : null;
        const durationMonths = Number(data.durationMonths ?? 0);
        const feeAmount = Number(data.freezeFeeTotal ?? 0);
        const feeFormatted = `$${feeAmount.toFixed(2)}`;
        const payUrl = `${BASE_URL}/member/freeze`;

        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${firstName || 'there'},</h2>

              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin: 0 0 18px 0; font-family: Georgia, serif;">
                Good news — your membership freeze request has been approved. To activate the freeze, please pay the freeze fee below.
              </p>

              <div style="background: #F0DFC4; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 24px 0; font-family: Georgia, serif;">
                <p style="margin: 0 0 8px 0; color: #1C170F; font-size: 15px;">
                  <strong>Freeze Period:</strong> ${startDate || 'TBD'}${endDate ? ` &rarr; ${endDate}` : ''}
                </p>
                ${durationMonths ? `<p style="margin: 0 0 8px 0; color: #1C170F; font-size: 15px;"><strong>Duration:</strong> ${durationMonths} month${durationMonths === 1 ? '' : 's'}</p>` : ''}
                <p style="margin: 0; color: #1C170F; font-size: 15px;">
                  <strong>Freeze Fee:</strong> ${feeFormatted}
                </p>
              </div>

              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin: 0 0 24px 0; font-family: Georgia, serif;">
                Your freeze will not start until the fee is paid. Once paid, your membership dues will be paused for the duration above.
              </p>

              <div style="text-align: center; margin: 32px 0;">
                <a href="${payUrl}" style="${emailStyles.button}">Pay ${feeFormatted} Now</a>
              </div>

              <p style="font-size: 14px; line-height: 1.6; color: #6C5D3E; margin: 0 0 8px 0; font-family: Georgia, serif;">
                Or copy this link into your browser:<br />
                <a href="${payUrl}" style="color: #1C170F;">${payUrl}</a>
              </p>

              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-style: italic; color: #6C5D3E; margin-bottom: 5px; font-family: Georgia, serif;">In good standing,</p>
                <p style="font-weight: 600; color: #1C170F; margin: 0; font-family: Georgia, serif;">The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'member_activation_setup':
      case 'setup_instructions':
        subject = 'Welcome to Storm Wellness Club — Complete Your Membership Setup';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}; font-family: Georgia, 'Times New Roman', Times, serif;">
              <h2 style="${emailStyles.heading}; font-family: Georgia, 'Times New Roman', Times, serif;">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                Welcome to Storm Wellness Club! Complete these steps to activate your member portal and unlock full member access.
              </p>
              
              <div style="background: #DEDACE; border: 2px solid #B8A068; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0 0 10px 0; font-weight: 600; color: #1C170F; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">
                  📧 Important: Create your account with this email address
                </p>
                <p style="margin: 0; font-size: 18px; font-weight: 700; color: #1C170F; font-family: Georgia, 'Times New Roman', Times, serif; background: #F0DFC4; padding: 10px; border-radius: 4px; text-align: center;">
                  ${data.email || to}
                </p>
                <p style="margin: 10px 0 0 0; color: #6C5D3E; font-size: 14px; font-family: Georgia, 'Times New Roman', Times, serif;">
                  This is the same email you used when applying. Using a different email will prevent your membership from being linked automatically.
                </p>
              </div>
              
              <div style="background: #F0DFC4; border: 1px solid #C1B19C; border-radius: 8px; padding: 25px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #1C170F; font-family: Georgia, 'Times New Roman', Times, serif; font-weight: 600;">
                  Complete Your Membership Setup:
                </h3>
                <ol style="color: #1C170F; line-height: 2.2; margin: 0; padding-left: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                  <li><strong>Sign in or create your account</strong> using the email above</li>
                  <li>Go to the <strong>Waivers</strong> tab and sign any required waivers</li>
                  <li>Sign your <strong>Membership Agreement</strong> (also in the Waivers tab)</li>
                  <li>Add a <strong>Payment Method</strong> for monthly dues and mark one as default</li>
                  <li>Review your setup checklist in the <strong>My Membership</strong> tab</li>
                </ol>
              </div>
              
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-size: 14px; color: #1C170F; font-family: Georgia, 'Times New Roman', Times, serif;">
                  <strong>💳 Important:</strong> When adding payment methods, please indicate which card 
                  you'd like us to use for your membership dues by setting it as your <em>default</em>.
                </p>
              </div>
              
              <div style="background: #F0DFC4; border: 2px solid #B8A068; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">
                  Complete these steps to activate your member portal for full member access.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth?redirect=/member/membership" style="${emailStyles.button}; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">Complete Your Setup</a>
              </div>
              
              <p style="font-size: 14px; line-height: 1.8; color: #6b7280; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                After signing in, you can access your payment methods at <a href="${BASE_URL}/member/payment-methods" style="${emailStyles.link}">Payment Methods</a> 
                and sign agreements at <a href="${BASE_URL}/member/waivers" style="${emailStyles.link}">Waivers & Agreements</a>.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                We're excited to have you at Storm Wellness Club.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px; font-family: Georgia, 'Times New Roman', Times, serif;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif;">Storm</p>
                <p style="color: #6b7280; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif;">Founder, Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'approval_letter_personalized':
        // AI-generated personalized approval letter
        subject = data.customSubject || 'Welcome to Storm Wellness Club - Application Approved!';
        const customBody = data.customBody || '';
        // Convert plain text body to HTML paragraphs
        const formattedBody = customBody
          .split('\n\n')
          .filter((p: string) => p.trim())
          .map((p: string) => `<p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">${p.replace(/\n/g, '<br>')}</p>`)
          .join('');
        
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}; font-family: Georgia, 'Times New Roman', Times, serif;">Dear ${data.name},</h2>
              
              ${formattedBody}
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px; font-family: Georgia, 'Times New Roman', Times, serif;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif;">Storm</p>
                <p style="color: #6b7280; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif;">Founder, Storm Wellness Club</p>
              </div>
            </div>
            <div style="${emailStyles.footer}">
              <p style="${emailStyles.muted}">
                Storm Wellness Club
              </p>
            </div>
          </div>
        `;
        break;

      case 'pwa_reinstall_instructions':
        subject = 'Important: Update Your Storm App';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}; font-family: Georgia, 'Times New Roman', Times, serif;">
              <h2 style="${emailStyles.heading}; font-family: Georgia, 'Times New Roman', Times, serif;">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                We've moved to our official domain! To ensure the best experience with your Storm Wellness Club app, 
                please follow the steps below to reinstall from our new address.
              </p>
              
              <div style="background: #dbeafe; border: 2px solid #3b82f6; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0 0 15px 0; font-weight: 600; color: #1e40af; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">
                  📱 For iPhone / iPad:
                </p>
                <ol style="margin: 0; padding-left: 20px; color: #1e40af; font-family: Georgia, 'Times New Roman', Times, serif;">
                  <li style="margin-bottom: 8px;">Delete the old "Storm" app from your home screen</li>
                  <li style="margin-bottom: 8px;">Open <strong>Safari</strong> and visit <strong>stormwellnessclub.com</strong></li>
                  <li style="margin-bottom: 8px;">Tap the <strong>Share</strong> button (□↑)</li>
                  <li>Tap <strong>"Add to Home Screen"</strong></li>
                </ol>
              </div>
              
              <div style="background: #dcfce7; border: 2px solid #22c55e; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0 0 15px 0; font-weight: 600; color: #166534; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">
                  📱 For Android:
                </p>
                <ol style="margin: 0; padding-left: 20px; color: #166534; font-family: Georgia, 'Times New Roman', Times, serif;">
                  <li style="margin-bottom: 8px;">Delete the old "Storm" app</li>
                  <li style="margin-bottom: 8px;">Open <strong>Chrome</strong> and visit <strong>stormwellnessclub.com</strong></li>
                  <li>Tap the menu (⋮) → <strong>"Install app"</strong></li>
                </ol>
              </div>
              
              <div style="background: #ecfdf5; border: 1px solid #10b981; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-size: 14px; color: #065f46; font-family: Georgia, 'Times New Roman', Times, serif;">
                  <strong>✓ Your account, preferences, and membership are fully preserved.</strong><br>
                  Simply sign in with your email after reinstalling.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="https://stormwellnessclub.com" style="${emailStyles.button}; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">Visit stormwellnessclub.com</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                Thank you for being part of Storm Wellness Club!
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px; font-family: Georgia, 'Times New Roman', Times, serif;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif;">Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'phase_one_setup':
        // Phase 1: Pre-paid members who need to complete setup
        subject = 'Complete Your Membership Setup - Storm Opens February 9th';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for your initiation fee payment! Your spot at Storm Wellness Club is secured.
              </p>
              
              <div style="background: #ecfdf5; border: 1px solid #10b981; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <p style="margin: 0; font-weight: 600; color: #065f46;">
                  ✓ Your <strong>${data.membershipTier}</strong> membership is confirmed
                </p>
                ${data.isFoundingMember ? `
                <p style="margin: 10px 0 0 0; color: #065f46;">
                  🌟 Founding Member Status: Exclusive perks await you!
                </p>
                ` : ''}
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                To be ready for opening day on <strong>February 9th, 2026</strong>, please complete these steps:
              </p>
              
              <ol style="line-height: 2.2; color: #374151; font-size: 16px; padding-left: 20px;">
                <li><strong>Sign in or create your account</strong> using: <span style="color: #C9A227;">${data.email || to}</span></li>
                <li>Go to the <strong>Waivers</strong> tab and sign the <strong>Liability Waiver</strong></li>
                <li>Sign your <strong>Membership Agreement</strong> (also in the Waivers tab)</li>
                <li>Go to <strong>Payment Methods</strong> and add your card, then <strong>set it as default</strong> for monthly dues</li>
                ${data.allowTierChange ? `
                <li><strong>Review your tier</strong> - You have one chance to change before we lock it in</li>
                ` : ''}
                <li>Check the <strong>My Membership</strong> tab to confirm all steps are complete</li>
              </ol>
              
              <p style="font-size: 14px; line-height: 1.6; color: #6b7280; margin: 20px 0;">
                <strong>Quick links:</strong><br/>
                <a href="${BASE_URL}/member/waivers" style="color: #C9A227;">Sign Waivers & Agreements →</a><br/>
                <a href="${BASE_URL}/member/payment-methods" style="color: #C9A227;">Add Payment Method →</a>
              </p>
              
              <div style="background: #f9fafb; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-weight: 600; color: #374151;">
                  💳 Your first dues charge: <strong>February 9th, 2026</strong>
                </p>
                <p style="${emailStyles.muted}; margin: 8px 0 0 0;">
                  Your card will be securely saved but NOT charged until opening day.
                </p>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm</p>
                <p style="color: #6b7280; margin: 0;">Founder, Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'waiver_reminder':
        subject = 'Action Required: Sign Your Waivers - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}; font-family: Georgia, 'Times New Roman', Times, serif;">
              <h2 style="${emailStyles.heading}; font-family: Georgia, 'Times New Roman', Times, serif;">Hi ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                We noticed you haven't signed your required waivers yet. Before you can use certain services at Storm Wellness Club, we need these documents on file.
              </p>
              
              <div style="${emailStyles.warningBox}">
                <p style="margin: 0 0 10px 0; font-weight: 600; color: #1C170F; font-family: Georgia, 'Times New Roman', Times, serif;">
                  📋 What You Need to Sign:
                </p>
                <ul style="margin: 0; padding-left: 20px; color: #374151; font-family: Georgia, 'Times New Roman', Times, serif;">
                  <li style="margin-bottom: 8px;"><strong>Liability Waiver</strong> — Required for all members</li>
                  <li style="margin-bottom: 8px;"><strong>Membership Agreement</strong> — Required for all members</li>
                </ul>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                <strong>Optional waivers</strong> are also available for specific services you may want to use:
              </p>
              
              <ul style="color: #6b7280; font-size: 14px; margin: 0 0 20px 0; padding-left: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                <li style="margin-bottom: 6px;">Kids Care Agreement — For childcare services</li>
                <li style="margin-bottom: 6px;">Guest Pass Agreement — To bring guests</li>
                <li style="margin-bottom: 6px;">Class Pass Agreement — For class packages</li>
                <li style="margin-bottom: 6px;">Spa & Wellness Agreement — For spa treatments</li>
              </ul>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/waivers" style="${emailStyles.button}; font-family: Georgia, 'Times New Roman', Times, serif; font-size: 16px;">
                  Sign Waivers Now
                </a>
              </div>
              
              <div style="background: #f9fafb; border-radius: 8px; padding: 16px; margin: 20px 0;">
                <p style="margin: 0; font-weight: 600; color: #374151; font-family: Georgia, 'Times New Roman', Times, serif;">
                  📍 How to Sign:
                </p>
                <ol style="margin: 10px 0 0 0; padding-left: 20px; color: #6b7280; font-size: 14px; font-family: Georgia, 'Times New Roman', Times, serif;">
                  <li style="margin-bottom: 6px;">Log into your member portal</li>
                  <li style="margin-bottom: 6px;">Click on <strong>Waivers</strong> in the sidebar</li>
                  <li style="margin-bottom: 6px;">Review and sign each required document</li>
                </ol>
              </div>
              
              <p style="font-size: 14px; color: #6b7280; margin-top: 20px; font-family: Georgia, 'Times New Roman', Times, serif;">
                If you've already signed your waivers, you can disregard this email.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px; font-family: Georgia, 'Times New Roman', Times, serif;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0; font-family: Georgia, 'Times New Roman', Times, serif;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'admin_payment_failed_alert':
        // Admin notification when a member's payment fails
        const alertAmount = data.amount ? `$${typeof data.amount === 'number' ? data.amount.toFixed(2) : data.amount}` : 'Unknown';
        const alertMemberName = data.memberName || 'Unknown Member';
        const alertMemberEmail = data.memberEmail || '';
        const alertMemberId = data.memberId || '';
        const alertFailureReason = data.failureReason || 'Payment declined';
        const alertSubscriptionType = data.subscriptionType || 'Membership Dues';
        const alertWillRetry = data.willRetry !== false;
        const alertNextRetryDate = data.nextRetryDate ? 
          new Date(data.nextRetryDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : null;
        
        subject = `⚠️ Payment Failed - ${alertMemberName}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">⚠️ Payment Failed Alert</h2>
              
              <div style="background: #fee2e2; border: 2px solid #ef4444; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0 0 10px 0; font-weight: 600; color: #991b1b; font-size: 16px;">
                  A member's payment has failed and requires attention.
                </p>
              </div>
              
              <div style="background: #DEDACE; border: 1px solid #C1B19C; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 15px 0; color: #1C170F; font-family: Georgia, serif;">Payment Details</h3>
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Member</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${alertMemberName}</td>
                  </tr>
                  ${alertMemberEmail ? `
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Email</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${alertMemberEmail}</td>
                  </tr>
                  ` : ''}
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Charge Type</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #1C170F;">${alertSubscriptionType}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Amount</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; font-size: 18px; color: #1C170F;">${alertAmount}</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #88766B;">Reason</td>
                    <td style="padding: 8px 0; font-weight: 600; text-align: right; color: #991b1b;">${alertFailureReason}</td>
                  </tr>
                </table>
              </div>
              
              <div style="background: ${alertWillRetry ? '#fef3c7' : '#fee2e2'}; border: 1px solid ${alertWillRetry ? '#f59e0b' : '#ef4444'}; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <p style="margin: 0; font-weight: 600; color: ${alertWillRetry ? '#92400e' : '#991b1b'};">
                  ${alertWillRetry 
                    ? `⏰ Status: Stripe will automatically retry ${alertNextRetryDate ? `on ${alertNextRetryDate}` : 'in 3-5 days'}`
                    : '❌ Status: No automatic retry scheduled - manual intervention required'}
                </p>
              </div>
              
              ${alertMemberId ? `
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/admin/members/${alertMemberId}" style="${emailStyles.button}">View Member</a>
              </div>
              ` : ''}
              
              <p style="font-size: 14px; color: #6b7280; margin-bottom: 20px;">
                Consider reaching out to the member to help them update their payment method.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Automated Alert</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'membership_cancelled':
        subject = 'Membership Cancellation Confirmation - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                This email confirms that your ${data.membershipTier ? `<strong>${data.membershipTier}</strong> ` : ''}membership at Storm Wellness Club has been cancelled.
              </p>
              
              ${data.cancellationDate ? `
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  Effective Date: ${data.cancellationDate}
                </p>
              </div>
              ` : ''}
              
              ${data.reason ? `
              <p style="font-size: 14px; line-height: 1.8; color: #6b7280; margin-bottom: 20px;">
                <em>Reason: ${data.reason}</em>
              </p>
              ` : ''}
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We appreciate the time you spent as part of our community. Should you wish to rejoin in the future, we would be happy to welcome you back.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions about your cancellation or would like to discuss your options, please don't hesitate to reach out to us at <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a>.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'application_cancelled':
        subject = 'Application Update - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We're writing to let you know that your application to Storm Wellness Club has been cancelled.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you're interested in joining in the future, you're welcome to reapply at any time.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions, please feel free to reach out to us at <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a>.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Best regards,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'incomplete_membership_cancelled':
        subject = 'Membership Update - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We're writing to let you know that your membership setup at Storm Wellness Club was not completed and has been cancelled.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have any questions, please don't hesitate to email us at <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a>.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you'd like to rejoin in the future, you would need to submit a new application.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Best regards,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'guest_pass_promo':
        subject = "You're Invited to Bring a Guest This Month";
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We'd love for you to share the Storm Wellness experience with someone special. This month, you've been gifted a <strong>complimentary guest pass</strong> — on us.
              </p>
              
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif; font-size: 18px;">
                  🎟️ 1 Complimentary Guest Pass
                </p>
                <p style="margin: 10px 0 0 0; color: #6C5D3E; font-size: 14px; font-family: Georgia, serif;">
                  Valid through the end of ${data.expiryMonth || 'this month'}. Includes full gym and amenity access for your guest.
                </p>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Register your guest through your member portal to reserve their visit. It only takes a moment.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/credits" style="${emailStyles.button}">Register Your Guest</a>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'guest_pass_credit_granted':
        subject = 'You Have a Complimentary Guest Pass!';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Great news — you've received <strong>${data.credits_count} complimentary guest pass credit${data.credits_count > 1 ? 's' : ''}</strong> at Storm Wellness Club!
              </p>
              
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif; font-size: 18px;">
                  🎟️ ${data.credits_count} Guest Pass Credit${data.credits_count > 1 ? 's' : ''}
                </p>
                <p style="margin: 10px 0 0 0; color: #6C5D3E; font-size: 14px; font-family: Georgia, serif;">
                  Valid through ${data.expires_date}. Includes full gym and amenity access for your guest.
                </p>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 10px;">
                <strong>How to use your guest pass:</strong>
              </p>
              <ol style="font-size: 15px; line-height: 2; color: #374151; padding-left: 20px;">
                <li>Log in to your member portal</li>
                <li>Go to your Credits page</li>
                <li>Register your guest with their name, email, and phone number</li>
              </ol>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/credits" style="${emailStyles.button}">Register Your Guest</a>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'guest_visit_feedback':
        subject = 'How Was Your Visit to Storm Wellness Club?';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for visiting Storm Wellness Club${data.visitDate ? ' on ' + data.visitDate : ' yesterday'}. We hope you enjoyed your time with us.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We'd love to hear about your experience — what stood out, what you enjoyed most, and anything we could do better. Your feedback helps us continue to elevate the experience for everyone who walks through our doors.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${data.feedbackUrl || BASE_URL + '/guest-feedback?token=' + (data.feedbackToken || '')}" style="${emailStyles.button}">Share Your Feedback</a>
              </div>
              
              <div style="text-align: center; margin: 20px 0;">
                <a href="${BASE_URL}/guest-pass" style="${emailStyles.buttonSecondary}">Book Another Visit</a>
              </div>
              
              <p style="font-size: 15px; line-height: 1.8; color: #6b7280; margin-bottom: 20px; font-style: italic;">
                If you're interested in making Storm Wellness Club part of your routine, we'd love to tell you more about membership.
              </p>
              
              <div style="text-align: center; margin: 20px 0;">
                <a href="${BASE_URL}/memberships" style="${emailStyles.buttonSecondary}">Explore Membership</a>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            <div style="${emailStyles.footer}">
              <p style="${emailStyles.muted}">
                Storm Wellness Club · <a href="${BASE_URL}" style="color: #88766B;">stormwellnessclub.com</a>
              </p>
            </div>
          </div>
        `;
        break;

      case 'soft_launch_hours':
        subject = 'Soft Launch Hours - Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Dear ${data.name || 'Member'},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We're thrilled to welcome you during our soft launch week! Below are our temporary operating hours for <strong>February 16 – 22, 2026</strong>.
              </p>
              
              <div style="${emailStyles.infoBox}">
                <h3 style="margin: 0 0 12px 0; color: #1C170F; font-family: Georgia, serif; font-size: 16px;">🕐 Soft Launch Hours</h3>
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; border-bottom: 1px solid #C1B19C; color: #1C170F;">Monday – Thursday</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #C1B19C; color: #1C170F; text-align: right; font-weight: 600;">7:00 AM – 10:00 PM</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; border-bottom: 1px solid #C1B19C; color: #1C170F;">Friday</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #C1B19C; color: #1C170F; text-align: right; font-weight: 600;">7:00 AM – 8:00 PM</td>
                  </tr>
                  <tr>
                    <td style="padding: 8px 0; color: #1C170F;">Saturday – Sunday</td>
                    <td style="padding: 8px 0; color: #1C170F; text-align: right; font-weight: 600;">7:00 AM – 6:00 PM</td>
                  </tr>
                </table>
              </div>
              
              <p style="font-size: 14px; line-height: 1.6; color: #6b7280; margin-bottom: 20px; font-style: italic;">
                Regular hours will resume after February 22, 2026. We appreciate your flexibility as we fine-tune everything for you.
              </p>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member" style="${emailStyles.button}">Visit Member Portal</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We look forward to seeing you inside Storm Wellness Club.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'staff_invite':
        subject = `You're Invited to Join the Storm Wellness Club Team`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Welcome to the Team, ${data.firstName}!</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                You've been invited to join Storm Wellness Club as <strong>${data.roles}</strong>.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                To get started, create your staff account using the button below. Once your account is created, you'll be taken directly to your staff dashboard with all the tools assigned to your role.
              </p>
              
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  📧 Important: Please create your account using this email address to ensure your role is automatically assigned.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth?staff_invite=true&redirect=/admin" style="${emailStyles.button}">Create Your Staff Account</a>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Welcome aboard,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'team_login_ready': {
        const escT = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        subject = 'Your Storm Wellness Club team login';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${escT(data.firstName)}, your login is ready</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Choose a password to open your schedule. This link works once and expires soon.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${escT(data.passwordUrl)}" style="${emailStyles.button}">Choose my password</a>
              </div>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                After that, sign in any time at <a href="${escT(data.signInUrl)}">${escT(data.signInUrl)}</a> with <strong>${escT(to)}</strong>.
                If the link has expired, <a href="${BASE_URL}/reset-password">request a new one</a>.
              </p>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;
      }

      case 'account_activation_invite':
        subject = 'Access Your Class Passes — Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${data.first_name ? `Hi ${data.first_name}, Your` : 'Your'} Class Passes Are Ready</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for your recent purchase at Storm Wellness Club. To access your class passes and start booking, please create your free account using the button below.
              </p>
              
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  📧 Important: Please create your account using this email address (<strong>${to}</strong>) to ensure your purchases are automatically linked.
                </p>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/auth?redirect=/portal" style="${emailStyles.button}">Create Your Account</a>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Once your account is set up, you'll be able to:
              </p>
              <ul style="color: #374151; line-height: 2; padding-left: 20px;">
                <li>View and manage your class passes</li>
                <li>Browse and book available classes</li>
                <li>Track your booking history</li>
              </ul>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Welcome,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'society_guest_approved_host':
      case 'society_guest_welcome': {
        const escS = (v: unknown) => String(v ?? '')
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;').slice(0, 200);
        const isHost = type === 'society_guest_approved_host';
        const hostName = escS(data.hostName) || 'A member';
        const guestName = escS(data.guestName) || 'there';
        const signupUrl = `${BASE_URL}/auth?mode=signup&email=${encodeURIComponent(String(to || ''))}`;
        subject = isHost
          ? `Your guest seat for ${guestName} is confirmed — Higher Self Society`
          : `${hostName} reserved a seat for you at Higher Self Society`;
        const bodyHtml = isHost
          ? `<h2 style="${emailStyles.heading}">Dear ${hostName},</h2>
             <p style="font-size:16px;line-height:1.8;color:#374151;">Your guest seat for <strong>${guestName}</strong> in the Higher Self Society founding circle is confirmed.</p>
             <p style="font-size:16px;line-height:1.8;color:#374151;">We've sent ${guestName} a welcome note, and they'll receive the same reading selections and gathering details you do.</p>`
          : `<h2 style="${emailStyles.heading}">Dear ${guestName},</h2>
             <p style="font-size:16px;line-height:1.8;color:#374151;">${hostName} has reserved a guest seat for you in the Higher Self Society, the founding reading circle at Storm Wellness Club.</p>
             <p style="font-size:16px;line-height:1.8;color:#374151;">We gather one Thursday evening a month, 7:00 to 9:00 PM, at 18340 Middlebelt Rd, Livonia. You'll receive our book selection and gathering dates by email.</p>
             ${data.waiverSigned
               ? `<p style="font-size:15px;line-height:1.8;color:#374151;">Your liability waiver is already on file, so there's nothing more you need to do.</p>`
               : `<p style="font-size:15px;line-height:1.8;color:#374151;">Before the first gathering, please create your account with this email and sign the liability waiver.</p>
                  <div style="text-align:center;margin:24px 0;"><a href="${signupUrl}" style="${emailStyles.button}">Create Account &amp; Sign Waiver</a></div>`}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              ${bodyHtml}
              <p style="font-size:14px;color:#6b7280;">Questions? Reply to this email or call (248) 232-8487.</p>
              <div style="margin-top:40px;padding-top:20px;border-top:1px solid #e5e7eb;">
                <p style="font-style:italic;color:#6b7280;margin-bottom:5px;">With warmth,</p>
                <p style="font-weight:600;color:#1f2937;margin:0;">The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>`;
        break;
      }
      case 'guest_pass_invite': {
        const escI = (v: unknown) => String(v ?? '')
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;').slice(0, 200);
        const guestName = escI(data.guestName) || 'there';
        const memberName = escI(data.memberName) || 'A member';
        const visitDate = escI(data.visitDate);
        const signupUrl = `${BASE_URL}/auth?mode=signup&email=${encodeURIComponent(String(to || ''))}`;
        subject = `${memberName} invited you to Storm Wellness Club`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${guestName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                ${memberName} has invited you to visit Storm Wellness Club as their guest — it's complimentary, courtesy of their membership.
              </p>
              <div style="${emailStyles.successBox}">
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr><td style="padding: 8px 0; color: #6C5D3E;">Visit date</td><td style="padding: 8px 0; color: #1C170F; text-align: right; font-weight: 600;">${visitDate}</td></tr>
                  <tr><td style="padding: 8px 0; color: #6C5D3E;">Address</td><td style="padding: 8px 0; color: #1C170F; text-align: right;">18340 Middlebelt Rd, Livonia, MI 48152</td></tr>
                  <tr><td style="padding: 8px 0; color: #6C5D3E;">Hours</td><td style="padding: 8px 0; color: #1C170F; text-align: right;">Mon–Thu 6:30 AM–11 PM · Fri 6:30 AM–8 PM · Sat–Sun 8 AM–7 PM</td></tr>
                </table>
              </div>
              <p style="font-size: 15px; line-height: 1.8; color: #374151;">
                Save time at the front desk: create your account with this email and sign the liability waiver before you arrive.
              </p>
              <div style="text-align: center; margin: 24px 0;">
                <a href="${signupUrl}" style="${emailStyles.button}">Create Account &amp; Sign Waiver</a>
              </div>
              <p style="font-size: 14px; color: #6b7280;">Just check in at the front desk with your name when you arrive. Questions? Call (248) 232-8487.</p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">See you soon,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;
      }

      case 'guest_pass_purchase_confirmation':
        subject = 'Your Guest Pass is Confirmed — Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Thank You, ${data.name || 'Guest'}!</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Your guest pass purchase has been confirmed. We're looking forward to welcoming you to Storm Wellness Club.
              </p>
              
              <div style="${emailStyles.successBox}">
                <h3 style="margin: 0 0 12px 0; color: #1C170F; font-family: Georgia, serif; font-size: 16px;">🎫 Guest Pass Details</h3>
                <table style="width: 100%; border-collapse: collapse; font-family: Georgia, serif;">
                  <tr>
                    <td style="padding: 8px 0; border-bottom: 1px solid #C1B19C; color: #6C5D3E;">Guest Name</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #C1B19C; color: #1C170F; text-align: right; font-weight: 600;">${data.name || 'Guest'}</td>
                  </tr>
                  ${data.visitDate ? `
                  <tr>
                    <td style="padding: 8px 0; border-bottom: 1px solid #C1B19C; color: #6C5D3E;">Visit Date</td>
                    <td style="padding: 8px 0; border-bottom: 1px solid #C1B19C; color: #1C170F; text-align: right; font-weight: 600;">${data.visitDate}</td>
                  </tr>
                  ` : ''}
                  <tr>
                    <td style="padding: 8px 0; color: #6C5D3E;">Amount Paid</td>
                    <td style="padding: 8px 0; color: #1C170F; text-align: right; font-weight: 600;">$${data.amountPaid || '60.00'}</td>
                  </tr>
                </table>
              </div>
              
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  📍 What to Expect
                </p>
                <ul style="color: #374151; line-height: 2; padding-left: 20px; margin: 10px 0 0 0;">
                  <li>Full access to the gym floor and amenities</li>
                  <li>Locker room and shower facilities</li>
                  <li>Access to our wellness amenities (subject to availability)</li>
                </ul>
              </div>
              
              <p style="font-size: 15px; line-height: 1.8; color: #6b7280; margin-bottom: 20px;">
                Please check in at the front desk upon arrival. A team member will be happy to show you around.
              </p>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">See you soon,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getReceiptFooter()}
          </div>
        `;
        break;

      case 'payment_link_welcome':
        subject = 'Your Purchase is Confirmed — Set Up Your Account';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${data.name || 'there'},</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for your purchase! Your <strong>${data.productLabel || 'service'}</strong> has been confirmed.
              </p>

              <div style="${emailStyles.successBox}">
                <p style="margin: 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  ✓ Purchase confirmed: ${data.productLabel || 'Service'}
                </p>
              </div>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We've created an account for you so you can manage your passes, sign your waiver, and book classes. Set your password below to get started:
              </p>

              <div style="text-align: center; margin: 30px 0;">
                <a href="${data.resetUrl || BASE_URL + '/reset-password'}" style="${emailStyles.button}">Set Your Password</a>
              </div>

              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Once your account is set up, you'll be able to:
              </p>
              <ul style="color: #374151; line-height: 2; padding-left: 20px;">
                <li>View and use your class passes</li>
                <li>Sign your liability waiver online</li>
                <li>Browse and book available classes</li>
                <li>Track your purchase and booking history</li>
                <li>Apply for a full membership when you're ready</li>
              </ul>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Welcome,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'referral_invite':
        subject = `${data.referrerName} invited you to Storm Wellness Club`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">You've Been Invited</h2>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Your friend <strong>${data.referrerName}</strong> thinks you'd love Storm Wellness Club — and we think so too.
              </p>
              
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Storm is a members-only wellness club built for people who value intention, depth, and an environment that supports the whole person — physically, mentally, and through recovery.
              </p>
              
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0 0 10px 0; font-weight: 600; color: #1C170F; font-family: Georgia, serif;">
                  What awaits you at Storm:
                </p>
                <ul style="margin: 0; padding-left: 20px; color: #374151; font-family: Georgia, serif; line-height: 2;">
                  <li>State-of-the-art fitness & recovery facilities</li>
                  <li>Red Light Therapy & Dry Cryotherapy</li>
                  <li>Reformer Pilates, Cycling & Heated Yoga</li>
                  <li>Full-service spa & wellness cafe</li>
                </ul>
              </div>
              
              <div style="text-align: center; margin: 30px 0;">
                <a href="${data.referralLink}" style="${emailStyles.button}">Apply Now</a>
              </div>
              
              <div style="${emailStyles.successBox}">
                <p style="margin: 0; text-align: center; font-family: Georgia, serif; color: #1C170F;">
                  Your personal referral code: <strong style="letter-spacing: 1px;">${data.referralCode}</strong>
                </p>
              </div>
              
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'referral_notification':
        subject = `New Referral: ${data.referrerName} referred ${data.referredName}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">New Member Referral</h2>
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0 0 8px 0; font-family: Georgia, serif; color: #1C170F;">
                  <strong>Referred by:</strong> ${data.referrerName}
                </p>
                <p style="margin: 0 0 8px 0; font-family: Georgia, serif; color: #1C170F;">
                  <strong>Referred person:</strong> ${data.referredName}
                </p>
                <p style="margin: 0; font-family: Georgia, serif; color: #1C170F;">
                  <strong>Email:</strong> ${data.referredEmail}
                </p>
              </div>
              <p style="font-size: 14px; color: #6b7280; font-family: Georgia, serif;">
                An invitation email has been sent to the referred person automatically.
              </p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;

      case 'spa_checkout_resume': {
        const nm = data.name && String(data.name).trim() ? String(data.name).trim().split(' ')[0] : '';
        const when = [data.visitDate, data.visitTime].filter(Boolean).join(' at ');
        const link = `${BASE_URL}/spa${data.category ? '?category=' + encodeURIComponent(String(data.category)) : ''}`;
        subject = 'Complete your Spa Aella booking';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              ${nm ? `<h2 style="${emailStyles.heading}">${nm},</h2>` : ''}
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Your ${data.serviceName || 'Spa Aella treatment'}${when ? ' on ' + when : ''} is just one step from confirmed.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${link}" style="${emailStyles.button}">Complete My Booking</a>
              </div>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                We look forward to welcoming you.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-weight: 600; color: #1f2937; margin: 0;">Spa Aella at Storm Wellness Club</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'spa_review_request': {
        const reviewUrl = data.reviewUrl || `${BASE_URL}/review/spa/${data.token}`;
        const greetingName = data.name && String(data.name).trim() ? String(data.name).trim() : 'there';
        const visitLine = data.serviceName
          ? `your ${data.serviceName} visit${data.visitDate ? ' on ' + data.visitDate : ''}`
          : `your recent visit${data.visitDate ? ' on ' + data.visitDate : ''}`;
        subject = 'How was your visit to Storm Wellness Club?';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${greetingName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Thank you for ${visitLine}. We hope it was restorative.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                If you have a moment, we'd love to hear how it went — your reflection helps us care for every guest who walks through our doors.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${reviewUrl}" style="${emailStyles.button}">Leave a Review</a>
              </div>
              <p style="font-size: 13px; line-height: 1.6; color: #9ca3af; margin-top: 30px; text-align: center;">
                This link is private to your appointment and expires in 90 days.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
                <p style="font-style: italic; color: #6b7280; margin-bottom: 5px;">Warmly,</p>
                <p style="font-weight: 600; color: #1f2937; margin: 0;">The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'dunning_day_0': {
        const firstName = data.first_name || data.name || 'Member';
        const amountStr = data.amount ? `$${Number(data.amount).toFixed(2)}` : 'your monthly Storm membership payment';
        const reasonStr = data.decline_reason || data.failureReason || 'the card on file could not be charged';
        const updateUrl = `${BASE_URL}/member/payment-methods${data.invoice_id ? `?retry=${encodeURIComponent(data.invoice_id)}` : ''}`;
        subject = 'A note regarding your Storm membership payment';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                Your monthly Storm membership payment of ${amountStr} was unable to be processed today (${reasonStr}). Your account is currently past due, and member privileges &mdash; including monthly credits and member pricing &mdash; are paused until the balance is resolved.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 10px;">
                You may update your payment method at any time:
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${updateUrl}" style="${emailStyles.button}">Update Payment Method</a>
              </div>
              <p style="font-style: italic; ${emailStyles.muted} margin-top: 30px;">
                For assistance, email <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a> or message Member Services from your portal.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'dunning_recovered': {
        const firstName = data.first_name || data.name || 'Member';
        const amountStr = data.amount ? `$${Number(data.amount).toFixed(2)}` : 'your outstanding balance';
        subject = 'Payment received \u2014 welcome back';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                Your payment of ${amountStr} has been received and your Storm membership is once again in good standing. Full member privileges have been restored.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                Thank you, and we look forward to seeing you at the Club.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'dunning_day_1': {
        const firstName = data.first_name || data.name || 'Member';
        const amountStr = data.amount ? `$${Number(data.amount).toFixed(2)}` : 'your outstanding balance';
        const failedDateStr = data.failed_date || 'the original billing date';
        const updateUrl = `${BASE_URL}/member/payment-methods${data.invoice_id ? `?retry=${encodeURIComponent(data.invoice_id)}` : ''}`;
        subject = 'Your Storm account remains past due';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                A brief reminder that the outstanding balance of ${amountStr} from ${failedDateStr} has not yet been resolved. Your account remains past due.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${updateUrl}" style="${emailStyles.button}">Resolve Balance</a>
              </div>
              <p style="font-style: italic; ${emailStyles.muted} margin-top: 30px;">
                For assistance, email <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a> or message Member Services from your portal.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'dunning_day_3': {
        const firstName = data.first_name || data.name || 'Member';
        const amountStr = data.amount ? `$${Number(data.amount).toFixed(2)}` : 'your outstanding balance';
        const failedDateStr = data.failed_date || 'the original billing date';
        const updateUrl = `${BASE_URL}/member/payment-methods${data.invoice_id ? `?retry=${encodeURIComponent(data.invoice_id)}` : ''}`;
        subject = 'Past due \u2014 action required to preserve your Storm membership';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                Your Storm membership has been past due for three days. Member privileges remain suspended, and an outstanding balance of ${amountStr} is owed from ${failedDateStr}.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                Per the terms of your membership agreement, contractual dues continue to accrue while your account is in arrears and remain your responsibility regardless of access. Should the balance remain unresolved, your acceptance into the Club may be forfeited &mdash; at which point reinstatement would require submitting a new application for review.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 10px;">
                We would be glad to keep your standing intact. Resolving the balance restores full benefits immediately:
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${updateUrl}" style="${emailStyles.button}">Update Payment Method</a>
              </div>
              <p style="font-style: italic; ${emailStyles.muted} margin-top: 30px;">
                For assistance, email <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a> or message Member Services from your portal.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'dunning_day_5': {
        const firstName = data.first_name || data.name || 'Member';
        const amountStr = data.amount ? `$${Number(data.amount).toFixed(2)}` : 'your outstanding balance';
        const failedDateStr = data.failed_date || 'the original billing date';
        const updateUrl = `${BASE_URL}/member/payment-methods${data.invoice_id ? `?retry=${encodeURIComponent(data.invoice_id)}` : ''}`;
        subject = 'Action required: Storm membership in arrears';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                Your account has now been past due for five days. Despite our prior attempts to process payment, the ${amountStr} balance from ${failedDateStr} remains outstanding.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                We kindly ask that you update your payment method at your earliest convenience to bring your account current and restore the full benefits of membership.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${updateUrl}" style="${emailStyles.button}">Update Payment Method</a>
              </div>
              <p style="font-style: italic; ${emailStyles.muted} margin-top: 30px;">
                For assistance, email <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a> or message Member Services from your portal.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'dunning_day_7': {
        const firstName = data.first_name || data.name || 'Member';
        const amountStr = data.amount ? `$${Number(data.amount).toFixed(2)}` : 'your outstanding balance';
        const failedDateStr = data.failed_date || 'the original billing date';
        const updateUrl = `${BASE_URL}/member/payment-methods${data.invoice_id ? `?retry=${encodeURIComponent(data.invoice_id)}` : ''}`;
        subject = 'Immediate Action Required';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                We have made several attempts over the past week to resolve the ${amountStr} balance outstanding on your Storm membership since ${failedDateStr}. Per your membership agreement, dues continue to accrue and remain your contractual responsibility. To preserve your standing at the Club and avoid further review of your membership, we ask that you take a moment to resolve the balance today:
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${updateUrl}" style="${emailStyles.button}">Resolve Balance</a>
              </div>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-top: 20px;">
                Should circumstances warrant a conversation about your account, we welcome you to reach us directly at <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a> or through Member Services in your portal.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'renewal_monthly_dues_3day':
      case 'renewal_annual_dues_14day':
      case 'renewal_annual_fee_14day':
      case 'renewal_annual_fee_3day': {
        const firstName = data.first_name || data.name || 'Member';
        const updateUrl = `${BASE_URL}/member/payment-methods`;
        // Wording lives in _shared/renewalEmailCopy.ts (tested; never says "renews").
        const copy = renewalReminderCopy(type, data);
        subject = copy.subject;
        const body = copy.body;

        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                ${body}
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 10px;">
                To review or update the payment method on file:
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${updateUrl}" style="${emailStyles.button}">Update Payment Method</a>
              </div>
              <p style="font-style: italic; ${emailStyles.muted} margin-top: 30px;">
                For assistance, email <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a> or message Member Services from your portal.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'sponsored_membership_ending': {
        const copy = sponsoredEndingCopy(data);
        subject = copy.subject;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${copy.greeting}</h2>
              ${copy.paragraphs.map((p) => `<p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">${p}</p>`).join('')}
              ${copy.applyUrl ? `<div style="text-align: center; margin: 30px 0;"><a href="${copy.applyUrl}" style="${emailStyles.button}">${copy.button}</a></div>` : ''}
              <p style="font-style: italic; ${emailStyles.muted} margin-top: 30px;">
                Questions? Email <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a>.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'past_due_formal_notice': {
        const firstName = data.first_name || 'Member';
        const lastName = data.last_name || '';
        const memberEmail = data.member_email || to;
        const tier = data.tier || 'Membership';
        const totalOwed = Number(data.total_owed || 0).toFixed(2);
        const monthsLate = data.months_late ?? '—';
        const oldestDueDate = data.oldest_due_date || '—';
        const cardBrand = data.card_brand || 'card on file';
        const last4 = data.card_last4 ? `ending in ${data.card_last4}` : '(no card on file)';
        const lastAttemptDate = data.last_attempt_date || '—';
        const invoices: Array<{ period: string; amount: number | string; days_overdue?: number | string }> = Array.isArray(data.unpaid_invoices) ? data.unpaid_invoices : [];
        const portalUrl = `${BASE_URL}/member/payment-methods`;

        const itemsHtml = invoices.length
          ? `<table style="width:100%; border-collapse: collapse; margin: 10px 0;">
              <thead>
                <tr style="background:#DEDACE;">
                  <th align="left" style="padding:8px; border:1px solid #C1B19C; font-family:Georgia,serif; font-size:14px;">Period</th>
                  <th align="right" style="padding:8px; border:1px solid #C1B19C; font-family:Georgia,serif; font-size:14px;">Amount</th>
                  <th align="right" style="padding:8px; border:1px solid #C1B19C; font-family:Georgia,serif; font-size:14px;">Days Overdue</th>
                </tr>
              </thead>
              <tbody>
                ${invoices.map(inv => `
                  <tr>
                    <td style="padding:8px; border:1px solid #C1B19C; font-family:Georgia,serif; font-size:14px;">${inv.period}</td>
                    <td align="right" style="padding:8px; border:1px solid #C1B19C; font-family:Georgia,serif; font-size:14px;">$${Number(inv.amount).toFixed(2)}</td>
                    <td align="right" style="padding:8px; border:1px solid #C1B19C; font-family:Georgia,serif; font-size:14px;">${inv.days_overdue ?? '—'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>`
          : '';

        subject = 'Past-Due Membership Balance — Immediate Payment Required';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${firstName} ${lastName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                Our records indicate that your Storm Wellness Club membership account is past due. Despite multiple billing attempts, the following balance remains outstanding:
              </p>
              <div style="${emailStyles.warningBox}">
                <p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Account:</strong> ${memberEmail}</p>
                <p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Membership Tier:</strong> ${tier}</p>
                <p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Outstanding Balance:</strong> $${totalOwed}</p>
                <p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Months Past Due:</strong> ${monthsLate} (since ${oldestDueDate})</p>
                <p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Card on File:</strong> ${cardBrand} ${last4} — last declined ${lastAttemptDate}</p>
              </div>
              ${itemsHtml ? `<p style="font-size:16px; color:#1C170F; margin-bottom:6px;"><strong>Itemized balance:</strong></p>${itemsHtml}` : ''}
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-top: 24px;">
                Per the Membership Agreement you signed at enrollment, you are responsible for all monthly dues for the duration of your membership term, regardless of usage or attendance.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-top: 20px;">
                <strong>Required action within 7 days of this notice:</strong><br/>
                Remit the full balance of <strong>$${totalOwed}</strong> by updating your payment method and authorizing the charge at the link below, or by contacting our billing office directly.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${portalUrl}" style="${emailStyles.button}">Pay Outstanding Balance</a>
              </div>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-top: 20px;">
                <strong>Failure to resolve this balance will result in:</strong>
              </p>
              <ol style="font-size: 15px; line-height: 1.8; color: #1C170F; padding-left: 22px;">
                <li>Assessment of a <strong>$25 late fee</strong> per outstanding month, added to your balance.</li>
                <li><strong>Revocation of membership acceptance</strong>, including loss of any founding-member status, tier benefits, accrued credits, and class reservations.</li>
                <li>Continued responsibility for the <strong>full unpaid balance</strong>, which will be referred to a third-party collections agency and reported accordingly.</li>
                <li>Permanent forfeiture of eligibility to re-apply for membership at Storm Wellness Club.</li>
              </ol>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-top: 20px;">
                Cancellation of your membership does not release you from amounts already owed for periods in which your membership was active.
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-top: 20px;">
                If you believe this notice is in error, or if you wish to discuss a payment arrangement, contact our billing office immediately at <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a> or reply to this email.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">Sincerely,</p>
                <p style="font-weight: 600; color: #1C170F; margin: 4px 0 0;">Storm Wellness Club — Billing Office</p>
                <p style="color: #88766B; font-size: 13px; margin: 4px 0 0;">stormwellnessclub.com</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'pt_card_on_file_link': {
        // Owner-approved wording (December 26, 2026). Do not reword.
        const name = String(data.name || '').replace(/[<>&"]/g, '');
        const setupUrl = String(data.setup_url || '');
        if (!name || !/^https:\/\/stormwellnessclub\.com\/add-card\?t=[0-9a-f]+$/.test(setupUrl)) throw new Error('Card link email needs a name and a club card link');
        subject = 'Add a card on file — Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Hi ${name}, please add a card on file for your personal training payments using the secure link below. Thank you, Storm Wellness Club.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${setupUrl}" style="${emailStyles.button}">Add Card on File</a>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'nonmember_card_setup_link': {
        const name = data.name || 'there';
        const setupUrl = data.setup_url;
        subject = 'Add a card on file — Storm Wellness Club';
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${name},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 20px;">
                Storm Wellness Club would like you to add a card on file. Your card is securely stored with Stripe and only charged for services you book or purchases you approve.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${setupUrl}" style="${emailStyles.button}">Add Card on File</a>
              </div>
              <p style="font-size: 14px; line-height: 1.6; color: #6b7280; margin-bottom: 20px;">
                This secure link opens a Stripe-hosted form. If the button doesn't work, copy and paste this URL into your browser:<br/>
                <span style="word-break: break-all; color: #374151;">${setupUrl}</span>
              </p>
              <p style="font-size: 13px; color: #9ca3af; margin-top: 30px;">
                If you didn't expect this email, you can safely ignore it.
              </p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }



      case 'kids_care_pass_ended': {
        const firstName = data.first_name || 'there';
        const usedUp = data.reason === 'used_up';
        const endedDate = data.ended_date || '';
        const buyUrl = `${BASE_URL}/member/kids-care`;
        subject = usedUp
          ? 'You have used all the sessions on your Kids Care pass'
          : 'Your Kids Care pass has ended';
        const lead = usedUp
          ? 'You have used all the sessions on your Kids Care pass. Thank you for trusting us with your little ones.'
          : `Your Kids Care pass ended${endedDate ? ` on <strong>${endedDate}</strong>` : ''}. Thank you for trusting us with your little ones.`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                ${lead}
              </p>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                Kids Care passes don't renew on their own, so you're never charged without choosing to. Whenever you'd like to keep booking, you can buy a new pass in your portal. Your children's details are saved, so there's nothing to fill out again.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${buyUrl}" style="${emailStyles.button}">Buy a New Kids Care Pass</a>
              </div>
              <p style="font-style: italic; ${emailStyles.muted} margin-top: 30px;">
                Questions? Email <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a> or message us from your portal.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">&mdash; The Storm Wellness Club Team</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'card_expiring': {
        const firstName = data.first_name || 'Member';
        const cardBrand = data.card_brand || 'Card';
        const last4 = data.card_last4 || '••••';
        const expMonth = String(data.exp_month ?? '').padStart(2, '0');
        const expYear = String(data.exp_year ?? '').slice(-2);
        // Card expiry is easy to misread as the membership ending: the wording
        // (_shared/renewalEmailCopy.ts) says plainly that only the card is affected.
        const nextBillingDate = formatLongDate(data.next_billing_date) || 'your next billing date';
        const nextAmount = data.next_amount != null ? `$${Number(data.next_amount).toFixed(2)}` : null;
        const portalUrl = `${BASE_URL}/member/payment-methods`;
        const cardCopy = cardExpiringCopy(data);

        subject = cardCopy.subject;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Hi ${firstName},</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-bottom: 20px;">
                ${cardCopy.intro} ${cardCopy.urgency}
              </p>
              <div style="${emailStyles.warningBox}">
                <p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Card:</strong> ${cardBrand} ending in ${last4}</p>
                <p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Expires:</strong> ${expMonth}/${expYear}</p>
                ${nextAmount ? `<p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Next charge:</strong> ${nextBillingDate} — ${nextAmount}</p>` : `<p style="margin:4px 0; font-family:Georgia,serif; color:#1C170F;"><strong>Next charge:</strong> ${nextBillingDate}</p>`}
              </div>
              <p style="font-size: 16px; line-height: 1.8; color: #1C170F; margin-top: 20px;">
                If your bank has already sent you a replacement card, adding it in your portal takes less than a minute.
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${portalUrl}" style="${emailStyles.button}">Update Payment Method</a>
              </div>
              <p style="font-size: 15px; line-height: 1.7; color: #1C170F; margin-top: 20px;">
                Questions? Reply to this email or contact us at <a href="mailto:admin@stormwellnessclub.com" style="${emailStyles.link}">admin@stormwellnessclub.com</a>.
              </p>
              <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #C1B19C;">
                <p style="font-weight: 600; color: #1C170F; margin: 0;">— Storm Wellness Club</p>
                <p style="color: #88766B; font-size: 13px; margin: 4px 0 0;">stormwellnessclub.com</p>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'waitlist_joined': {
        subject = `You're on the waitlist — ${data.className}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">You're on the Waitlist</h2>
              <p>We've added you to the waitlist for <strong>${data.className}</strong> on <strong>${data.date}</strong> at <strong>${data.time}</strong>${data.position ? `. You're #${data.position} in line.` : '.'}</p>
              <div style="${emailStyles.infoBox}">
                <p style="margin: 0; color: #1C170F; font-size: 14px;">
                  If a spot opens, we'll text and email you and your held credit will be applied automatically. If the spot doesn't open, your credit will be refunded.
                </p>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/member/bookings" style="${emailStyles.button}">View My Bookings</a>
              </div>
              <p style="margin: 30px 0 5px 0; color: #1C170F;">— The Storm Wellness Club Team</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'spa_appointment_confirmation': {
        // previousTime set = staff moved the appointment; same email, worded as a time update.
        subject = data.previousTime ? `Updated time — ${data.service} on ${data.date}` : `Spa appointment confirmed — ${data.service}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">${data.previousTime ? 'Your Appointment Time Has Changed' : 'Appointment Confirmed ✓'}</h2>
              ${data.previousTime ? `<p>Your appointment has moved from <strong>${data.previousTime}</strong> to <strong>${data.time}</strong>. Here are your updated details:</p>` : `<p>Looking forward to seeing you. Here are the details:</p>`}
              ${data.guestCheckout ? `<p>Your booking is confirmed. Before your visit, please complete your intake and booking waiver.</p>` : ''}
              ${data.guestCheckout && data.accountSetupUrl ? `<div style="border:1px solid #e5e0d6; border-radius:8px; padding:16px; margin:16px 0;"><p style="margin:0 0 6px 0; font-weight:600;">Next step: set up your account</p><p style="margin:0 0 12px 0; font-size:14px; color:#4B4537;">You booked without an account. Use the email you booked with and choose a password to view, change, or cancel your appointment.</p><a href="${data.accountSetupUrl}" style="display:inline-block; background:#1C170F; color:#F5EFE6; padding:10px 18px; border-radius:6px; text-decoration:none; font-weight:600;">Set up your account</a></div>` : ''}
              <div style="background: #f9fafb; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr><td style="padding: 8px 0; color: #6b7280;">Service</td><td style="padding: 8px 0; font-weight: 600;">${data.service}</td></tr>
                  <tr><td style="padding: 8px 0; color: #6b7280;">Date</td><td style="padding: 8px 0; font-weight: 600;">${data.date}</td></tr>
                  <tr><td style="padding: 8px 0; color: #6b7280;">Time</td><td style="padding: 8px 0; font-weight: 600;">${data.time}</td></tr>
                  ${data.duration ? `<tr><td style="padding: 8px 0; color: #6b7280;">Duration</td><td style="padding: 8px 0; font-weight: 600;">${data.duration} min</td></tr>` : ''}
                </table>
              </div>
              <div style="background: #FEF8E7; border-left: 3px solid #D4A84B; border-radius: 6px; padding: 14px 16px; margin: 20px 0;">
                <p style="margin: 0 0 4px 0; font-weight: 600; color: #1C170F; font-size: 14px;">Arrival</p>
                <p style="margin: 0; color: #4B4537; font-size: 13px; line-height: 1.5;">${spaArrivalNote(data.intakeKind)}</p>
              </div>
              ${!spaCancellationExempt(data.service) ? `<p style="font-size:13px;line-height:1.6;">${SPA_CANCELLATION_NOTICE}</p>` : ''}
              ${data.depositCents > 0 ? `<p>Your $${(data.depositCents/100).toFixed(2)} appointment hold is applied to your treatment total when you visit.</p>` : ''}
              ${data.setupUrlPath ? `
              <div style="background: #FEF8E7; border-left: 3px solid #B8A068; border-radius: 6px; padding: 14px 16px; margin: 20px 0;">
                <p style="margin: 0 0 6px 0; font-weight: 600; color: #1C170F; font-size: 14px;">Before your visit — a few quick steps</p>
                <p style="margin: 0 0 4px 0; color: #4B4537; font-size: 13px; line-height: 1.5;">1. Create your Storm Wellness Club account using this email address.</p>
                <p style="margin: 0 0 4px 0; color: #4B4537; font-size: 13px; line-height: 1.5;">2. Sign the liability waiver in your account.</p>
                <p style="margin: 0 0 4px 0; color: #4B4537; font-size: 13px; line-height: 1.5;"><strong>3. Add a card on file — a card is needed to reserve your appointment.</strong> Go to Payment Methods in your account.</p>
                ${data.needsIntake ? `<p style="margin: 0 0 4px 0; color: #4B4537; font-size: 13px; line-height: 1.5;">4. Complete your ${intakeCopy(data.intakeKind).step} — you'll find it with your appointment.</p>` : ''}
                <p style="margin: 0 0 12px 0; color: #4B4537; font-size: 13px; line-height: 1.5;">Your appointment will appear in your account automatically.</p>
                <a href="${BASE_URL}${data.setupUrlPath}" style="${emailStyles.button}">Create Account &amp; Sign Waiver</a>
              </div>` : ''}
              ${data.needsCard && !data.setupUrlPath ? `
              <div style="background: #FEF8E7; border-left: 3px solid #B8A068; border-radius: 6px; padding: 14px 16px; margin: 20px 0;">
                <p style="margin: 0 0 6px 0; font-weight: 600; color: #1C170F; font-size: 14px;">Card needed to reserve your appointment</p>
                <p style="margin: 0 0 12px 0; color: #4B4537; font-size: 13px; line-height: 1.5;">Please add a card on file before your visit. It is stored securely with Stripe.</p>
                <a href="${BASE_URL}${data.cardUrlPath || '/portal/payment-methods'}" style="${emailStyles.button}">Add Card on File</a>
              </div>` : ''}
              ${data.needsIntake && !data.setupUrlPath ? `
              <div style="background: #F3F7F4; border-left: 3px solid #6C8C74; border-radius: 6px; padding: 14px 16px; margin: 20px 0;">
                <p style="margin: 0 0 4px 0; font-weight: 600; color: #1C170F; font-size: 14px;">${intakeCopy(data.intakeKind).title}</p>
                <p style="margin: 0 0 12px 0; color: #4B4537; font-size: 13px; line-height: 1.5;">${intakeCopy(data.intakeKind).body}</p>
                <a href="${BASE_URL}${data.intakeUrlPath || (data.bookingsPath || '/portal/bookings')}" style="${emailStyles.button}">${intakeCopy(data.intakeKind).button}</a>
                <p style="margin: 12px 0 0 0; color: #4B4537; font-size: 12px; line-height: 1.5;">If the button doesn't work, sign in to your account dashboard and open <strong>My Bookings</strong> — your appointment there has a "Complete Intake Form" button on it.</p>
              </div>` : ''}
              ${preparationHtml(data.preparation, data.preparationUrlPath ? `${BASE_URL}${data.preparationUrlPath}` : null)}
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}${data.bookingsPath || '/member/bookings'}" style="${emailStyles.button}">View My Appointments</a>
              </div>

              <p style="margin: 30px 0 5px 0; color: #1C170F;">— The Storm Wellness Club Team</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'spa_appointment_reminder': {
        const when = data.window === '2h' ? 'in 2 hours' : 'tomorrow';
        subject = `Reminder — your spa appointment is ${when}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Reminder: ${data.service}</h2>
              <p>This is a friendly reminder that your appointment is <strong>${when}</strong>.</p>
              ${data.intakeKind === 'body_wrap' ? `<div style="background: #FEF8E7; border-left: 3px solid #D4A84B; border-radius: 6px; padding: 14px 16px; margin: 20px 0;"><p style="margin: 0 0 4px 0; font-weight: 600; color: #1C170F; font-size: 14px;">Arrival</p><p style="margin: 0; color: #4B4537; font-size: 13px; line-height: 1.5;">${spaArrivalNote(data.intakeKind)}</p></div>` : ''}
              <div style="background: #f9fafb; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr><td style="padding: 8px 0; color: #6b7280;">Service</td><td style="padding: 8px 0; font-weight: 600;">${data.service}</td></tr>
                  <tr><td style="padding: 8px 0; color: #6b7280;">Date</td><td style="padding: 8px 0; font-weight: 600;">${data.date}</td></tr>
                  <tr><td style="padding: 8px 0; color: #6b7280;">Time</td><td style="padding: 8px 0; font-weight: 600;">${data.time}</td></tr>
                  ${data.provider ? `<tr><td style="padding: 8px 0; color: #6b7280;">With</td><td style="padding: 8px 0; font-weight: 600;">${data.provider}</td></tr>` : ''}
                </table>
              </div>
              ${data.needsIntake ? `
              <div style="background: #F3F7F4; border-left: 3px solid #6C8C74; border-radius: 6px; padding: 14px 16px; margin: 20px 0;">
                <p style="margin: 0 0 4px 0; font-weight: 600; color: #1C170F; font-size: 14px;">${intakeCopy(data.intakeKind).reminderTitle}</p>
                <p style="margin: 0 0 12px 0; color: #4B4537; font-size: 13px; line-height: 1.5;">${intakeCopy(data.intakeKind).reminderBody}</p>
                <a href="${BASE_URL}${data.intakeUrlPath || (data.bookingsPath || '/portal/bookings')}" style="${emailStyles.button}">${intakeCopy(data.intakeKind).button}</a>
                <p style="margin: 12px 0 0 0; color: #4B4537; font-size: 12px; line-height: 1.5;">If the button doesn't work, sign in to your account dashboard and open <strong>My Bookings</strong> — your appointment there has a "Complete Intake Form" button on it.</p>
              </div>` : ''}
              ${preparationHtml(data.preparation, data.preparationUrlPath ? `${BASE_URL}${data.preparationUrlPath}` : null)}
              <p style="${emailStyles.muted}">Need to reschedule? <a href="${BASE_URL}${data.bookingsPath || '/member/bookings'}" style="${emailStyles.link}">Manage your appointment</a>.</p>

              <p style="margin: 30px 0 5px 0; color: #1C170F;">— The Storm Wellness Club Team</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'spa_setup_reminder': {
        // Owner-approved wording; names only the steps still missing (computed in _shared/spaSetupCopy.ts).
        const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        subject = String(data.subject || 'Please complete your set-up to hold your appointment');
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <p>Hi ${esc(data.firstName) || 'there'},</p>
              <p>Your <strong>${esc(data.service)}</strong> is ${esc(data.when)}${data.provider ? ` with ${esc(data.provider)}` : ''}.</p>
              <p>Please ${esc(data.steps)} so we can hold your appointment. Without it we are unable to hold the time.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${esc(data.url)}" style="${emailStyles.button}">${esc(data.buttonLabel)}</a>
              </div>
              <p style="margin: 30px 0 5px 0; color: #1C170F;">— The Storm Wellness Club Team</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'spa_hold_alert': {
        // Staff-facing alert to the owner: an appointment is close and still incomplete.
        const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        const lastMsg = data.lastMessage
          ? new Date(data.lastMessage).toLocaleString('en-US', { timeZone: 'America/Detroit', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
          : null;
        subject = `Spa hold at risk — ${data.client}, ${data.service} ${data.when}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Spa hold at risk</h2>
              <p><strong>${esc(data.client)}</strong> has <strong>${esc(data.service)}</strong> ${esc(data.when)}.</p>
              <p>Still needed: <strong>${esc(data.missing)}</strong></p>
              <p>${lastMsg ? `Last set-up reminder to the client: ${esc(lastMsg)}.` : 'No set-up reminder has been sent to the client from the Holds at risk list.'}</p>
              <p>The time is still being held. Nothing is cancelled automatically.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${esc(data.url)}" style="${emailStyles.button}">Open Spa Appointments</a>
              </div>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'spa_appointment_cancellation': {
        subject = `Spa appointment cancelled — ${data.service}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Appointment Cancelled</h2>
              <p>Your <strong>${data.service}</strong> appointment on <strong>${data.date}</strong> at <strong>${data.time}</strong> has been cancelled.${data.refundNote ? ` ${data.refundNote}` : ''}</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/spa" style="${emailStyles.button}">Book Again</a>
              </div>
              <p style="margin: 30px 0 5px 0; color: #1C170F;">— The Storm Wellness Club Team</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      case 'gift_card_sent_confirmation': {
        // Tells the buyer their gift card went out. Wording approved by the owner (Dec 25 2026); do not reword.
        const escC = (v: unknown) => String(v ?? '').trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').slice(0, 80);
        const buyerFirst = escC(data?.firstName);
        const recipientFirst = escC(data?.recipientFirstName);
        if (!buyerFirst || !recipientFirst) return new Response(JSON.stringify({ error: 'This confirmation needs the buyer and recipient first names.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        const para = 'font-size:16px;line-height:1.8;color:#1C170F;margin:0 0 18px;';
        subject = 'Your gift card has been sent';
        html = `<div style="${emailStyles.container}">
          ${getEmailHeader()}
          <div style="${emailStyles.content}">
            <p style="${para}">Hi ${buyerFirst},</p>
            <p style="${para}">Your gift card has been sent to ${recipientFirst}.</p>
            <p style="${para}">To view your gift card and save it, you may access your member dashboard.</p>
            <p style="${para}">If ${recipientFirst} did not receive it, please have them check their junk folder.</p>
            <p style="text-align:center;margin:28px 0 24px;"><a href="https://stormwellnessclub.com/portal/gift-cards" style="${emailStyles.button}">View my gift card</a></p>
            <p style="${para}margin-bottom:0;">Storm Wellness Club</p>
          </div>
          <div style="${emailStyles.footer}">
            <p style="color: #88766B; font-size: 12px; margin: 0; font-family: Georgia, serif;">Storm Wellness Club · <a href="${BASE_URL}" style="color: #88766B;">stormwellnessclub.com</a></p>
          </div>
        </div>`;
        // Opens and link taps are recorded under the tracking id the sender supplies.
        if (preview !== true && typeof data?.trackingId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.trackingId)) {
          html = await addCampaignTracking(html, data.trackingId, String(to));
        }
        break;
      }

      case 'gift_card_delivery': {
        const amountFmt = String(data.amount || '0.00');
        const expiresFmt = data.expiresAt
          ? new Date(data.expiresAt).toLocaleDateString('en-US', {
              timeZone: 'America/Detroit',
              month: 'long', day: 'numeric', year: 'numeric',
            })
          : null;
        const senderName = data.senderName || 'A Storm Wellness Club member';
        const hideAmount = data.hideAmount === true || data.hideAmount === 'true';
        subject = hideAmount
          ? `${data.serviceLabel ? `${data.serviceLabel} — a` : 'A'} Storm Wellness Club gift for you`
          : `You've received a $${amountFmt} Storm Wellness Club gift card`;

        const recipientFirst = data.recipientName || data.name || 'there';
        const tipLine = Number(data.tipCents) > 0
          ? `<tr><td colspan="2" style="padding: 0 36px 22px 36px; text-align: center; font-family: Georgia, serif; font-size: 13px; color: #C1B19C; font-style: italic;">Therapist gratuity of $${(Number(data.tipCents)/100).toFixed(2)} already included</td></tr>`
          : '';
        html = `
          <div style="background: #F6F1E8; padding: 32px 12px; font-family: Georgia, 'Times New Roman', serif;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto;">
              <tr><td style="text-align: center; padding-bottom: 22px;">
                <img src="${BASE_URL}/storm-logo-gold.png" alt="Storm Wellness Club" height="64" style="display: inline-block;" />
              </td></tr>

              <tr><td style="text-align: center; padding: 0 20px 26px 20px;">
                <div style="font-size: 11px; letter-spacing: .32em; text-transform: uppercase; color: #88766B; margin-bottom: 12px;">An E-Gift for ${recipientFirst}</div>
                <div style="font-size: 34px; line-height: 1.2; color: #1C170F;">Something beautiful<br/>is waiting for you</div>
                <div style="width: 48px; height: 1px; background: #B8A068; margin: 20px auto 0 auto;"></div>
                <div style="margin-top:22px;"><a href="${BASE_URL}/gifts/open${(data.classGift === true || data.classGift === 'true') ? '?kind=class' : ''}#${encodeURIComponent(String(data.code || ''))}" style="display:inline-block;padding:12px 22px;border:1px solid #B8A068;color:#1C170F;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;">Open your gift card &rarr;</a></div>
              </td></tr>

              <!-- The card -->
              <tr><td style="padding: 0 8px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #1C170F; background-image: linear-gradient(135deg, #2A221A 0%, #1C170F 55%, #120E09 100%); border-radius: 18px; border: 1px solid #B8A068; box-shadow: 0 18px 40px rgba(28,23,15,.28);">
                  <tr>
                    <td style="padding: 26px 32px 0 32px; font-size: 11px; letter-spacing: .3em; text-transform: uppercase; color: #B8A068;">Storm Wellness Club</td>
                    <td style="padding: 26px 32px 0 32px; text-align: right; font-size: 11px; letter-spacing: .3em; text-transform: uppercase; color: #88766B;">E-Gift Card</td>
                  </tr>
                  <tr><td colspan="2" style="padding: 46px 32px 10px 32px; text-align: center;">
                    ${hideAmount ? `
                      <div style="font-size: 11px; letter-spacing: .3em; text-transform: uppercase; color: #C1B19C; margin-bottom: 12px;">Your Gift</div>
                      <div style="font-size: 30px; line-height: 1.25; color: #FFF8E7;">${data.serviceLabel || 'A Storm Wellness Experience'}</div>
                    ` : `
                      <div style="font-size: 11px; letter-spacing: .3em; text-transform: uppercase; color: #C1B19C; margin-bottom: 6px;">Value</div>
                      <div style="font-size: 58px; line-height: 1; color: #FFF8E7; letter-spacing: -1px;">$${amountFmt}</div>
                      ${data.serviceLabel ? `<div style="font-size: 16px; color: #C1B19C; margin-top: 12px; font-style: italic;">${data.serviceLabel}</div>` : ''}
                    `}
                  </td></tr>
                  <tr><td colspan="2" style="padding: 30px 32px 8px 32px; text-align: center;">
                    <div style="font-size: 10px; letter-spacing: .3em; text-transform: uppercase; color: #88766B; margin-bottom: 10px;">Redemption Code</div>
                    <div style="display: inline-block; border: 1px dashed #B8A068; border-radius: 8px; padding: 12px 22px; font-family: 'Courier New', monospace; font-size: 22px; font-weight: 700; letter-spacing: 4px; color: #FFF8E7;">${data.code}</div>
                  </td></tr>
                  ${tipLine}
                  <tr>
                    <td style="padding: 18px 32px 26px 32px; font-size: 12px; color: #88766B;">From <span style="color: #DEDACE;">${senderName}</span></td>
                    <td style="padding: 18px 32px 26px 32px; text-align: right; font-size: 12px; color: #88766B;">${expiresFmt ? `Valid through ${expiresFmt}` : ''}</td>
                  </tr>
                </table>
              </td></tr>

              ${data.customMessage ? `
              <tr><td style="padding: 34px 28px 6px 28px; text-align: center;">
                <div style="font-size: 44px; line-height: .6; color: #B8A068;">&ldquo;</div>
                <div style="font-size: 22px; line-height: 1.5; color: #1C170F; font-style: italic; margin-top: 6px;">${data.customMessage}</div>
                <div style="font-size: 12px; letter-spacing: .24em; text-transform: uppercase; color: #88766B; margin-top: 14px;">&mdash; ${senderName}</div>
              </td></tr>` : ''}

              <tr><td style="padding: 34px 20px 0 20px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #FFFFFF; border-radius: 14px; border: 1px solid #E6DED2;">
                  <tr><td style="padding: 26px 30px 8px 30px; font-size: 11px; letter-spacing: .3em; text-transform: uppercase; color: #88766B; text-align: center;">How to Redeem</td></tr>
                  <tr><td style="padding: 6px 30px 26px 30px; font-family: Arial, sans-serif; font-size: 14px; line-height: 1.8; color: #4A4037; text-align: center;">
                    ${(data.classGift === true || data.classGift === 'true')
                      ? `This gift is <strong>${data.serviceLabel}</strong> from The Seasonal Edit. Sign in or create an account at <a href="${BASE_URL}/seasonal-edit?redeem=${encodeURIComponent(String(data.code || ''))}#redeem" style="color:#1C170F;">stormwellnessclub.com/seasonal-edit</a> and enter your code. Your classes are added to your account right away, and their validity starts the day you redeem.`
                      : data.serviceLabel
                      ? `This gift is for your <strong>${data.serviceLabel}</strong> at the Storm Spa. Book online by creating an account at <a href="${BASE_URL}/spa" style="color:#1C170F;">stormwellnessclub.com</a>, or call or email us at <a href="mailto:admin@stormwellnessclub.com" style="color:#1C170F;">admin@stormwellnessclub.com</a> and we'll find a time for you. Share your code with the front desk when you arrive — we'll take care of everything else.`
                      : `Share your code with the front desk at checkout. It can be used toward spa services, classes, the café and the shop — any remaining balance stays on your card.`}
                    ${expiresFmt ? `<br/><br/><span style="color:#88766B;">Please redeem by <strong>${expiresFmt}</strong> — this gift expires 8 months from purchase.</span>` : ''}
                  </td></tr>
                </table>
              </td></tr>

              <tr><td style="text-align: center; padding: 30px 20px 10px 20px;">
                <a href="${(data.classGift === true || data.classGift === 'true') ? `${BASE_URL}/seasonal-edit?redeem=${encodeURIComponent(String(data.code || ''))}#redeem` : `${BASE_URL}/spa`}" style="display: inline-block; background: #1C170F; color: #FFF8E7; text-decoration: none; padding: 14px 34px; border-radius: 999px; font-size: 13px; letter-spacing: .2em; text-transform: uppercase;">${(data.classGift === true || data.classGift === 'true') ? 'Redeem Your Classes' : 'Explore the Spa'}</a>
              </td></tr>

              <tr><td style="text-align: center; padding: 26px 20px 0 20px; font-size: 12px; color: #88766B; line-height: 1.8;">
                Storm Wellness Club &middot; Livonia, Michigan<br/>
                <a href="mailto:admin@stormwellnessclub.com" style="color: #88766B;">admin@stormwellnessclub.com</a> &middot;
                <a href="${BASE_URL}" style="color: #88766B;">stormwellnessclub.com</a>
              </td></tr>
            </table>
          </div>
        `;
        break;
      }

      case 'gift_card_purchase_receipt': {
        const amountFmt = String(data.amount || '0.00');
        const sendsOn = data.scheduledSendAt
          ? new Date(data.scheduledSendAt).toLocaleDateString('en-US', {
              timeZone: 'America/Detroit',
              month: 'long', day: 'numeric', year: 'numeric',
            })
          : null;
        const hideAmountReceipt = data.hideAmount === true || data.hideAmount === 'true';
        subject = hideAmountReceipt
          ? `Your gift card purchase${data.serviceLabel ? ` — ${data.serviceLabel}` : ''}`
          : `Your gift card purchase — $${amountFmt}`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              <h2 style="${emailStyles.heading}">Thank you for your gift</h2>
              <p style="font-size: 16px; line-height: 1.8; color: #374151;">
                Hi ${data.purchaserName || 'there'}, your Storm Wellness Club gift card purchase is confirmed.
              </p>
              <div style="border: 1px solid #E6DED2; border-radius: 10px; padding: 20px; margin: 24px 0;">
                <table style="width: 100%; font-size: 15px; color: #374151;">
                  ${hideAmountReceipt ? '' : `<tr><td style="padding: 6px 0; color: #88766B;">Amount</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">$${amountFmt}</td></tr>`}

                  ${Number(data.tipCents) > 0 ? `<tr><td style="padding: 6px 0; color: #88766B;">Therapist gratuity</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">$${(Number(data.tipCents)/100).toFixed(2)}</td></tr>` : ''}
                  ${data.serviceLabel ? `<tr><td style="padding: 6px 0; color: #88766B;">Gift</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${data.serviceLabel}</td></tr>` : ''}
                  <tr><td style="padding: 6px 0; color: #88766B;">Recipient</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${data.recipientName || ''}${data.recipientEmail ? ` (${data.recipientEmail})` : ''}</td></tr>
                  <tr><td style="padding: 6px 0; color: #88766B;">Code</td><td style="padding: 6px 0; text-align: right; font-family: monospace; font-weight: 700;">${data.code || ''}</td></tr>
                  <tr><td style="padding: 6px 0; color: #88766B;">Delivery</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${sendsOn ? `Scheduled for ${sendsOn}` : 'Sent now'}</td></tr>
                </table>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${BASE_URL}/portal/gift-cards" style="${emailStyles.button}">Track this gift card</a>
              </div>
              <p style="margin: 30px 0 5px 0; color: #1C170F;">— The Storm Wellness Club Team</p>
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }



      case 'class_booking_moved': {
        // Built here from plain fields (escaped) so staff can't send free-form
        // HTML from club senders.
        const esc = (v: unknown) => String(v ?? '').slice(0, 200)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        subject = 'Your class was moved — Storm Wellness Club';
        const bodyHtml = `
            <h2 style="margin:0 0 16px 0;color:#1C170F;">Your class was moved</h2>
            <p style="color:#1C170F;">Hi ${esc(data?.firstName) || 'there'},</p>
            <p style="color:#1C170F;">Your booking has been moved to a new time. Your class credit stays on your account for this class.</p>
            <div style="background:#F6F0E7;padding:16px;border-radius:8px;margin:16px 0;">
              <p style="margin:0;color:#1C170F;"><strong>Was:</strong> ${esc(data?.wasClass)} — ${esc(data?.wasDate)} at ${esc(data?.wasTime)}</p>
              <p style="margin:8px 0 0 0;color:#1C170F;"><strong>Now:</strong> ${esc(data?.nowClass)} — ${esc(data?.nowDate)} at ${esc(data?.nowTime)}</p>
            </div>
            <p style="color:#1C170F;">If this time doesn't work, just reply to this email and we'll credit the class back to your account.</p>
            <p style="margin:24px 0 0 0;color:#1C170F;">— The Storm Wellness Club Team</p>`;
        html = `
          <div style="${emailStyles.container}">
            ${getEmailHeader()}
            <div style="${emailStyles.content}">
              ${bodyHtml}
            </div>
            ${getEmailFooter()}
          </div>
        `;
        break;
      }

      default:

        throw new Error(`Unknown email type: ${type}`);
    }

    // ---- Editable cancellation notices -------------------------------------
    // The three cancellation variants can be overridden by admin-editable
    // templates stored in public.cancellation_notice_templates, and by a
    // one-off custom body/subject passed from the admin preview dialog.
    const CANCELLATION_TYPES = new Set([
      'membership_cancelled',
      'incomplete_membership_cancelled',
      'application_cancelled',
    ]);
    if (CANCELLATION_TYPES.has(type)) {
      try {
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const admin = createClient(supabaseUrl, supabaseServiceKey);

        let bodyTemplate: string | null = data?.customBodyHtml ? String(data.customBodyHtml) : null;
        let subjectTemplate: string | null = data?.customSubject ? String(data.customSubject) : null;

        if (!bodyTemplate || !subjectTemplate) {
          const { data: tpl } = await admin
            .from('cancellation_notice_templates')
            .select('subject, body_html')
            .eq('template_key', type)
            .maybeSingle();
          if (tpl) {
            bodyTemplate = bodyTemplate ?? tpl.body_html;
            subjectTemplate = subjectTemplate ?? tpl.subject;
          }
        }

        if (bodyTemplate) {
          const amountOwed = Number(data?.amountOwed ?? 0);
          const amountOwedBlock = amountOwed > 0
            ? `Our records show an outstanding balance of <strong>$${amountOwed.toFixed(2)}</strong> on your account. Please contact us to settle this balance.`
            : '';
          const extraMessage = data?.extraMessage ? String(data.extraMessage) : '';
          const vars: Record<string, string> = {
            name: String(data?.name ?? ''),
            membershipTier: String(data?.membershipTier ?? ''),
            cancellationDate: String(data?.cancellationDate ?? ''),
            reason: String(data?.reason ?? ''),
            amountOwed: amountOwed > 0 ? `$${amountOwed.toFixed(2)}` : '',
            amountOwedBlock,
            extraMessage,
          };
          const fill = (tplStr: string) =>
            tplStr.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, key) => vars[key] ?? '')
              // drop paragraphs that ended up empty after substitution
              .replace(/<p[^>]*>\s*<\/p>/g, '');

          subject = fill(subjectTemplate ?? subject);
          html = `
            <div style="${emailStyles.container}">
              ${getEmailHeader()}
              <div style="${emailStyles.content}; font-size: 16px; line-height: 1.8; color: #374151;">
                ${fill(bodyTemplate)}
              </div>
              ${getReceiptFooter()}
            </div>
          `;
        }
      } catch (tplErr) {
        console.warn('Cancellation template override failed, using built-in copy:', tplErr);
      }
    }


    // Marketing mode (Compose Email campaigns): skip unsubscribed/blocked people and
    // add the unsubscribe footer + one-click headers. Receipts/bookings never set this.
    const isMarketing = data?.marketing === true;
    let marketingHdrs: Record<string, string> | null = null;
    if (isMarketing && preview !== true) {
      const adminDb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      if (await isSuppressed(adminDb, String(to))) {
        return new Response(JSON.stringify({ success: true, skipped: 'unsubscribed_or_blocked' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });
      }
    }
    if (isMarketing) {
      html = await withMarketingFooter(html, String(to));
      marketingHdrs = await marketingHeaders(String(to));
    }

    // Preview mode: render the email and return it WITHOUT sending anything.
    if (preview === true) {
      return new Response(
        JSON.stringify({ preview: true, subject, html, attachments: attachmentPreview(attachments), ...(scheduledAt ? { scheduledAt } : {}) }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // Use named sender for application emails
    const billingSenderTypes = new Set([
      'admin_payment_failed_alert',
      'payment_failed',
      'activation_payment_failed',
    ]);

    const senderAddress = type === 'membership_documents' || type === 'membership_invitation' || type === 'executive_invitation'
      ? 'Storm Wellness Club <no-reply@stormwellnessclub.com>'
      : type === 'application_submitted'
      ? 'Storm Wellness Club <membership@stormwellnessclub.com>'
      : billingSenderTypes.has(type)
        ? 'Storm Wellness Club Billing <billing@stormwellnessclub.com>'
        : 'Storm Wellness Club <admin@stormwellnessclub.com>';

    const sendPayload: any = {
      from: senderAddress,
      to: [to],
      subject,
      html,
    };
    // Admin alerts should reply straight to the member in question when known
    if (!data?.replyTo && type === 'admin_payment_failed_alert' && data?.memberEmail) {
      sendPayload.reply_to = String(data.memberEmail);
    }
    if (data?.replyTo) sendPayload.reply_to = String(data.replyTo);
    if (marketingHdrs) sendPayload.headers = marketingHdrs;
    if (type === "staff_reply" && data.autoReply === true) sendPayload.headers = { "Auto-Submitted": "auto-replied", "X-Auto-Response-Suppress": "All" };


    if (attachments.length) sendPayload.attachments = attachments;
    if (scheduledAt) sendPayload.scheduled_at = scheduledAt;
    const emailResponse = attachments.length || scheduledAt || type === 'member_welcome_preview' || (type === 'staff_reply' && data.autoReply === true)
      ? await sendPdfEmail(sendPayload, resendApiKey, String(idempotencyKey))
      : await resend.emails.send(sendPayload);
    if (emailResponse?.error) throw new Error(`Email provider rejected the request: ${JSON.stringify(emailResponse.error)}`);


    console.log("Email sent successfully:", emailResponse);

    // Log to email_audit_log for tracking
    try {
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
      
      await supabaseAdmin.from('email_audit_log').insert({
        email_type: type,
        recipient_email: to,
        recipient_name: data?.name || data?.first_name || null,
        subject,
        status: scheduledAt ? 'scheduled' : 'sent',
        sent_at: scheduledAt ? null : new Date().toISOString(),
        trigger_source: 'send-email-function',
        template_data: attachments.length ? { ...data, attachments: attachmentPreview(attachments), provider_email_id: emailResponse.id, scheduled_at: scheduledAt || null } : data || null,
        ...(type === 'approval_letter_personalized' ? {
          application_id: (data as any)?.applicationId || null,
          triggered_by: (data as any)?.triggeredBy || null,
          custom_content: (data as any)?.customBody || null,
        } : {}),
      });
    } catch (auditErr) {
      console.warn("Failed to log email audit:", auditErr);
      // Don't fail the response if audit logging fails
    }

    return new Response(
      JSON.stringify(authz.publicCaller ? publicOk : { success: true, data: emailResponse, ...(scheduledAt ? { status: 'scheduled', scheduledAt } : {}) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (error: unknown) {
    console.error("Error sending email:", error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});
