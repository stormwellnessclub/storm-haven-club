import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LOW_REVIEW_MAX_STARS } from "@/lib/cafeReviewFlag";

export interface LowCafeReview {
  id: string;
  rating: number;
  comment: string | null;
  tags: string[];
  reviewer_display_name: string;
  reviewer_email: string | null;
  moderation_status: string;
  created_at: string;
  cafe_menu_items: { name: string } | null;
}

const KEY = ["admin-low-cafe-reviews"];

/** Low café reviews an admin has not looked at yet. Staff-only by database rule. */
export function useLowCafeReviews(enabled: boolean) {
  return useQuery({
    queryKey: KEY,
    enabled,
    queryFn: async (): Promise<LowCafeReview[]> => {
      const { data, error } = await (supabase.from("cafe_reviews") as any)
        .select("id, rating, comment, tags, reviewer_display_name, reviewer_email, moderation_status, created_at, cafe_menu_items(name)")
        .lte("rating", LOW_REVIEW_MAX_STARS)
        .is("owner_flag_cleared_at", null)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as LowCafeReview[];
    },
  });
}

/** Clear the flag: either hide the review from the menu or leave it showing. */
export function useResolveLowCafeReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, hide }: { id: string; hide: boolean }) => {
      const patch: Record<string, unknown> = { owner_flag_cleared_at: new Date().toISOString() };
      if (hide) patch.moderation_status = "hidden";
      const { data, error } = await (supabase.from("cafe_reviews") as any).update(patch).eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("That review could not be updated.");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEY });
      qc.invalidateQueries({ queryKey: ["cafe-reviews"] });
      qc.invalidateQueries({ queryKey: ["cafe-item-rating-summary"] });
    },
  });
}
