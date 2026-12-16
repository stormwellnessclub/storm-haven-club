import { Fragment, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { formatInTimeZone } from "date-fns-tz";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import { OUTREACH_CATEGORIES, OUTREACH_STATES, categoryLabel, firstFollowUpReady, reasonLabel, stateLabel } from "@/lib/checkoutOutreach";

const PAGE = 50;
const when = (v?: string | null) => (v ? formatInTimeZone(new Date(v), "America/Detroit", "MMM d, h:mm a") : "");
const money = (c: number) => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const db = supabase as any;

type Template = {
  id: string; category: string; override_kind: string | null; override_id: string | null; label: string | null; enabled: boolean; image_url: string | null;
  step1_subject: string; step1_body: string; step1_button: string; step2_subject: string; step2_body: string; step2_button: string;
};

export function UnfinishedCheckouts() {
  const [params, setParams] = useSearchParams();
  const view = params.get("uv") === "wording" ? "wording" : "list";
  const set = (patch: Record<string, string | null>) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    for (const [k, v] of Object.entries(patch)) { if (v === null) next.delete(k); else next.set(k, v); }
    return next;
  }, { replace: true });

  const overview = useQuery({
    queryKey: ["checkout-outreach-overview"],
    queryFn: async () => { const { data, error } = await db.rpc("checkout_outreach_overview"); if (error) throw error; return data as Record<string, number>; },
  });
  const o = overview.data;
  const tiles: [string, string][] = o ? [
    ["Unfinished", String(o.unfinished)], ["Follow-ups waiting", String(o.scheduled)], ["Follow-ups sent", String(o.sent)],
    ["Opened", String(o.opened)], ["Clicked", String(o.clicked)], ["Completed after a follow-up", String(o.completed_after_outreach)],
    ["Recovered revenue", money(o.recovered_cents ?? 0)], ["Card declined", String(o.declined)], ["Payment in progress", String(o.in_progress)],
    ["Not contacted", String(o.skipped)], ["Delivery failures", String((o.failed ?? 0) + (o.bounced ?? 0))], ["Unsubscribed", String(o.unsubscribed)],
  ] : [];

  return (
    <div className="space-y-5 pt-2">
      {overview.isError && <p className="text-sm text-destructive">The totals could not be loaded.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" data-testid="outreach-tiles">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-md border p-3">
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="text-lg font-semibold">{value}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant={view === "list" ? "default" : "outline"} onClick={() => set({ uv: null })}>Checkouts</Button>
        <Button size="sm" variant={view === "wording" ? "default" : "outline"} onClick={() => set({ uv: "wording" })}>Wording</Button>
      </div>
      {view === "list" ? <JourneyList params={params} set={set} /> : <Wording params={params} set={set} />}
    </div>
  );
}

