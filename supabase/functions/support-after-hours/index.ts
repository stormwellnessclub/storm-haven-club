import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { isValidInternalToken, presentedInternalToken } from '../_shared/internalTaskToken.ts';
import { AFTER_HOURS_REPLY, acknowledgementEligible, closedPeriod } from '../_shared/supportHours.ts';
import { processAcknowledgement } from './process.ts';
const bodySchema = z.object({ messageId: z.string().uuid(), resolve: z.boolean().optional().default(false) }).strict();
serve(async req => {
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  try {
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) return reply({ error: parsed.error.flatten() }, 400);
    const { messageId, resolve } = parsed.data;
    const internal = await isValidInternalToken(presentedInternalToken(req));
    if (!internal) {
      const header = req.headers.get('Authorization') || '';
      const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: header } }, auth: { persistSession: false } });
      const { data, error } = await caller.auth.getUser();
      if (error || !data.user) return reply({ error: 'Staff sign-in required' }, 401);
      const roles = await caller.rpc('has_any_role', { _user_id: data.user.id, _roles: ['super_admin', 'admin', 'manager', 'front_desk'] });
      if (roles.error || roles.data !== true) return reply({ error: 'Staff access required' }, 403);
    } else if (resolve) return reply({ error: 'Resolution requires a staff request' }, 403);
    const admin = createClient(url, key, { auth: { persistSession: false } });
    const message = await admin.from('email_messages').select('id,conversation_id,sender_type,created_at').eq('id', messageId).single();
    if (message.error) throw message.error;
    const conversation = await admin.from('email_conversations').select('id,category,user_id,subject').eq('id', message.data.conversation_id).single();
    if (conversation.error) throw conversation.error;
    if (!acknowledgementEligible(message.data.sender_type, conversation.data.category, message.data.created_at)) return reply({ success: true, skipped: 'not_after_hours_support' });
    const result = await processAcknowledgement({
      reserve: async () => {
        const r = await admin.rpc('reserve_support_acknowledgement', { p_message_id: messageId, p_closed_key: closedPeriod(message.data.created_at), p_resolve: resolve });
        if (r.error) throw r.error;
        return r.data;
      },
      send: async claim => {
        // The recipient comes from the linked account, never caller-supplied email.
        const account = await admin.auth.admin.getUserById(conversation.data.user_id);
        if (account.error || !account.data.user?.email) throw new Error('The support conversation has no linked email account');
        return await admin.functions.invoke('send-email', { body: {
          type: 'staff_reply', to: account.data.user.email, idempotencyKey: `support-after-hours:${claim.id}`,
          data: { autoReply: true, plainNote: true, message: AFTER_HOURS_REPLY, subject: `Re: ${conversation.data.subject}`, conversationId: conversation.data.id, supportClaimId: claim.id },
        } });
      },
      finish: async (id, provider, error) => {
        const r = await admin.rpc('finish_support_acknowledgement', { p_id: id, p_provider_id: provider, p_error: error });
        if (r.error) throw r.error;
        return r.data === true;
      },
    });
    return reply(result);
  } catch (error) {
    const text = error instanceof Error ? error.message : String((error as any)?.message || error);
    console.error('Support acknowledgement failed:', text);
    return reply({ error: text }, 500);
  }
});
