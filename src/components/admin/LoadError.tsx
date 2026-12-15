import { AlertTriangle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Shown in place of figures that could not be loaded, so a failure never looks like a zero. */
export function LoadError({ what, onRetry }: { what: string; onRetry?: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Couldn't load {what}</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>These figures are missing, not zero.</span>
        {onRetry && <Button size="sm" variant="outline" onClick={onRetry}>Try again</Button>}
      </AlertDescription>
    </Alert>
  );
}
