import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

/** Participation grants are server-managed, never membership or admin roles. */
export function useStaffEventAccess() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["staff-event-access", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return false;
      const { data, error } = await supabase.rpc("has_staff_event_access", { _uid: user.id });
      if (error) throw error;
      return data === true;
    },
  });
}