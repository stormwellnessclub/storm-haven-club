import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSpaServices } from "@/hooks/useSpaManagement";
import { useSpaAssignmentOptions, hasAssignmentTime } from "@/hooks/useSpaAssignment";
import { type SpaRequest } from "@/hooks/useSpaServiceRequests";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export function SpaRequestAssignment({ request }: { request: SpaRequest }) {
  const qc = useQueryClient();
  const { data: services } = useSpaServices();
  const service = services?.find(s => s.name === request.service_name && s.is_active);
  const { data: options, isLoading, error } = useSpaAssignmentOptions(service?.id, request.requested_date, request.requested_time);
  const timed = !!request.requested_date && hasAssignmentTime(request.requested_time);
  const save = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("spa_service_requests").update({ assigned_therapist_id: id === "none" ? null : id }).eq("id", request.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["spa-service-requests"] }); qc.invalidateQueries({ queryKey: ["spa-assignment-options"] }); toast.success("Therapist assignment saved"); },
    onError: (e: Error) => toast.error(e.message),
  });
  return <div className="space-y-1">
    <p className="font-medium">Assigned therapist · staff only</p>
    <Select value={request.assigned_therapist_id || "none"} onValueChange={id => save.mutate(id)} disabled={save.isPending || isLoading || !!error || !service}>
      <SelectTrigger aria-label={`Assigned therapist for ${request.name}`}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="none">Unassigned</SelectItem>
        {options?.map(t => <SelectItem key={t.therapist_id} value={t.therapist_id} disabled={!t.approved || (timed && !t.available)}>
          {t.full_name}{!t.approved ? " — Not approved for this treatment" : timed && !t.available ? " — Not available at this time" : timed ? " — Approved and available" : " — Approved; time needed"}
        </SelectItem>)}
      </SelectContent>
    </Select>
    {error && <p className="text-destructive">Could not check therapist availability. {error.message}</p>}
    {!service && <p className="text-muted-foreground">Match this request to a current treatment when booking.</p>}
  </div>;
}