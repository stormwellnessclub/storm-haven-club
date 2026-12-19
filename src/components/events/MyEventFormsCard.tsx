import { Link } from "react-router-dom";
import { formatInTimeZone } from "date-fns-tz";
import { FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMyEventIntakeForms } from "@/hooks/useMyEventIntakeForms";
import { dashboardEventForms } from "@/lib/eventGuestPrep";

/** Dashboard prompt for reserved guests: opens their own event guest form until the event starts. */
export function MyEventFormsCard() {
  const { data = [] } = useMyEventIntakeForms();
  const forms = dashboardEventForms(data);
  if (forms.length === 0) return null;
  return (
    <>
      {forms.map((f) => (
        <Card key={f.access_token} className="border-gold/40" data-testid="dashboard-event-form">
          <CardContent className="flex flex-col sm:flex-row sm:items-center gap-4 py-4">
            <FileText className="h-8 w-8 text-gold shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="font-medium flex items-center gap-2 flex-wrap">
                {f.event_title}
                <Badge variant="outline" className="text-xs">{f.completed ? "Completed" : "Not completed"}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{formatInTimeZone(f.starts_at, "America/Detroit", "EEEE, MMMM d")}</p>
            </div>
            <Button asChild>
              <Link to={`/events/print-requests/${f.access_token}`}>Personalize My Vision Board</Link>
            </Button>
          </CardContent>
        </Card>
      ))}
    </>
  );
}
