import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Star } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { useLowCafeReviews, useResolveLowCafeReview } from "@/hooks/useLowCafeReviews";

/** Admin-only: café reviews of 3 stars or fewer, until an admin hides them or leaves them up. */
export function CafeLowReviewsCard() {
  const { data: reviews, error } = useLowCafeReviews(true);
  const resolve = useResolveLowCafeReview();

  if (error) {
    console.error("Low café reviews could not load:", error);
    return null;
  }
  if (!reviews || reviews.length === 0) return null;

  const act = (id: string, hide: boolean) =>
    resolve.mutate(
      { id, hide },
      {
        onSuccess: () => toast.success(hide ? "Review hidden from the menu." : "Review left up."),
        onError: (e) => toast.error(e instanceof Error ? e.message : "That did not save. Please try again."),
      },
    );

  return (
    <Card className="border-amber-500/50 bg-amber-500/5" data-testid="low-cafe-reviews">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/10 rounded-lg">
            <Star className="h-6 w-6 text-amber-600 dark:text-amber-500" />
          </div>
          <div>
            <p className="font-semibold text-amber-700 dark:text-amber-400">Reviews to look at</p>
            <p className="text-sm text-muted-foreground">
              {reviews.length} café review{reviews.length === 1 ? "" : "s"} of 3 stars or fewer. Only admins see this.
            </p>
          </div>
        </div>
        <ul className="divide-y divide-border">
          {reviews.map((r) => (
            <li key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="font-medium">
                  {r.cafe_menu_items?.name ?? "Menu item"} · {r.rating} of 5 stars
                </p>
                {r.comment && <p className="text-sm break-words">{r.comment}</p>}
                {r.tags?.length > 0 && <p className="text-sm text-muted-foreground">{r.tags.join(" · ")}</p>}
                <p className="text-sm text-muted-foreground">
                  {r.reviewer_display_name}
                  {r.reviewer_email ? ` · ${r.reviewer_email}` : ""} · {format(new Date(r.created_at), "MMM d, yyyy")}
                  {r.moderation_status !== "approved" ? " · not showing on the menu" : ""}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" variant="outline" disabled={resolve.isPending} onClick={() => act(r.id, true)}>
                  Hide from menu
                </Button>
                <Button size="sm" variant="ghost" disabled={resolve.isPending} onClick={() => act(r.id, false)}>
                  Leave it up
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
