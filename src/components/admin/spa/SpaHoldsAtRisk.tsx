import { AlertTriangle, Send } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useResendSpaSetup, useSetSpaAutoSetupMessages, useSpaHoldsAtRisk, useSpaSetupSettings } from "@/hooks/useSpaHoldsAtRisk";
import { holdMissing, holdReminderLabel, holdWhen, lastHoldReminder } from "@/lib/spaHolds";

/** Upcoming spa appointments whose client hasn't finished set-up, with a Resend for each. */
export function SpaHoldsAtRisk({ showSettings = false }: { showSettings?: boolean }) {
  const { data = [], error } = useSpaHoldsAtRisk();
  const settings = useSpaSetupSettings(showSettings);
  const setAuto = useSetSpaAutoSetupMessages();
  const resend = useResendSpaSetup();

  if (!error && data.length === 0 && !showSettings) return null;

  const send = (id: string) =>
    resend.mutate(id, {
      onSuccess: (r) => {
        if (r?.reason === "complete") toast.success("This client has finished everything.");
        else if (r?.ok) toast.success(`Sent by ${[r.sms ? "text" : null, r.email ? "email" : null].filter(Boolean).join(" and ")}.${r.note ? ` ${r.note}` : ""}`);
        else toast.error(r?.note || "Nothing could be sent to this client.", { duration: 8000 });
      },
      onError: (e: any) => toast.error(e?.message || "Could not send the reminder.", { duration: 8000 }),
    });

  return (
    <Card role="status" className={data.length ? "border-destructive/50 bg-destructive/5" : undefined} data-testid="spa-holds-at-risk">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className={`h-5 w-5 shrink-0 ${data.length ? "text-destructive" : "text-muted-foreground"}`} />
            <div>
              <p className="font-semibold">Spa holds at risk</p>
              <p className="text-sm text-muted-foreground">
                {error
                  ? "Could not load spa appointments."
                  : data.length
                    ? `${data.length} upcoming appointment${data.length === 1 ? "" : "s"} still missing set-up`
                    : "Every upcoming spa client has finished their set-up."}
              </p>
            </div>
          </div>
          {showSettings && settings.data && (
            <div className="flex items-center gap-2">
              <Switch
                id="spa-auto-setup"
                checked={settings.data.auto}
                disabled={setAuto.isPending}
                onCheckedChange={(v) => setAuto.mutate(v, { onError: (e: any) => toast.error(e?.message || "Could not save.") })}
              />
              <Label htmlFor="spa-auto-setup" className="text-sm">Automatic reminders to clients (48 and 24 hours before)</Label>
            </div>
          )}
        </div>
        {data.map((r) => (
          <div key={r.appointment_id} className="flex flex-col gap-2 rounded-md border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <p className="font-medium">
                {r.client_name || "Client"} · {r.service_name}
              </p>
              <p className="text-sm text-muted-foreground">
                {holdWhen(r.appointment_date, r.appointment_time)}{r.provider ? ` · ${r.provider}` : ""}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {holdMissing(r).map((m) => <Badge key={m} variant="destructive">{m} needed</Badge>)}
              </div>
              <p className="text-xs text-muted-foreground">{holdReminderLabel(lastHoldReminder(r))}</p>
            </div>
            <Button size="sm" variant="outline" className="shrink-0" disabled={resend.isPending} onClick={() => send(r.appointment_id)}>
              <Send className="mr-1 h-4 w-4" /> Resend
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
