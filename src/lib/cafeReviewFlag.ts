/** Café reviews publish right away; reviews at or under this many stars are flagged to the owner in admin. */
export const LOW_REVIEW_MAX_STARS = 3;

export function isLowCafeReview(rating: number): boolean {
  return Number.isFinite(rating) && rating <= LOW_REVIEW_MAX_STARS;
}
