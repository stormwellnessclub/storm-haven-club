import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * "View as Assistant" opens in its own tab. Every read from that tab carries a header that makes the database answer
 * as it would answer the assistant. The header can only take the owner's access away; it does nothing for anyone else.
 */
export const viewingAsAssistant = typeof window !== "undefined" && window.location.pathname === "/executive-assistant" && new URLSearchParams(window.location.search).has("view");

export const founderDb: any = viewingAsAssistant
  ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      accessToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
      global: { headers: { "x-founder-view": "assistant" } },
    })
  : supabase;
