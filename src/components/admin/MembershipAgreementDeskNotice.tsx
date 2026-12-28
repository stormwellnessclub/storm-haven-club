import { useQuery } from "@tanstack/react-query";
import { FileSignature, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMembershipAgreement } from "@/hooks/useMembershipAgreement";
import { needsFirstAgreementSignature } from "@/lib/membershipAgreement";
import { applicationHasCurrentAgreement } from "@/lib/membershipAgreementActivation";
import { resolvePdfUrl } from "@/lib/pdfAssets";

// Shown to staff wherever a member is checked in or opened, until the member signs.
// It never blocks entry, activation or billing.
export function MembershipAgreementDeskNotice({ memberId }: { memberId?: string | null }) {
  const q = useMembershipAgreement(memberId || undefined);
  if (!memberId || !q.data || q.data.member_id !== memberId || !needsFirstAgreementSignature(q.data)) return null;
  return (
    <div role="alert" data-testid="agreement-desk-notice" className="rounded-lg border-2 border-amber-500 bg-amber-50 p-4 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
      <div className="flex items-start gap-3">
        <FileSignature className="mt-0.5 h-6 w-6 shrink-0" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-base font-semibold">Needs to sign Membership Agreement</p>
          <p className="text-sm">
            Ask them to sign in to their account on their phone. The Membership Agreement is the first thing on their dashboard.
          </p>
          <Button variant="outline" size="sm" asChild>
            <a href={resolvePdfUrl(q.data.current.document_url)} target="_blank" rel="noopener noreferrer">
              Open Membership Agreement
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}

// Tells staff, before they activate an approved applicant, whether the signature is in.
export function ApplicationAgreementLabel({ applicationId }: { applicationId?: string | null }) {
  const q = useQuery({
    queryKey: ["application-agreement-signed", applicationId],
    enabled: !!applicationId,
    queryFn: () => applicationHasCurrentAgreement(applicationId!),
    staleTime: 0,
  });
  if (!applicationId || q.isLoading || q.error) return null;
  return q.data ? (
    <p data-testid="application-agreement-label" className="flex items-center gap-2 rounded-md border border-green-600/40 bg-green-50 p-3 text-sm font-medium text-green-900 dark:bg-green-950/40 dark:text-green-100">
      <CheckCircle2 className="h-4 w-4 shrink-0" /> Membership Agreement signed
    </p>
  ) : (
    <p data-testid="application-agreement-label" className="flex items-start gap-2 rounded-md border border-amber-500/60 bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
      <FileSignature className="mt-0.5 h-4 w-4 shrink-0" />
      <span><span className="font-medium">Waiting on Membership Agreement signature.</span> You can still activate and charge. The front desk will be alerted at check-in until it is signed.</span>
    </p>
  );
}
