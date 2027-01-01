import { MembershipAgreementNotice } from "./MembershipAgreementPanel";
import { isAccountPaused } from "@/lib/accountPause";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar";
import { MemberSidebar } from "./MemberSidebar";
import { MemberBottomNav } from "./MemberBottomNav";
import { NotificationBar, NotificationItem } from "./NotificationBar";
import { AnnualFeeNotice } from "./AnnualFeeNotice";
import { PaymentDueNotice } from "./PaymentDueNotice";
import { PastDueBanner } from "./PastDueBanner";
import { BankPaymentClearingNotice } from "./BankPaymentClearingNotice";
import { CardExpiringNotice } from "./CardExpiringNotice";
import { ActivationRequiredNotice } from "./ActivationRequiredNotice";
import { WaiverReminderNotice } from "./WaiverReminderNotice";
import { SmsOptInGate } from "./SmsOptInGate";
import { MemorialDayHoursBanner } from "./MemorialDayHoursBanner";
import { MaintenanceJuly23Banner } from "./MaintenanceJuly23Banner";
import { ClosingTonightBanner } from "./ClosingTonightBanner";

import { MilestoneCelebrationHost } from "./MilestoneCelebrationHost";
import { AchievementCelebrationHost } from "./AchievementCelebrationHost";


import { WifiBanner } from "./WifiBanner";
import { PWAInstallPrompt } from "./PWAInstallPrompt";
import { User, MessageCircle, Snowflake, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUserMembership } from "@/hooks/useUserMembership";
import { usePaymentStatus } from "@/hooks/usePaymentStatus";
import { useUserProfile } from "@/hooks/useUserProfile";

interface MemberLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export function MemberLayout({ children, title }: MemberLayoutProps) {
  const { data: membership } = useUserMembership();
  const { hasPaymentIssues, isInitiationFeePaid } = usePaymentStatus();
  const { profile } = useUserProfile();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  
  const isPendingActivation = membership?.status === "pending_activation";

  // Build notification items for consolidated bar
  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];

    if (isPendingActivation && membership) {
      items.push({
        id: "activation",
        priority: 1,
        content: (
          <span>
            Complete your membership activation to unlock all benefits.{" "}
            <Link to="/member/membership" className="font-medium underline">
              Activate Now
            </Link>
          </span>
        ),
      });
    }

    if (!isPendingActivation && hasPaymentIssues) {
      items.push({
        id: "payment_due",
        priority: 2,
        content: (
          <span>
            You have a payment issue that needs attention.{" "}
            <Link to="/member/payment-methods" className="font-medium underline">
              Update Payment
            </Link>
          </span>
        ),
      });
    }

    // Only show the initiation-fee renewal nudge inside the real 14-day window,
    // and never for frozen members. Banner is also rendered separately by AnnualFeeNotice.
    if (
      !isPendingActivation &&
      membership?.next_annual_fee_date &&
      membership?.status !== "frozen"
    ) {
      const daysUntilInitiation = Math.ceil(
        (new Date(`${membership.next_annual_fee_date}T12:00:00`).getTime() - Date.now()) /
          (1000 * 60 * 60 * 24)
      );
      if (daysUntilInitiation >= 0 && daysUntilInitiation <= 14) {
        items.push({
          id: "initiation_fee",
          priority: 3,
          content: daysUntilInitiation === 0
            ? "Your yearly Initiation Fee is charged today. Your membership continues as usual."
            : `Your yearly Initiation Fee is charged in ${daysUntilInitiation} day${daysUntilInitiation === 1 ? "" : "s"}. Your membership continues as usual.`,
        });
      }
    }

    // SMS opt-in is now handled by the non-dismissible <SmsOptInGate /> below.

    return items;
  }, [isPendingActivation, membership, hasPaymentIssues, isInitiationFeePaid, profile]);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex flex-col w-full bg-background">
        {/* Past-due dunning banner (highest priority) */}
        <PastDueBanner />
        <BankPaymentClearingNotice />

        {/* Card expiring banner (next priority) */}
        <CardExpiringNotice />

        {/* Consolidated notification bar */}
        <NotificationBar items={notifications} />

        {isAccountPaused(membership) && (
          <div className="border-b border-border bg-muted/40 px-4 py-3">
            <Alert className="mx-auto max-w-7xl border-accent/30 bg-background">
              <AlertTitle>Account paused</AlertTitle>
            </Alert>
          </div>
        )}

        {membership?.status === "frozen" && (
          <div className="border-b border-border bg-muted/40 px-4 py-3">
            <Alert className="mx-auto max-w-7xl border-accent/30 bg-background">
              <Snowflake className="h-4 w-4 text-accent" />
              <AlertTitle>Membership frozen</AlertTitle>
              <AlertDescription>
                Your portal and the Storm Wellness website remain available. Membership credits, club access, and member discounts are paused during your freeze.
              </AlertDescription>
            </Alert>
          </div>
        )}
        
        {/* Info banners */}
        
        <ClosingTonightBanner />
        <MaintenanceJuly23Banner />
        <MemorialDayHoursBanner />
        <WifiBanner />
        
        {/* Waiver reminder (keeps its own logic) */}
        <WaiverReminderNotice />
        
        <div className="flex flex-1 flex-col md:flex-row">
          <MemberSidebar />
          <SidebarInset className="flex-1 min-w-0">
            <header className="h-14 sm:h-16 border-b border-border flex items-center justify-between px-3 sm:px-4 bg-card sticky top-0 z-40">
              <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                <SidebarTrigger className="touch-target" />
                {title && (
                  <h1 className="text-base sm:text-lg font-semibold truncate">{title}</h1>
                )}
              </div>
              <div className="flex items-center gap-1 sm:gap-2">
                <Button variant="ghost" size="sm" className="touch-target gap-1.5" asChild>
                  <Link to="/member/support">
                    <MessageCircle className="h-5 w-5" />
                    <span className="hidden sm:inline text-xs">Support</span>
                  </Link>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="touch-target" aria-label="Open account menu">
                      <User className="h-5 w-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem asChild>
                      <Link to="/member/profile">My account</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/member/support">Support</Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={async () => {
                        await signOut();
                        navigate("/auth");
                      }}
                    >
                      <LogOut className="h-4 w-4 mr-2" /> Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>
            <PWAInstallPrompt />
            <SmsOptInGate />
            <main className="p-4 sm:p-6 pb-[calc(8rem+env(safe-area-inset-bottom))] md:pb-6">
              <div className="mb-4"><MembershipAgreementNotice /></div>
              {children}
            </main>
          </SidebarInset>
        </div>
        
        {/* Mobile bottom tab bar */}
        <MemberBottomNav />

        {/* Celestial Gold class-milestone celebration (auto-mounts when unseen) */}
        <MilestoneCelebrationHost />

        {/* Tiered achievement celebrations (Founding / Big / Small toast) */}
        <AchievementCelebrationHost />
      </div>
    </SidebarProvider>
  );
}
