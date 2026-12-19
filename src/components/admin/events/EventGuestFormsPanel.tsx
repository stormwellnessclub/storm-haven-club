import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { AlertTriangle, ChevronDown, ChevronRight, Copy, Download, FileDown, Printer, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { changedAfterPrinting, completionLabel, completionOf, PRINT_STATUSES, printStatusLabel, toCsv } from "@/lib/eventGuestPrep";

const TZ = "America/Detroit";
const SITE = "https://stormwellnessclub.com";
const BUCKET = "event-intake-uploads";
type FileRow = { path: string; name: string; type?: string; print_path?: string | null };
type PrepEvent = {
  id: string; title: string; capacity: number | null; intake_closes_at: string | null;
  intake_max_images?: number | null; intake_max_links?: number | null; intake_outreach_approved?: boolean | null; intake_portal_open?: boolean | null;
};

const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const guestName = (t: any) =>
  `${t.attendee_first_name || (t.is_gift ? "" : t.buyer_first_name) || ""} ${t.attendee_last_name || (t.is_gift ? "" : t.buyer_last_name) || ""}`.trim()
  || (t.is_gift ? `Guest of ${t.buyer_first_name ?? ""} ${t.buyer_last_name ?? ""}`.trim() : "Guest");
const when = (iso: string | null | undefined) => (iso ? formatInTimeZone(iso, TZ, "MMM d, h:mm a") : "—");
const previewPath = (f: FileRow) => f.print_path || (/hei[cf]$/i.test(f.type ?? "") ? null : f.path);
const saveBlob = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

/** Guest Preparation: every reserved guest, her form answers and images, and where her printing stands. */
export function EventGuestFormsPanel({ event }: { event: PrepEvent }) {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const formFilter = params.get("prep_form") ?? "all";
  const printFilter = params.get("prep_print") ?? "all";
  const setFilter = (key: string, value: string) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value === "all") next.delete(key); else next.set(key, value);
    return next;
  }, { replace: true });
  const [openId, setOpenId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const queryKey = ["event-guest-forms", event.id];

  const { data: forms = [], isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_intake_forms")
        .select("id, access_token, answers, files, submitted_at, guest_updated_at, first_opened_at, link_sent_at, reminder_sent_at, print_status, print_status_at, event_tickets!inner(status, ticket_type, is_gift, created_at, attendee_first_name, attendee_last_name, attendee_email, attendee_phone, buyer_first_name, buyer_last_name, buyer_email, buyer_phone)")
        .eq("event_id", event.id)
        .eq("event_tickets.status", "paid")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  // Short-lived preview links for the open guest's images (staff only, by storage rules).
  const openForm = forms.find((f) => f.id === openId);
  const openPaths = ((openForm?.files ?? []) as FileRow[]).map(previewPath).filter(Boolean) as string[];
  const { data: previews = {} } = useQuery({
    queryKey: ["event-guest-form-previews", openId, openPaths.join("|")],
    enabled: openPaths.length > 0,
    queryFn: async () => {
      const { data } = await supabase.storage.from(BUCKET).createSignedUrls(openPaths, 600);
      return Object.fromEntries((data ?? []).filter((s) => s.path && s.signedUrl).map((s) => [s.path as string, s.signedUrl]));
    },
  });

  const shown = useMemo(() => forms.filter((f) => {
    const c = completionOf(f);
    if (formFilter === "changed") { if (!changedAfterPrinting(f)) return false; }
    else if (formFilter !== "all" && c !== formFilter) return false;
    return printFilter === "all" || f.print_status === printFilter;
  }), [forms, formFilter, printFilter]);
  const responded = forms.filter((f) => f.submitted_at).length;
  const changed = forms.filter(changedAfterPrinting).length;

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.rpc("staff_set_event_intake_print_status", { _form_id: id, _status: status });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey }),
    onError: () => toast.error("Could not change the printing status"),
  });

  const send = useMutation({
    mutationFn: async (body: { mode: "unsent" | "reminder" | "one"; form_id?: string }) => {
      const { data, error } = await supabase.functions.invoke("event-intake-outreach", { body: { event_id: event.id, ...body } });
      if (error) {
        let message = "Could not send";
        try { message = (await (error as any).context?.json())?.error || message; } catch { /* keep default */ }
        throw new Error(message);
      }
      return data as { sent: number };
    },
    onSuccess: (d) => { toast.success(d.sent === 0 ? "Nobody left to send to" : `Sent to ${d.sent} guest${d.sent === 1 ? "" : "s"}`); qc.invalidateQueries({ queryKey }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const linkFor = (f: any) => `${SITE}/events/print-requests/${f.access_token}`;
  const copyLink = async (f: any) => { await navigator.clipboard.writeText(linkFor(f)); toast.success("Form link copied"); };
  const fetchFile = async (path: string) => {
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !data) throw new Error("download failed");
    return data;
  };
  const downloadOne = async (file: FileRow, printCopy = false) => {
    try {
      const path = printCopy && file.print_path ? file.print_path : file.path;
      saveBlob(await fetchFile(path), printCopy ? file.name.replace(/\.hei[cf]$/i, "") + ".jpg" : file.name);
    } catch { toast.error("Could not download that image"); }
  };
  const downloadAll = async (f: any) => {
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const files: FileRow[] = f.files ?? [];
      for (const [i, file] of files.entries()) {
        zip.file(`${i + 1}-${file.name}`, await fetchFile(file.path));
        if (file.print_path) zip.file(`${i + 1}-${file.name.replace(/\.hei[cf]$/i, "")}-print.jpg`, await fetchFile(file.print_path));
      }
      saveBlob(await zip.generateAsync({ type: "blob", compression: "STORE" }), `${guestName(f.event_tickets).replace(/[^A-Za-z0-9]+/g, "-")}-images.zip`);
    } catch { toast.error("Could not download the images"); }
  };

  const exportList = () => {
    const rows = [["Guest", "Type", "Email", "Phone", "Reserved", "Form", "Favorite colors", "Horoscope", "Images", "Words to print", "Something specific", "Direct image links", "Submitted", "Last updated", "Printing status", "Changed after printing"]];
    for (const f of forms) {
      const t = f.event_tickets; const a = f.answers ?? {};
      rows.push([guestName(t), t.ticket_type === "member" ? "Member" : "Non-member", t.attendee_email || t.buyer_email || "", t.attendee_phone || t.buyer_phone || "", when(t.created_at),
        completionLabel(completionOf(f)), a.color_no_preference ? "No preference" : a.favorite_colors || "", a.horoscope || "", ((f.files ?? []) as FileRow[]).map((x) => x.name).join("; "),
        a.words || "", a.something_specific || "", (a.links ?? []).join(" "), when(f.submitted_at), when(f.guest_updated_at), printStatusLabel(f.print_status), changedAfterPrinting(f) ? "Yes" : ""]);
    }
    saveBlob(new Blob(["\ufeff" + toCsv(rows)], { type: "text/csv;charset=utf-8" }), `${event.title.replace(/[^A-Za-z0-9]+/g, "-")}-guest-preparation.csv`);
  };

  const printList = () => {
    const rows = forms.map((f) => {
      const t = f.event_tickets; const a = f.answers ?? {};
      return `<section><h2>${esc(guestName(t))} <small>${esc(printStatusLabel(f.print_status))}${changedAfterPrinting(f) ? " · changed after printing" : ""}</small></h2>
        <p>${t.ticket_type === "member" ? "Member" : "Non-member"} · ${esc(t.attendee_phone || t.buyer_phone || "")} · ${esc(t.attendee_email || t.buyer_email || "")}</p>
        ${!f.submitted_at ? "<p><i>Form not completed yet</i></p>" : a.no_materials ? "<p><i>Does not need personalized materials</i></p>" : ""}
        <p><b>Favorite colors:</b> ${esc(a.color_no_preference ? "No preference" : a.favorite_colors || "—")}</p>
        <p><b>Horoscope:</b> ${esc(a.horoscope || "—")}</p>
        <p><b>Images:</b> ${((f.files ?? []) as FileRow[]).map((x) => esc(x.name)).join(", ") || "—"}</p>
        <p><b>Direct image links:</b> ${(a.links ?? []).map(esc).join("<br>") || "—"}</p>
        <p style="white-space:pre-wrap"><b>Words to print:</b> ${esc(a.words || "—")}</p>
        <p style="white-space:pre-wrap"><b>Something specific:</b> ${esc(a.something_specific || "—")}</p></section>`;
    }).join("");
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!doctype html><title>${esc(event.title)} guest preparation</title><style>body{font:14px/1.5 Georgia,serif;margin:32px}h1{font-size:22px}section{border-top:1px solid #999;padding:12px 0;break-inside:avoid}h2{font-size:17px;margin:0}small{font-weight:normal;color:#555}p{margin:4px 0}</style><h1>${esc(event.title)}: guest preparation · ${forms.length} guests</h1>${rows}`);
    w.document.close(); w.focus(); w.print();
  };

  if (!event.intake_closes_at) return null;
  const approved = !!event.intake_outreach_approved;
  return (
    <Card data-testid="event-guest-forms">
      <CardHeader className="space-y-3">
        <div className="flex flex-row items-start justify-between flex-wrap gap-3">
          <div>
            <CardTitle>Guest Preparation</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {forms.length} reserved{event.capacity ? ` of ${event.capacity}` : ""} · {responded} responded · {forms.length - responded} not yet
              {changed > 0 ? ` · ${changed} changed after printing` : ""} · deadline {formatInTimeZone(event.intake_closes_at, TZ, "EEE, MMM d 'at' h:mm a")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={exportList} disabled={forms.length === 0}><FileDown className="h-4 w-4 mr-1" /> Export list</Button>
            <Button variant="outline" size="sm" onClick={printList} disabled={forms.length === 0}><Printer className="h-4 w-4 mr-1" /> Print summary</Button>
            <Button variant="outline" size="sm" onClick={() => setShowSettings((s) => !s)}>Deadline and limits</Button>
          </div>
        </div>
        {showSettings && <PrepSettings event={event} />}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={formFilter} onValueChange={(v) => setFilter("prep_form", v)}>
            <SelectTrigger className="w-48 h-9" aria-label="Filter by form"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All forms</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="no_materials">Nothing needed</SelectItem>
              <SelectItem value="not_yet">Not yet</SelectItem>
              <SelectItem value="changed">Changed after printing</SelectItem>
            </SelectContent>
          </Select>
          <Select value={printFilter} onValueChange={(v) => setFilter("prep_print", v)}>
            <SelectTrigger className="w-48 h-9" aria-label="Filter by printing status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All printing statuses</SelectItem>
              {PRINT_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={!approved || send.isPending} onClick={() => send.mutate({ mode: "unsent" })}><Send className="h-4 w-4 mr-1" /> Send form to guests not yet sent</Button>
            <Button size="sm" variant="outline" disabled={!approved || send.isPending} onClick={() => send.mutate({ mode: "reminder" })}>Remind guests who have not responded</Button>
          </div>
        </div>
        {!approved && <p className="text-sm text-muted-foreground" data-testid="guest-prep-messages-off">Messages are off until the owner approves the form. Nothing has been sent to guests.</p>}
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">Loading guests…</p>}
        {error && <p className="text-sm text-destructive">Could not load the guest forms.</p>}
        {!isLoading && !error && (
          <Table>
            <TableHeader><TableRow><TableHead /><TableHead>Guest</TableHead><TableHead>Reservation</TableHead><TableHead>Form</TableHead><TableHead>Updated</TableHead><TableHead>Printing</TableHead></TableRow></TableHeader>
            <TableBody>
              {shown.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">{forms.length === 0 ? "No paid reservations yet." : "No guests match these filters."}</TableCell></TableRow>}
              {shown.map((f) => {
                const t = f.event_tickets; const a = f.answers ?? {}; const files: FileRow[] = f.files ?? []; const open = openId === f.id;
                const c = completionOf(f); const flagged = changedAfterPrinting(f);
                return (
                  <Fragment key={f.id}>
                    <TableRow className="cursor-pointer" onClick={() => setOpenId(open ? null : f.id)}>
                      <TableCell className="w-8">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</TableCell>
                      <TableCell>
                        <div>{guestName(t)}</div>
                        <div className="text-xs text-muted-foreground">{t.attendee_email || t.buyer_email}{(t.attendee_phone || t.buyer_phone) ? ` · ${t.attendee_phone || t.buyer_phone}` : ""}</div>
                      </TableCell>
                      <TableCell className="text-sm">
                        <Badge variant={t.ticket_type === "member" ? "default" : "secondary"}>{t.ticket_type === "member" ? "Member" : "Non-Member"}</Badge>
                        <div className="text-xs text-muted-foreground mt-1">Reserved {when(t.created_at)}{t.is_gift ? ` · guest of ${t.buyer_first_name ?? ""}` : ""}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={c === "not_yet" ? "outline" : "default"}>{completionLabel(c)}</Badge>
                        {files.length > 0 && <span className="ml-2 text-xs text-muted-foreground">{files.length} image{files.length === 1 ? "" : "s"}</span>}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {f.submitted_at ? <>Submitted {when(f.submitted_at)}<br />Updated {when(f.guest_updated_at)}</> : f.link_sent_at ? `Sent ${when(f.link_sent_at)}${f.first_opened_at ? " · opened" : ""}` : "Not sent"}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Select value={f.print_status} onValueChange={(status) => setStatus.mutate({ id: f.id, status })}>
                          <SelectTrigger className="w-40 h-9" aria-label={`Printing status for ${guestName(t)}`}><SelectValue /></SelectTrigger>
                          <SelectContent>{PRINT_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                        </Select>
                        {flagged && <div className="mt-1 flex items-center gap-1 text-xs text-destructive"><AlertTriangle className="h-3 w-3" /> Changed after printing</div>}
                      </TableCell>
                    </TableRow>
                    {open && (
                      <TableRow>
                        <TableCell />
                        <TableCell colSpan={5} className="text-sm space-y-3 bg-muted/30">
                          {c === "no_materials" && <p className="italic">Does not need personalized materials.</p>}
                          <p><span className="text-muted-foreground">Favorite colors:</span> {a.color_no_preference ? "No preference" : a.favorite_colors || "—"}</p>
                          <p><span className="text-muted-foreground">Horoscope:</span> {a.horoscope || "—"}</p>
                          <div>
                            <div className="flex items-center gap-3 flex-wrap">
                              <span className="text-muted-foreground">Images to prepare:</span> {files.length === 0 && "—"}
                              {files.length > 0 && <Button variant="outline" size="sm" onClick={() => downloadAll(f)}><Download className="h-4 w-4 mr-1" /> Download all ({files.length})</Button>}
                            </div>
                            {files.length > 0 && (
                              <div className="mt-2 grid grid-cols-2 md:grid-cols-4 gap-3">
                                {files.map((file) => {
                                  const p = previewPath(file);
                                  return (
                                    <div key={file.path} className="border bg-background">
                                      <div className="aspect-square bg-muted flex items-center justify-center overflow-hidden">
                                        {p && previews[p] ? <img src={previews[p]} alt={file.name} className="h-full w-full object-contain" /> : <span className="text-xs text-muted-foreground px-2 text-center">No preview</span>}
                                      </div>
                                      <p className="px-2 pt-1 text-xs truncate">{file.name}</p>
                                      <div className="flex flex-wrap gap-x-3 px-2 pb-2 text-xs">
                                        <button type="button" className="underline" onClick={() => downloadOne(file)}>Download original</button>
                                        {file.print_path && <button type="button" className="underline" onClick={() => downloadOne(file, true)}>JPEG copy</button>}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          <p className="break-all"><span className="text-muted-foreground">Direct image links:</span>{" "}
                            {(a.links ?? []).length === 0 ? "—" : (a.links as string[]).map((l) => /^https?:\/\//i.test(l)
                              ? <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="underline block">{l}</a> : <span key={l} className="block">{l}</span>)}
                          </p>
                          <p className="whitespace-pre-wrap"><span className="text-muted-foreground">Words to print:</span> {a.words || "—"}</p>
                          <p className="whitespace-pre-wrap"><span className="text-muted-foreground">Something specific:</span> {a.something_specific || "—"}</p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <Button variant="ghost" size="sm" onClick={() => copyLink(f)}><Copy className="h-4 w-4 mr-1" /> Copy form link</Button>
                            <Button variant="ghost" size="sm" disabled={!approved || send.isPending} onClick={() => send.mutate({ mode: "one", form_id: f.id })}><Send className="h-4 w-4 mr-1" /> Resend form to this guest</Button>
                          </div>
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

function PrepSettings({ event }: { event: PrepEvent }) {
  const qc = useQueryClient();
  const [deadline, setDeadline] = useState("");
  const [images, setImages] = useState("5");
  const [links, setLinks] = useState("2");
  useEffect(() => {
    setDeadline(event.intake_closes_at ? formatInTimeZone(event.intake_closes_at, TZ, "yyyy-MM-dd'T'HH:mm") : "");
    setImages(String(event.intake_max_images ?? 5));
    setLinks(String(event.intake_max_links ?? 2));
  }, [event.intake_closes_at, event.intake_max_images, event.intake_max_links]);
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("staff_update_event_intake_settings", {
        _event_id: event.id, _closes_at: fromZonedTime(deadline, TZ).toISOString(), _max_images: Number(images), _max_links: Number(links),
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Saved"); qc.invalidateQueries(); },
    onError: () => toast.error("Could not save. Managers and admins can change these."),
  });
  const portal = useMutation({
    mutationFn: async (open: boolean) => {
      const { error } = await supabase.rpc("staff_set_event_intake_portal_open", { _event_id: event.id, _open: open });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Saved"); qc.invalidateQueries(); },
    onError: () => toast.error("Could not save. Managers and admins can change these."),
  });
  return (
    <form className="flex flex-wrap items-end gap-3 border p-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="space-y-1"><Label htmlFor="prep-deadline">Preparation deadline (Michigan time)</Label>
        <Input id="prep-deadline" type="datetime-local" required value={deadline} onChange={(e) => setDeadline(e.target.value)} className="w-60" /></div>
      <div className="space-y-1"><Label htmlFor="prep-images">Images per guest</Label>
        <Input id="prep-images" type="number" min={0} max={20} required value={images} onChange={(e) => setImages(e.target.value)} className="w-28" /></div>
      <div className="space-y-1"><Label htmlFor="prep-links">Image links per guest</Label>
        <Input id="prep-links" type="number" min={0} max={10} required value={links} onChange={(e) => setLinks(e.target.value)} className="w-28" /></div>
      <Button type="submit" size="sm" disabled={save.isPending}>Save</Button>
      <div className="flex items-center gap-2 basis-full">
        <Switch id="prep-portal" checked={!!event.intake_portal_open} disabled={portal.isPending} onCheckedChange={(v) => portal.mutate(v)} />
        <Label htmlFor="prep-portal">Reserved guests see this form in their account (separate from sending messages)</Label>
      </div>
    </form>
  );
}
