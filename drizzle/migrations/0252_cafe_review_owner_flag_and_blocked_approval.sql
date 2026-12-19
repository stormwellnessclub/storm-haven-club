ALTER TABLE public.cafe_reviews ADD COLUMN IF NOT EXISTS owner_flag_cleared_at timestamptz;
COMMENT ON COLUMN public.cafe_reviews.owner_flag_cleared_at IS 'When an admin dismissed the low-rating flag on the admin dashboard (hidden or left up).';
CREATE INDEX IF NOT EXISTS cafe_reviews_low_unreviewed_idx ON public.cafe_reviews (created_at DESC) WHERE rating <= 3 AND owner_flag_cleared_at IS NULL;

CREATE OR REPLACE FUNCTION public.cafe_reviews_before_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  _is_staff boolean := current_user NOT IN ('authenticated', 'anon')
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','cafe_staff']::app_role[]);
BEGIN
  NEW.reviewer_display_name := NULLIF(TRIM(NEW.reviewer_display_name), '');
  IF NEW.reviewer_display_name IS NULL THEN
    RAISE EXCEPTION 'A display name is required to submit a café review.';
  END IF;
  IF LENGTH(NEW.reviewer_display_name) > 60 THEN
    NEW.reviewer_display_name := LEFT(NEW.reviewer_display_name, 60);
  END IF;
  IF NEW.comment IS NOT NULL AND LENGTH(NEW.comment) > 1000 THEN
    NEW.comment := LEFT(NEW.comment, 1000);
  END IF;
  IF NEW.tags IS NULL THEN
    NEW.tags := '{}'::TEXT[];
  END IF;
  IF array_length(NEW.tags, 1) > 8 THEN
    NEW.tags := NEW.tags[1:8];
  END IF;

  -- Only staff decide whether a review shows and whether its low-rating flag is cleared.
  IF NOT _is_staff THEN
    IF TG_OP = 'INSERT' THEN
      NEW.moderation_status := 'approved';
      NEW.owner_flag_cleared_at := NULL;
    ELSE
      NEW.moderation_status := OLD.moderation_status;
      NEW.owner_flag_cleared_at := OLD.owner_flag_cleared_at;
    END IF;
  END IF;
  -- A changed rating or comment goes back to the owner's attention.
  IF TG_OP = 'UPDATE' AND NOT _is_staff
     AND (NEW.rating IS DISTINCT FROM OLD.rating OR NEW.comment IS DISTINCT FROM OLD.comment) THEN
    NEW.owner_flag_cleared_at := NULL;
  END IF;

  -- Staff hiding or dismissing a review does not change whether it was a verified purchase.
  IF TG_OP = 'UPDATE' AND _is_staff
     AND NEW.order_id IS NOT DISTINCT FROM OLD.order_id
     AND NEW.reviewer_user_id IS NOT DISTINCT FROM OLD.reviewer_user_id THEN
    NEW.is_verified_purchase := OLD.is_verified_purchase;
  ELSE
    NEW.is_verified_purchase :=
      NEW.order_id IS NOT NULL
      AND NEW.reviewer_user_id IS NOT NULL
      AND (current_user NOT IN ('authenticated', 'anon') OR NEW.reviewer_user_id = auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.cafe_orders o
        LEFT JOIN public.members m ON m.id = o.member_id
        WHERE o.id = NEW.order_id
          AND o.status IN ('completed', 'ready')
          AND (o.user_id = NEW.reviewer_user_id OR m.user_id = NEW.reviewer_user_id)
      );
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.block_approval_of_blocked_applicant()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved'
     AND EXISTS (SELECT 1 FROM public.blocked_persons b WHERE lower(b.email) = lower(trim(NEW.email))) THEN
    RAISE EXCEPTION 'This email is on the blocked list, so the application cannot be approved.';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.block_approval_of_blocked_applicant() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_block_approval_of_blocked_applicant ON public.membership_applications;
CREATE TRIGGER trg_block_approval_of_blocked_applicant
  BEFORE UPDATE OF status ON public.membership_applications
  FOR EACH ROW EXECUTE FUNCTION public.block_approval_of_blocked_applicant();