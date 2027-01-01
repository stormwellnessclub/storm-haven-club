import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { getDefaultAdminPage, type AppRole } from "@/lib/permissions";

export interface TeamAccess {
  first_name: string | null;
  instructor_id: string | null;
  is_trainer: boolean;
  therapist_id: string | null;
  has_membership: boolean;
}

/** What the signed-in person can open on the staff side, from linked account ids only. */
export function useTeamAccess(enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["team-access", user?.id],
    enabled: enabled && !!user,
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async (): Promise<TeamAccess | null> => {
      const { data, error } = await (supabase as any).rpc("get_my_team_access");
      if (error) throw error;
      return (data?.[0] ?? null) as TeamAccess | null;
    },
  });
}

/** Where "Staff side" goes for this person, or null for everyone who is not on the team. */
export function useStaffSide(): string | null {
  const { user } = useAuth();
  const { data: team } = useTeamAccess();
  const { data: roles } = useQuery({
    queryKey: ["my-staff-roles", user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", user!.id);
      if (error) throw error;
      return (data ?? []).map((r) => r.role as AppRole);
    },
  });
  if (!user) return null;
  if (roles?.length) return getDefaultAdminPage(roles);
  return team?.therapist_id ? "/team" : null;
}
