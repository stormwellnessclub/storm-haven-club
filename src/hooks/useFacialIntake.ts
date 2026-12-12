import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export const FACIAL_SKIN_TYPES = ["Dry", "Oily", "Combination", "Normal", "Sensitive"] as const;
export const FACIAL_CONCERNS = ["Acne / breakouts", "Fine lines / aging", "Pigmentation / dark spots", "Redness / rosacea", "Dehydration", "Large pores", "Dullness"] as const;
export const FACIAL_CONSENT_TEXT =
  "I have answered this form truthfully and will tell my esthetician about any changes in my health or skin. I understand facial treatments can cause temporary redness or sensitivity, and that my esthetician may adjust or decline a treatment for my safety. Spa Aella does not diagnose or treat medical conditions. I understand a late cancellation or no-show may be charged under the spa policy.";

export interface FacialIntake {
  id: string;
  appointment_id: string;
  user_id: string;
  full_name: string | null;
  phone: string | null;
  date_of_birth: string | null;
  skin_type: string | null;
  skin_concerns: string[];
  current_products: string | null;
  uses_retinoids: boolean | null;
  retinoids_last_used: string | null;
  accutane_past_year: boolean | null;
  allergies: string | null;
  pregnant_or_breastfeeding: boolean | null;
  recent_treatments: string | null;
  active_skin_issues: boolean | null;
  active_skin_details: string | null;
  medical_notes: string | null;
  goals: string | null;
  consent_agreed: boolean;
  signature_name: string | null;
  signature_image: string | null;
  signed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type FacialIntakeInput = Omit<FacialIntake, "id" | "user_id" | "signed_at" | "created_at" | "updated_at">;

export function useFacialIntake(appointmentId: string | null | undefined) {
  return useQuery({
    queryKey: ["spa-facial-intake", appointmentId],
    enabled: !!appointmentId,
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)("spa_facial_intakes")
        .select("*")
        .eq("appointment_id", appointmentId)
        .maybeSingle();
      if (error) throw error;
      return data as FacialIntake | null;
    },
  });
}

export function useSubmitFacialIntake() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (input: FacialIntakeInput) => {
      if (!user) throw new Error("You must be signed in.");
      const payload = { ...input, user_id: user.id, signed_at: input.signature_image ? new Date().toISOString() : null };
      const { data, error } = await (supabase.from as any)("spa_facial_intakes")
        .upsert(payload, { onConflict: "appointment_id" })
        .select()
        .single();
      if (error) throw error;
      return data as FacialIntake;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["spa-facial-intake", vars.appointment_id] });
      qc.invalidateQueries({ queryKey: ["my-intake-forms"] });
      qc.invalidateQueries({ queryKey: ["spa-intake-form-statuses"] });
      toast.success("Facial intake saved");
    },
    onError: (e: any) => toast.error(e?.message || "Failed to save intake form"),
  });
}
