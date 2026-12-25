ALTER TABLE public.membership_interest ADD COLUMN sex text;
ALTER TABLE public.membership_interest ADD CONSTRAINT membership_interest_sex_check CHECK (sex IS NULL OR sex IN ('female', 'male'));