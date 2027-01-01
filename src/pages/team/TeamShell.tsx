import { type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Loader2, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRoles } from "@/hooks/useUserRoles";
import { useTeamAccess, type TeamAccess } from "@/hooks/useTeamAccess";
import { getDefaultAdminPage } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { NoIndex } from "@/components/seo/NoIndex";

export const serif = { fontFamily: "'Instrument Serif', serif" };

/** The staff side for trainers, instructors and therapists: their own work, and a switch to their own account. */
export function TeamShell({ children }: { children: (access: TeamAccess) => ReactNode }) {
  const { user, authReady, signOut } = useAuth();
  const { roles, resolved } = useUserRoles();
  const location = useLocation();
  const navigate = useNavigate();
  const team = useTeamAccess();

  if (authReady && !user) return <Navigate to="/auth" state={{ from: location }} replace />;

  const access = team.data;
  const onSchedule = !!(access?.instructor_id || access?.therapist_id);
  const staffHome = roles.length ? getDefaultAdminPage(roles) : null;
  const loading = !authReady || team.isLoading || (!resolved && !onSchedule);
  const link = "inline-flex min-h-[44px] items-center border-b border-transparent px-1 hover:border-[#C5A059]";

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1A1A1A]">
      <NoIndex />
      <header className="border-b border-[#E5E2DD] bg-[#F5F2ED]">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 pt-4">
          <Link to="/team" style={serif} className="text-2xl italic">Storm Team</Link>
          <Button variant="ghost" size="sm" onClick={async () => { await signOut(); navigate("/auth", { replace: true }); }}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
        {access && (
          <nav aria-label="Team" className="mx-auto flex max-w-3xl flex-wrap gap-x-5 px-4 pb-1 text-sm">
            {onSchedule && <Link className={link} to="/team">My schedule</Link>}
            {access.is_trainer && <Link className={link} to="/admin/pt/m">Training clients</Link>}
            {access.instructor_id && <Link className={link} to="/instructor/pay">Hours and pay</Link>}
            {staffHome && staffHome !== "/team" && <Link className={link} to={staffHome}>{staffHome === "/admin" ? "Admin" : "Staff tools"}</Link>}
            <Link className={link} to={access.has_membership ? "/member" : "/portal"}>{access.has_membership ? "My membership" : "My own bookings"}</Link>
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        {loading ? <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" aria-label="Loading" />
          : team.isError ? (
            <div className="py-12">
              <p className="mb-4">Your schedule could not be loaded. Check your connection and try again.</p>
              <Button onClick={() => team.refetch()}>Try again</Button>
            </div>
          ) : access && onSchedule ? children(access) : (
            <div className="py-12">
              <h1 style={serif} className="mb-3 text-3xl">{staffHome ? "No schedule on this login yet" : "This page is for the Storm team"}</h1>
              <p className="mb-5 max-w-lg text-sm">
                {staffHome
                  ? "Ask a manager to press \"Send login email\" next to your name on the Instructors or spa therapist list. That connects your schedule."
                  : "If you work at Storm, ask a manager to turn on your login."}
              </p>
              <Button asChild><Link to={staffHome && staffHome !== "/team" ? staffHome : "/member"}>{staffHome && staffHome !== "/team" ? "Go to staff tools" : "Go to my account"}</Link></Button>
            </div>
          )}
      </main>
    </div>
  );
}