function JourneyList({ params, set }: { params: URLSearchParams; set: (p: Record<string, string | null>) => void }) {
  const category = params.get("uc") ?? "all";
  const state = params.get("us") ?? "all";
  const page = Math.max(0, parseInt(params.get("up") ?? "0", 10) || 0);
  const [open, setOpen] = useState<string | null>(null);
  const { data: rows = [], isLoading, isError } = useQuery({
    queryKey: ["checkout-outreach-list", category, state, page],
    queryFn: async () => {
      const { data, error } = await db.rpc("checkout_outreach_list", { _category: category === "all" ? null : category, _state: state === "all" ? null : state, _limit: PAGE, _offset: page * PAGE });
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Select value={category} onValueChange={(v) => set({ uc: v === "all" ? null : v, up: null })}>
          <SelectTrigger className="w-56" aria-label="Category"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All categories</SelectItem>{OUTREACH_CATEGORIES.map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={state} onValueChange={(v) => set({ us: v === "all" ? null : v, up: null })}>
          <SelectTrigger className="w-52" aria-label="State"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Every state</SelectItem>{OUTREACH_STATES.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {isLoading ? <div className="flex justify-center py-8"><Loader2 className="animate-spin" /></div>
        : isError ? <p className="text-sm text-destructive">The list could not be loaded.</p>
        : rows.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No unfinished checkouts recorded here yet. New ones appear as they happen.</p>
        : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs uppercase text-muted-foreground">
                <tr><th className="p-2" /><th className="p-2">Started</th><th className="p-2">Person</th><th className="p-2">Category</th><th className="p-2">Event or service</th><th className="p-2">State</th><th className="p-2">Follow-ups</th><th className="p-2">Recovered</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const sent = (r.sends ?? []).filter((s: any) => s.status === "sent").length;
                  const waiting = (r.sends ?? []).filter((s: any) => s.status === "scheduled").length;
                  return (
                    <Fragment key={r.id}>
                      <tr className="cursor-pointer border-b hover:bg-muted/30" onClick={() => setOpen(open === r.id ? null : r.id)}>
                        <td className="p-2">{open === r.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
                        <td className="whitespace-nowrap p-2">{when(r.started_at)}</td>
                        <td className="p-2"><div className="font-medium">{r.first_name || r.email}</div>{r.first_name && <div className="text-xs text-muted-foreground">{r.email}</div>}</td>
                        <td className="p-2">{categoryLabel(r.category)}</td>
                        <td className="p-2">{r.item_name || (r.item_kind ?? "").replace(/_/g, " ")}{r.attempts > 1 && <span className="text-xs text-muted-foreground"> · {r.attempts} attempts</span>}</td>
                        <td className="p-2"><Badge variant={r.state === "completed" ? "default" : r.state === "unfinished" ? "secondary" : "outline"}>{stateLabel(r.state)}</Badge></td>
                        <td className="p-2">{sent} sent{waiting ? `, ${waiting} waiting` : ""}</td>
                        <td className="p-2">{r.completed_after_outreach ? money(r.recovered_cents ?? 0) : ""}</td>
                      </tr>
                      {open === r.id && (
                        <tr className="border-b bg-muted/20"><td /><td colSpan={7} className="p-3">
                          {r.suppress_reason && <p className="mb-2 text-sm">Not contacted: {reasonLabel(r.suppress_reason)}</p>}
                          {r.completed_at && <p className="mb-2 text-sm">Completed {when(r.completed_at)}{r.completed_after_outreach ? ", after a follow-up" : ""}</p>}
                          <ul className="space-y-1 text-sm">
                            {(r.sends ?? []).map((s: any) => (
                              <li key={s.step}>
                                <span className="font-medium">{s.step === 1 ? "First" : "Second"} follow-up:</span>{" "}
                                {s.status === "sent" ? `sent ${when(s.sent_at)}` : s.status === "scheduled" ? `due ${when(s.due_at)}` : s.status === "failed" ? `could not be sent (${reasonLabel(s.skip_reason)})` : `not sent (${reasonLabel(s.skip_reason)})`}
                                {s.events?.delivered && " · delivered"}{s.events?.bounced && " · bounced"}{s.events?.complained && " · marked as spam"}
                                {s.events?.opened && ` · opened ${when(s.events.opened)}`}{s.events?.clicked && ` · clicked ${when(s.events.clicked)}`}
                              </li>
                            ))}
                          </ul>
                        </td></tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" disabled={page === 0} onClick={() => set({ up: page > 1 ? String(page - 1) : null })}>Previous</Button>
        <Button size="sm" variant="outline" disabled={rows.length < PAGE} onClick={() => set({ up: String(page + 1) })}>Next</Button>
      </div>
    </div>
  );
}

function Wording({ params, set }: { params: URLSearchParams; set: (p: Record<string, string | null>) => void }) {
  const qc = useQueryClient();
  const selectedId = params.get("ut");
  const { data: templates = [], isLoading } = useQuery({
    queryKey: ["checkout-outreach-templates"],
    queryFn: async () => {
      const { data, error } = await db.from("checkout_outreach_templates").select("*").order("category").order("created_at");
      if (error) throw error;
      return (data ?? []) as Template[];
    },
  });
  const selected = templates.find((t) => t.id === selectedId) ?? null;
  const [draft, setDraft] = useState<Template | null>(null);
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  useEffect(() => { setDraft(selected ? { ...selected } : null); setPreview(null); }, [selected?.id]);
  const dirty = !!draft && !!selected && JSON.stringify(draft) !== JSON.stringify(selected);

  const save = useMutation({
    mutationFn: async (t: Template) => {
      const { id, category, override_kind, override_id, ...rest } = t;
      const { error } = await db.from("checkout_outreach_templates").update(rest).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Saved"); qc.invalidateQueries({ queryKey: ["checkout-outreach-templates"] }); },
    onError: (e: any) => toast.error(e.message || "Could not save"),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("checkout_outreach_templates").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { set({ ut: null }); qc.invalidateQueries({ queryKey: ["checkout-outreach-templates"] }); },
    onError: (e: any) => toast.error(e.message || "Could not remove"),
  });
  const run = useMutation({
    mutationFn: async (v: { action: "preview" | "test"; step: 1 | 2 }) => {
      const { data, error } = await supabase.functions.invoke("checkout-outreach", { body: { action: v.action, template_id: selectedId, step: v.step } });
      if (error) throw error;
      if (data?.ok === false) throw new Error(data.error || "Could not do that");
      return { ...data, action: v.action };
    },
    onSuccess: (d: any) => { if (d.action === "preview") setPreview({ subject: d.subject, html: d.html }); else toast.success(`Test sent to ${d.to}`); },
    onError: (e: any) => toast.error(e.message || "Could not do that"),
  });

  // Events and treatments that can have their own wording.
  const [addFor, setAddFor] = useState<"event" | "spa" | null>(null);
  const targets = useQuery({
    queryKey: ["checkout-outreach-targets", addFor], enabled: !!addFor,
    queryFn: async () => {
      if (addFor === "event") {
        const { data, error } = await supabase.from("events").select("id, title").gte("starts_at", new Date().toISOString()).order("starts_at").limit(100);
        if (error) throw error; return (data ?? []).map((e) => ({ id: e.id, name: e.title }));
      }
      const { data, error } = await supabase.from("spa_services").select("id, name").eq("is_active", true).order("name").limit(300);
      if (error) throw error; return (data ?? []).map((s) => ({ id: s.id, name: s.name }));
    },
  });
  const add = useMutation({
    mutationFn: async (target: { id: string; name: string }) => {
      const { data, error } = await db.from("checkout_outreach_templates")
        .insert({ category: addFor, override_kind: addFor === "event" ? "event" : "spa_service", override_id: target.id, label: target.name }).select("id").single();
      if (error) throw error; return data.id as string;
    },
    onSuccess: (id) => { setAddFor(null); set({ ut: id }); qc.invalidateQueries({ queryKey: ["checkout-outreach-templates"] }); },
    onError: (e: any) => toast.error(/duplicate|unique/i.test(e.message ?? "") ? "That one already has its own wording" : e.message || "Could not add"),
  });

  if (isLoading) return <div className="flex justify-center py-8"><Loader2 className="animate-spin" /></div>;
  const field = (k: keyof Template, v: string) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <aside className="space-y-3">
        {OUTREACH_CATEGORIES.map((c) => (
          <div key={c.key} className="space-y-1">
            {templates.filter((t) => t.category === c.key).map((t) => (
              <button key={t.id} type="button" onClick={() => set({ ut: t.id })}
                className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm ${t.id === selectedId ? "border-primary bg-muted" : "hover:bg-muted/50"}`}>
                <span className={t.override_id ? "pl-3" : "font-medium"}>{t.override_id ? t.label || "Custom wording" : c.label}</span>
                <Badge variant={t.enabled ? "default" : "outline"}>{t.enabled ? "On" : "Off"}</Badge>
              </button>
            ))}
            {(c.key === "event" || c.key === "spa") && (
              <Button size="sm" variant="ghost" className="h-7 px-3 text-xs" onClick={() => setAddFor(c.key)}>
                + Wording for one {c.key === "event" ? "event" : "treatment"}
              </Button>
            )}
            {addFor === c.key && (
              <Select onValueChange={(id) => { const t = (targets.data ?? []).find((x) => x.id === id); if (t) add.mutate(t); }}>
                <SelectTrigger aria-label="Choose one"><SelectValue placeholder={targets.isLoading ? "Loading" : "Choose one"} /></SelectTrigger>
                <SelectContent>{(targets.data ?? []).map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
        ))}
      </aside>

      {!draft ? <p className="py-6 text-sm text-muted-foreground">Choose a category to add or edit its wording. A category sends nothing until its wording is saved and it is switched on.</p> : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">{draft.override_id ? `${categoryLabel(draft.category)}: ${draft.label ?? ""}` : categoryLabel(draft.category)}</h3>
            <div className="flex items-center gap-2">
              <Label htmlFor="outreach-on">Send follow-ups</Label>
              <Switch id="outreach-on" checked={draft.enabled} disabled={!draft.enabled && !firstFollowUpReady(draft)} onCheckedChange={(v) => setDraft({ ...draft, enabled: v })} />
            </div>
          </div>
          {draft.category === "pt" && <p className="text-sm text-muted-foreground">Online personal training purchases charge the saved card at once, so there is no unfinished state to follow up today. A declined card is not treated as an unfinished checkout.</p>}
          <p className="text-xs text-muted-foreground">These fill in automatically where you type them: {"{first_name}"}, {"{item}"} (the event or service), {"{date}"}, {"{time}"}. First follow-up goes 2 hours after an unfinished checkout, the second 24 hours after the first. Leave the second empty to send only one.</p>
          {([1, 2] as const).map((n) => (
            <fieldset key={n} className="space-y-2 rounded-md border p-3">
              <legend className="px-1 text-sm font-medium">{n === 1 ? "First follow-up" : "Second follow-up"}</legend>
              <div><Label htmlFor={`s${n}-subject`}>Subject</Label><Input id={`s${n}-subject`} value={(draft as any)[`step${n}_subject`]} onChange={(e) => field(`step${n}_subject` as keyof Template, e.target.value)} /></div>
              <div><Label htmlFor={`s${n}-body`}>Note</Label><Textarea id={`s${n}-body`} rows={7} value={(draft as any)[`step${n}_body`]} onChange={(e) => field(`step${n}_body` as keyof Template, e.target.value)} /></div>
              <div><Label htmlFor={`s${n}-button`}>Button words</Label><Input id={`s${n}-button`} value={(draft as any)[`step${n}_button`]} onChange={(e) => field(`step${n}_button` as keyof Template, e.target.value)} /></div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={dirty || run.isPending} onClick={() => run.mutate({ action: "preview", step: n })}>Preview</Button>
                <Button size="sm" variant="outline" disabled={dirty || run.isPending} onClick={() => run.mutate({ action: "test", step: n })}>Send a test to me</Button>
                {dirty && <span className="self-center text-xs text-muted-foreground">Save first to preview</span>}
              </div>
            </fieldset>
          ))}
          <div><Label htmlFor="outreach-image">Picture link (optional; events use their own photograph)</Label><Input id="outreach-image" placeholder="https://" value={draft.image_url ?? ""} onChange={(e) => setDraft({ ...draft, image_url: e.target.value.trim() || null })} /></div>
          <div className="flex flex-wrap gap-2">
            <Button disabled={!dirty || save.isPending} onClick={() => save.mutate(draft)}>Save</Button>
            {draft.override_id && <Button variant="outline" disabled={remove.isPending} onClick={() => { if (window.confirm("Remove this custom wording? The category wording will be used instead.")) remove.mutate(draft.id); }}>Remove custom wording</Button>}
          </div>
          {preview && (
            <div className="space-y-2">
              <p className="text-sm"><span className="text-muted-foreground">Subject:</span> {preview.subject}</p>
              <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-[640px] w-full max-w-[640px] rounded-md border bg-white" />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
