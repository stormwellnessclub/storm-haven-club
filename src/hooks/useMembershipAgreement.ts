import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { clubTodayDateStr } from "@/lib/clubTime";
import type {
  MembershipAgreementState,
  AgreementVersion,
} from "@/lib/membershipAgreement";
import { toast } from "sonner";
export function useCurrentMembershipAgreement() {
  return useQuery({
    queryKey: ["membership-agreement-current"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "membership_agreement_current",
      );
      if (error) throw error;
      return data as unknown as AgreementVersion;
    },
    staleTime: 0,
  });
}
export function useMembershipAgreement(memberId?: string) {
  const { user, authReady } = useAuth();
  return useQuery({
    queryKey: [
      "membership-agreement-state",
      user?.id,
      memberId,
      clubTodayDateStr(),
    ],
    enabled: authReady && !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("membership_agreement_state", {
        p_member_id: memberId || null,
      });
      if (error) throw error;
      return data as unknown as MembershipAgreementState;
    },
    staleTime: 0,
  });
}
export function useSignMembershipAgreement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      memberId: string;
      versionId: string;
      mode: string;
      signature: string;
      initials: Record<string, string>;
      acknowledged: boolean;
    }) => {
      const { data, error } = await supabase.rpc("sign_membership_agreement", {
        p_member_id: input.memberId,
        p_version_id: input.versionId,
        p_mode: input.mode,
        p_signature: input.signature,
        p_initials: input.initials,
        p_acknowledged: input.acknowledged,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      for (const key of [
        "membership-agreement-state",
        "membership-agreement-alerts",
        "user-profile",
        "user-membership",
      ])
        qc.invalidateQueries({ queryKey: [key] });
      toast.success("Membership agreement signature saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
