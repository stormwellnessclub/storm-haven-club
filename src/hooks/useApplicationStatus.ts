import { isAccountPaused } from "@/lib/accountPause";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type ApplicationStatus = 
  | "loading"
  | "active_member"           // Has approved membership and activated
  | "pending_activation"      // Approved but needs to choose start date
  | "pending_application"     // Application submitted, awaiting review
  | "unlinked_member"         // Member exists with matching email but not linked
  | "no_application";         // No application on file

export interface ApplicationStatusResult {
  status: ApplicationStatus;
  applicationData?: {
    id: string;
    full_name: string;
    email: string;
    membership_plan: string;
    created_at: string;
    status: string;
    stripe_customer_id?: string | null;
    card_brand?: string | null;
    card_last4?: string | null;
    card_exp_month?: number | null;
    card_exp_year?: number | null;
  };
  memberData?: {
    id: string;
    member_id: string;
    membership_type: string;
    status: string;
    approved_at: string | null;
    activation_deadline: string | null;
    activated_at: string | null;
    first_name: string;
    last_name: string;
    email: string;
    gender?: string | null;
    is_founding_member?: boolean | null;
    annual_fee_paid_at?: string | null;
    locked_start_date?: string | null;
  };
  unlinkedMemberData?: {
    id: string;
    email: string;
    status: string;
    first_name: string;
    last_name: string;
  };
}

// Helper function to delay execution
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper function to attempt member linking with retries
async function attemptMemberLink(maxRetries: number = 3): Promise<{
  success: boolean;
  linkedMember?: any;
  error?: any;
}> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    console.log(`[useApplicationStatus] Link attempt ${attempt}/${maxRetries}`);
    
    const { data: linkedResult, error: linkError } = await supabase
      .rpc("link_member_by_email");

    if (!linkError && linkedResult && linkedResult.length > 0) {
      console.log("[useApplicationStatus] Successfully linked member:", linkedResult[0].email);
      return { success: true, linkedMember: linkedResult[0] };
    }

    if (linkError) {
      console.warn(`[useApplicationStatus] Link attempt ${attempt} failed:`, linkError.message);
      
      // If it's an auth error, try refreshing the session
      if (linkError.message?.includes("jwt") || linkError.code === "PGRST301") {
        console.log("[useApplicationStatus] Auth error detected, refreshing session...");
        const { error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError) {
          console.error("[useApplicationStatus] Session refresh failed:", refreshError);
        }
      }
    }

    // Wait before retrying (except on last attempt)
    if (attempt < maxRetries) {
      await delay(500 * attempt); // Exponential backoff: 500ms, 1000ms, 1500ms
    }
  }

  return { success: false, error: "All link attempts failed" };
}

export function useApplicationStatus() {
  const { user, authReady } = useAuth();

  return useQuery({
    queryKey: ["application-status", user?.id],
    queryFn: async (): Promise<ApplicationStatusResult> => {
      if (!user) {
        return { status: "no_application" };
      }

      // First check if user is already an active member (linked by user_id)
      const { data: memberData, error: memberError } = await supabase
        .from("members")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (memberError) {
        console.error("[useApplicationStatus] Error fetching member data:", memberError);
        throw memberError;
      }

      // If member found and linked, check their status
      if (memberData) {
        if (["active", "frozen", "past_due"].includes(memberData.status) || isAccountPaused(memberData)) {
          return {
            status: "active_member",
            memberData,
          };
        }
        
        if (memberData.status === "pending_activation") {
          return {
            status: "pending_activation",
            memberData,
          };
        }
      }

      // No member linked to this account. A membership with the same email is
      // never attached automatically: the person first confirms a code emailed
      // to the address on the membership (UnlinkedMemberFix).
      if (!memberData && user.email) {
        const { data: hasUnlinked, error: unlinkedError } = await (supabase as any).rpc("has_unlinked_membership");
        if (unlinkedError) {
          console.warn("[useApplicationStatus] Unlinked membership check failed:", unlinkedError.message);
        }
        if (hasUnlinked === true) {
          return {
            status: "unlinked_member",
            unlinkedMemberData: { id: "", email: user.email, status: "", first_name: "", last_name: "" },
          };
        }
      }

      // Check for pending application by email (with exact match validation)
      if (user.email) {
        const { data: applicationData, error: appError } = await supabase
          .from("membership_applications")
          .select("*")
          .ilike("email", user.email)
          .eq("status", "pending")
          .maybeSingle();

        if (appError) {
          console.error("[useApplicationStatus] Error fetching application:", appError);
        }

        // Validate that application email exactly matches user email (case-insensitive)
        if (applicationData && applicationData.email?.toLowerCase() === user.email.toLowerCase()) {
          return {
            status: "pending_application",
            applicationData,
          };
        }
      }

      // No member record or pending application found
      return { status: "no_application" };
    },
    enabled: authReady && !!user,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    retry: 2,
  });
}
