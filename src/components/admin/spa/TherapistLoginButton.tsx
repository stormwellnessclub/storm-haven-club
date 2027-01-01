import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

interface LoginRow { therapist_id: string; login_on: boolean; has_account: boolean; account_name: string | null }

/** Managers and admins only: the list is empty for everyone else, so nothing shows. */
export function TherapistLoginButton({ therapist }: { therapist: { id: string; full_name: string; email: string | null } }) {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["spa-therapist-logins"],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_spa_therapist_logins");
      if (error) throw error;
      return (data ?? []) as LoginRow[];
    },
  });
  const row = data?.find((r) => r.therapist_id === therapist.id);

  const change = useMutation({
    mutationFn: async (on: boolean) => {
      if (on) {
        const { data, error } = await supabase.functions.invoke("send-team-login", { body: { kind: "therapist", id: therapist.id } });
        if (error || !data?.success) throw new Error(data?.error || "The login email could not be sent. Please try again.");
        return "on";
      }
      const { data, error } = await (supabase as any).rpc("set_spa_therapist_login", { _therapist_id: therapist.id, _on: false });
      if (error) throw error;
      return data as string;
    },
    onSuccess: (result) => {
      if (result === "on") toast.success(`Login email sent to ${therapist.email}. ${therapist.full_name} can choose a password from it.`);
      else if (result === "off") toast.success(`${therapist.full_name}'s login is off.`);
      else toast.error("The login could not be changed.");
    },
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ["spa-therapist-logins"] }),
  });

  if (!row) return null;
  const account = row.has_account && !row.login_on
    ? ` That email already has an account${row.account_name ? ` named ${row.account_name}` : ""}, so check it is theirs.` : "";
  const send = () => {
    if (window.confirm(`Email ${therapist.full_name} a login link at ${therapist.email ?? "(no email yet)"}? They will see only their own appointments.${account}`)) change.mutate(true);
  };
  const turnOff = () => { if (window.confirm(`Turn off ${therapist.full_name}'s login?`)) change.mutate(false); };
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <Button size="sm" variant="outline" disabled={change.isPending} onClick={send}>{row.login_on ? "Resend login email" : "Send login email"}</Button>
      {row.login_on && <Button size="sm" variant="ghost" disabled={change.isPending} onClick={turnOff}>Turn off login</Button>}
    </div>
  );
}
