import { AdminLayout } from "@/components/admin/AdminLayout";
import { MembershipInterestTab } from "@/components/admin/MembershipInterestTab";

export default function MembershipInvitationRequests() {
  return (
    <AdminLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">Membership Invitation Requests</h1>
          <p className="text-sm text-muted-foreground">
            People who asked for an invitation to apply. Submitted applications are on the Applications screen.
          </p>
        </div>
        <MembershipInterestTab />
      </div>
    </AdminLayout>
  );
}
