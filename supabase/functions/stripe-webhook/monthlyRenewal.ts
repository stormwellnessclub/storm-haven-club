type RenewalSubscription = {
  metadata?: Record<string, string>;
  items?: { data?: Array<{ price?: { recurring?: { interval?: string; interval_count?: number } | null } }> };
};

// Only a deliberately scheduled, already-entered monthly renewal can change
// stored billing. The annual phase and founding privileges remain untouched.
export function enteredMonthlyRenewal(subscription: RenewalSubscription): boolean {
  const metadata = subscription.metadata ?? {};
  const items = subscription.items?.data ?? [];
  return metadata.membership_billing_transition === 'monthly_at_renewal'
    && metadata.billing_type === 'monthly'
    && items.length > 0
    && items.every(item => item.price?.recurring?.interval === 'month'
      && item.price.recurring.interval_count === 1);
}