import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export default function EmailUnsubscribe() {
  const [params] = useSearchParams();
  const e = params.get("e") || "";
  const t = params.get("t") || "";
  const [saved, setSaved] = useState<boolean | null>(null);
  const client = useQueryClient();
  const request = async (action: string) => {
    const { data, error } = await supabase.functions.invoke("email-unsubscribe", { body: { e, t, action } });
    if (error || !data?.valid) throw new Error(data?.error || "Could not save your email preference. Please retry.");
    return data as { valid: boolean; unsubscribed: boolean };
  };
  const status = useQuery({ queryKey: ["email-preference", e, t], queryFn: () => request("status"), enabled: !!e && !!t, retry: false });
  const mutation = useMutation({ mutationFn: request, onSuccess: (data) => { setSaved(data.unsubscribed); client.setQueryData(["email-preference", e, t], data); } });
  const invalid = !e || !t || (status.error && !status.data);
  const unsubscribed = saved ?? status.data?.unsubscribed;
  return <main className="min-h-screen bg-background text-foreground flex justify-center px-7 py-24">
    <section className="max-w-lg w-full text-center">
      <p className="tracking-[0.35em] text-sm mb-7">STORM WELLNESS CLUB</p>
      {status.isLoading && e && t ? <p role="status">Loading email preference…</p> : <>
        <h1 className="font-serif text-3xl mb-5">{invalid ? "This link isn't valid" : unsubscribed ? "You've been unsubscribed" : "Unsubscribe from our emails?"}</h1>
        {invalid ? <p>Reply to any of our emails and we'll take care of it.</p> : <>
          <p className="mb-6 break-words">{unsubscribed ? `${e} won't receive marketing emails from Storm Wellness Club. Receipts and booking emails still arrive.` : e}</p>
          <button className="bg-primary text-primary-foreground px-7 py-4 tracking-widest disabled:opacity-50" disabled={mutation.isPending} onClick={() => mutation.mutate(unsubscribed ? "resubscribe" : "unsubscribe")}>
            {mutation.isPending ? "Saving…" : unsubscribed ? "Resubscribe" : "Unsubscribe"}
          </button>
          {mutation.error && <p role="alert" className="mt-5">Could not save your email preference. Please retry.</p>}
        </>}
      </>}
      <p className="text-xs text-muted-foreground mt-10">18340 Middlebelt Rd, Livonia, MI 48152</p>
    </section>
  </main>;
}
