import { Link, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { noteProblem } from "@/hooks/useFounderRecords";
import { readPlace } from "@/lib/founderReturn";
import { NoIndex } from "@/components/seo/NoIndex";
import { CookieSettingsLink } from "@/components/consent/CookieBanner";

const NotFound = () => {
  const location = useLocation(), [dashboard, setDashboard] = useState<string | null>(null);

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
    // If the owner got here from the dashboard, write it down so it shows in System health.
    const from = readPlace();
    setDashboard(from?.url ?? null);
    if (from) noteProblem(location.pathname, "page not found");
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <NoIndex />
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Oops! Page not found</p>
        {dashboard && <p className="mb-4"><Link to={dashboard} className="text-primary underline hover:text-primary/90">Back to your dashboard</Link></p>}
        <a href="/" className="text-primary underline hover:text-primary/90">
          Return to Home
        </a>
        <div className="mt-6">
          <CookieSettingsLink className="text-xs text-muted-foreground underline" />
        </div>
      </div>
    </div>
  );
};

export default NotFound;
