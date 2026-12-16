// Verifies an event ticket Stripe Checkout session and marks tickets paid.
// Called from the success page; idempotent.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { getSignedInUser, isServerCaller } from "../_shared/security.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const { session_id } = await req.json();
    if (!session_id || typeof session_id !== "string" || !session_id.startsWith("cs_")) {
      throw new Error("session_id is required");
    }

    const session = await stripe.checkout.sessions.retrieve(session_id);
    const paid = session.payment_status === "paid";

    // Only a server caller or the signed-in buyer may finalize or view ticket details.
    // Anyone else only learns whether the payment went through (the Stripe webhook fulfills).
    const sessionEmail = (session.customer_details?.email || session.customer_email || "").toLowerCase();
    let authorized = isServerCaller(req);
    if (!authorized) {
      // The account that bought the seats (saved on the tickets at checkout), never an email match alone.
      const user = await getSignedInUser(req);
      if (user) {
        const { data: own } = await supabase
          .from("event_tickets")
          .select("id")
          .eq("stripe_session_id", session_id)
          .or(`user_id.eq.${user.id},gifted_by_user_id.eq.${user.id}`)
          .limit(1);
        authorized = !!own && own.length > 0;
      }
    }
    if (!authorized) {
      // Guest buyer returning from Stripe: show a read-only summary only
      // (no ticket IDs or QR codes, email partly hidden, nothing is changed).
      const { data: summary } = await supabase
        .from("event_tickets")
        .select("buyer_first_name, buyer_last_name, buyer_email, events(title, starts_at, venue)")
        .eq("stripe_session_id", session_id);
      const mask = (e: string | null) => {
        if (!e) return e;
        const [u, d] = e.split("@");
        return d ? `${u.slice(0, 2)}${"*".repeat(Math.max(u.length - 2, 1))}@${d}` : e;
      };
      const safe = paid
        ? (summary ?? []).map((t: any) => ({ ...t, buyer_last_name: t.buyer_last_name?.slice(0, 1) ?? "", buyer_email: mask(t.buyer_email) }))
        : [];
      return new Response(JSON.stringify({ paid, tickets: safe }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const { data: tickets, error: fetchErr } = await supabase
      .from("event_tickets")
      .select("id, status, event_id, ticket_type, amount_cents, buyer_first_name, buyer_last_name, buyer_email, qr_token, events(title, starts_at, venue)")
      .eq("stripe_session_id", session_id);
    if (fetchErr) throw fetchErr;
    if (!tickets || tickets.length === 0) throw new Error("No tickets found for this session");

    // Fulfillment happens only in the signature-verified Stripe webhook (or server callers).
    if (paid && isServerCaller(req)) {
      await supabase
        .from("event_tickets")
        .update({
          status: "paid",
          stripe_payment_intent_id: (session.payment_intent as string) ?? null,
        })
        .eq("stripe_session_id", session_id)
        .eq("status", "pending");

      // Fire confirmation email (idempotent inside the function)
      supabase.functions
        .invoke("send-event-ticket-confirmation", { body: { session_id } })
        .catch((e) => console.error("confirmation email invoke failed:", e?.message || e));
    }

    // Return refreshed tickets
    const { data: fresh } = await supabase
      .from("event_tickets")
      .select("id, status, ticket_type, amount_cents, buyer_first_name, buyer_last_name, buyer_email, qr_token, events(title, starts_at, venue)")
      .eq("stripe_session_id", session_id);

    return new Response(
      JSON.stringify({ paid, tickets: fresh ?? tickets }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (e: any) {
    return new Response(JSON.stringify({ error: e.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
