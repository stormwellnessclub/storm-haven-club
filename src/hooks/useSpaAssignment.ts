import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface SpaAssignmentOption {
  therapist_id: string;
  full_name: string;
  approved: boolean;
  available: boolean;
  availability_id: string | null;
  room_id: string | null;
  day_minutes: number;
}

export const hasAssignmentTime = (time: string | null | undefined) => /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time || "");

export function useSpaAssignmentOptions(serviceId: string | undefined, date: string | null, time: string | null) {
  return useQuery({
    queryKey: ["spa-assignment-options", serviceId, date, time],
    enabled: !!serviceId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("staff_spa_assignment_options", {
        p_service_id: serviceId!, p_date: date, p_time: hasAssignmentTime(time) ? time : null,
      });
      if (error) throw error;
      return (data || []) as SpaAssignmentOption[];
    },
    staleTime: 0,
  });
}