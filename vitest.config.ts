import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import { fileURLToPath, URL } from "node:url";
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "jsdom", globals: true, include: ["src/lib/membershipInterest.test.ts", "src/lib/accountPause.test.ts", "src/lib/accountPauseDatabase.test.ts","src/lib/spaAssignmentDatabase.test.ts", "src/lib/spaAssignmentAvailability.test.ts","src/lib/applicationAnswer.test.ts", "src/lib/spaBookingSource*.test.ts", "src/lib/spaHolds.test.ts", "src/lib/signInKeeping.test.ts", "src/lib/spaGuestClaimDatabase.test.ts", "supabase/functions/_shared/spaSetupCopy.test.ts", "src/pages/EmailUnsubscribe.test.tsx","src/pages/EventPrintRequests.test.tsx", "src/lib/specialHours.test.ts", "supabase/functions/_shared/eventCampaignAudience.test.ts", "supabase/functions/_shared/campaignLetter.test.ts", "supabase/functions/_shared/applicationCustomer.test.ts", "src/lib/cafeReviewFlag.test.ts", "src/lib/eventGuestPrep.test.ts", "supabase/functions/event-intake/rules.test.ts", "supabase/functions/event-intake-outreach/recipients.test.ts", "supabase/functions/_shared/campaignSmsLink.test.ts", "supabase/functions/checkout-outreach/rules.test.ts", "src/lib/checkoutOutreach.test.ts", "src/hooks/usePaymentFailure.test.tsx", "src/components/admin/AdminChargeWith3DS.test.tsx", "supabase/functions/_shared/renewalReminders.test.ts", "supabase/functions/staff-instant-alert/rules.test.ts"], maxWorkers: 2 },
});
