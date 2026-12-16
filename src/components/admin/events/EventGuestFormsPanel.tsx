import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatInTimeZone } from "date-fns-tz";
import { ChevronDown, ChevronRight, Copy, Printer } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const TZ = "America/Detroit";
const SITE = "https://stormwellnessclub.com";
type FileRow = { path: string; name: string };

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const guestName = (t: any) =>
  `${t.attendee_first_name || (t.is_gift ? "" : t.buyer_first_name) || ""} ${t.attendee_last_name || (t.is_gift ? "" : t.buyer_last_name) || ""}`.trim()
  || (t.is_gift ? `Guest of ${t.buyer_first_name ?? ""} ${t.buyer_last_name ?? ""}`.trim() : "Guest");

/** Guest list with each guest's print-request form, for events that have a form cut-off set. */
export function EventGuestFormsPanel({ event }: { event: { id: string; title: string; capacity: number | null; intake_closes_at: string | null } }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const { data: forms = [], isLoading, error } = useQuery({
    queryKey: ["event-guest-forms", event.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_intake_forms")
        .select("id, access_token, answers, files, submitted_at, link_sent_at, event_tickets!inner(status, ticket_type, is_gift, attendee_first_name, attendee_last_name, attendee_email, attendee_phone, buyer_first_name, buyer_last_name, buyer_email, buyer_phone)")
        .eq("event_id", event.id)
        .eq("event_tickets.status", "paid")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const filled = forms.filter((f) => f.submitted_at || (f.files ?? []).length > 0);
  const linkFor = (f: any) => `${SITE}/events/print-requests/${f.access_token}`;
  const copyLink = async (f: any) => {
    await navigator.clipboard.writeText(linkFor(f));
    toast.success("Form link copied");
  };
  const openFile = async (file: FileRow) => {
    const { data, error } = await supabase.storage.from("event-intake-uploads").createSignedUrl(file.path, 300);
    if (error || !data?.signedUrl) return toast.error("Could not open that file");
    window.open(data.signedUrl, "_blank", "noopener");
  };

  const printList = () => {
    const rows = forms.map((f) => {
      const t = f.event_tickets; const a = f.answers ?? {};
      return `<section><h2>${esc(guestName(t))}</h2>
        <p>${t.ticket_type === "member" ? "Member" : "Non-member"} · ${esc(t.attendee_phone || t.buyer_phone || "")} · ${esc(t.attendee_email || t.buyer_email || "")}</p>
        <p><b>Favorite color:</b> ${esc(a.favorite_color || "—")}</p><p><b>Horoscope:</b> ${esc(a.horoscope || "—")}</p>
        <p><b>Links:</b> ${(a.links ?? []).map(esc).join("<br>") || "—"}</p>
        <p><b>Files:</b> ${(f.files ?? []).map((x: FileRow) => esc(x.name)).join(", ") || "—"}</p>
        <p><b>Notes:</b> ${esc(a.notes || "—")}</p>${f.submitted_at ? "" : "<p><i>Form not filled in yet</i></p>"}</section>`;
    }).join("");
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!doctype html><title>${esc(event.title)} guest list</title><style>body{font:14px/1.5 Georgia,serif;margin:32px}h1{font-size:22px}section{border-top:1px solid #999;padding:12px 0;break-inside:avoid}h2{font-size:17px;margin:0}p{margin:4px 0}</style><h1>${esc(event.title)}: ${forms.length} guests</h1>${rows}`);
    w.document.close(); w.focus(); w.print();
  };

  if (!event.intake_closes_at) return null;
  return (
    <Card data-testid="event-guest-forms">
      <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-3">
        <div>
          <CardTitle>Guest list and print requests</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            {forms.length} reserved{event.capacity ? ` of ${event.capacity} · ${Math.max(event.capacity - forms.length, 0)} open` : ""} · {filled.length} forms filled in · {forms.length - filled.length} missing ·
            forms close {formatInTimeZone(event.intake_closes_at, TZ, "EEE, MMM d 'at' h:mm a")}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={printList} disabled={forms.length === 0}><Printer className="h-4 w-4 mr-1" /> Print this list</Button>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">Loading guests…</p>}
        {error && <p className="text-sm text-destructive">Could not load the guest forms.</p>}
        {!isLoading && !error && (
          <Table>
            <TableHeader><TableRow><TableHead /><TableHead>Guest</TableHead><TableHead>Type</TableHead><TableHead>Phone</TableHead><TableHead>Form</TableHead><TableHead /></TableRow></TableHeader>
            <TableBody>
              {forms.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No paid reservations yet.</TableCell></TableRow>}
              {forms.map((f) => {
                const t = f.event_tickets; const a = f.answers ?? {}; const files: FileRow[] = f.files ?? []; const open = openId === f.id;
                const done = !!f.submitted_at || files.length > 0;
                return (
                  <Fragment key={f.id}>
                    <TableRow className="cursor-pointer" onClick={() => setOpenId(open ? null : f.id)}>
                      <TableCell className="w-8">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</TableCell>
                      <TableCell>
                        <div>{guestName(t)}</div>
                        <div className="text-xs text-muted-foreground">{t.attendee_email || t.buyer_email}</div>
                      </TableCell>
                      <TableCell><Badge variant={t.ticket_type === "member" ? "default" : "secondary"}>{t.ticket_type === "member" ? "Member" : "Non-Member"}</Badge></TableCell>
                      <TableCell className="text-sm">{t.attendee_phone || t.buyer_phone || "—"}</TableCell>
                      <TableCell><Badge variant={done ? "default" : "outline"}>{done ? "Filled in" : "Not yet"}</Badge></TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); copyLink(f); }}><Copy className="h-4 w-4 mr-1" /> Copy form link</Button>
                      </TableCell>
                    </TableRow>
                    {open && (
                      <TableRow>
                        <TableCell />
                        <TableCell colSpan={5} className="text-sm space-y-1 bg-muted/30">
                          <p><span className="text-muted-foreground">Favorite color:</span> {a.favorite_color || "—"}</p>
                          <p><span className="text-muted-foreground">Horoscope:</span> {a.horoscope || "—"}</p>
                          <p className="break-all"><span className="text-muted-foreground">Links:</span>{" "}
                            {(a.links ?? []).length === 0 ? "—" : (a.links as string[]).map((l) => /^https?:\/\//i.test(l)
                              ? <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="underline block">{l}</a> : <span key={l} className="block">{l}</span>)}
                          </p>
                          <div><span className="text-muted-foreground">Files to print:</span>{" "}
                            {files.length === 0 ? "—" : <span className="flex flex-wrap gap-2 mt-1">{files.map((file) => (
                              <Button key={file.path} variant="outline" size="sm" onClick={() => openFile(file)}>{file.name}</Button>))}</span>}
                          </div>
                          <p className="whitespace-pre-wrap"><span className="text-muted-foreground">Notes:</span> {a.notes || "—"}</p>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
