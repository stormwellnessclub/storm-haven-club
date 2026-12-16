import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatInTimeZone } from "date-fns-tz";
import { Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const TZ = "America/Detroit";
const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const MAX_FILES = 10;
const MAX_BYTES = 15 * 1024 * 1024;

type FormView = {
  first_name: string; event_title: string; starts_at: string; closes_at: string | null; closed: boolean;
  answers: { favorite_color?: string; horoscope?: string; links?: string[]; notes?: string };
  submitted_at: string | null; files: { path: string; name: string }[];
};

async function call(body: Record<string, unknown>): Promise<any> {
  const { data, error } = await supabase.functions.invoke("event-intake", { body });
  if (error) {
    let message = "Something went wrong. Please try again.";
    try { message = (await (error as any).context?.json())?.error || message; } catch { /* keep default */ }
    throw new Error(message);
  }
  return data;
}

const field = "rounded-none border-blueprint-line bg-white/60 text-blueprint-ink text-base";
const label = "text-xs uppercase tracking-[0.2em] text-blueprint-soft";

export default function EventPrintRequests() {
  const { token = "" } = useParams();
  const qc = useQueryClient();
  const key = ["event-print-requests", token];
  const { data, isLoading, error } = useQuery<FormView>({ queryKey: key, queryFn: () => call({ action: "get", token }), retry: false });

  const [color, setColor] = useState("");
  const [sign, setSign] = useState("");
  const [links, setLinks] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const loaded = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!data || loaded.current) return;
    loaded.current = true;
    setColor(data.answers.favorite_color ?? "");
    setSign(data.answers.horoscope ?? "");
    setLinks((data.answers.links ?? []).join("\n"));
    setNotes(data.answers.notes ?? "");
  }, [data]);

  const save = useMutation({
    mutationFn: () => {
      const list = links.split(/\s+/).map((l) => l.trim()).filter(Boolean)
        .map((l) => (/^https?:\/\//i.test(l) ? l : `https://${l}`));
      return call({ action: "save", token, answers: { favorite_color: color, horoscope: sign, links: list, notes } });
    },
    onMutate: () => { setMessage(null); setProblem(null); },
    onSuccess: (view) => { qc.setQueryData(key, view); setMessage("Saved. Thank you."); },
    onError: (e: Error) => setProblem(e.message),
  });

  const addFiles = async (picked: FileList | null) => {
    if (!picked || !data) return;
    setProblem(null); setMessage(null); setUploading(true);
    try {
      let count = data.files.length;
      for (const file of Array.from(picked)) {
        if (count >= MAX_FILES) throw new Error(`You can add up to ${MAX_FILES} files.`);
        if (file.size > MAX_BYTES) throw new Error("Each file can be up to 15 MB.");
        const { path, upload_token } = await call({ action: "upload_url", token, name: file.name, type: file.type, size: file.size });
        const { error: upErr } = await supabase.storage.from("event-intake-uploads").uploadToSignedUrl(path, upload_token, file, { contentType: file.type });
        if (upErr) throw new Error("That file did not upload. Please try again.");
        qc.setQueryData(key, await call({ action: "add_file", token, path }));
        count += 1;
      }
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const removeFile = useMutation({
    mutationFn: (path: string) => call({ action: "remove_file", token, path }),
    onSuccess: (view) => qc.setQueryData(key, view),
    onError: (e: Error) => setProblem(e.message),
  });

  return (
    <div className="min-h-screen bg-blueprint-paper text-blueprint-ink">
      <SEOHead path="/events/print-requests" title="Print requests | Storm Wellness Club" description="Your print requests for your Storm Wellness Club event." noindex />
      <main className="max-w-xl mx-auto px-6 py-12 md:py-16">
        <p className="text-[10px] sm:text-xs uppercase tracking-[0.24em] text-blueprint-soft">Storm Wellness Club</p>
        {isLoading && <div className="py-16 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>}
        {error && <h1 className="font-serif text-3xl mt-4">This link is not active.</h1>}
        {data && (
          <>
            <h1 className="font-serif text-[2.2rem] md:text-5xl leading-[1.05] font-normal mt-4">{data.event_title}</h1>
            <p className="mt-3 text-sm text-blueprint-soft">
              {formatInTimeZone(data.starts_at, TZ, "EEEE, MMMM d 'at' h:mm a")}
              {data.first_name ? ` · ${data.first_name}` : ""}
            </p>
            {data.closed ? (
              <p className="mt-10 text-base" data-testid="print-requests-closed">Print requests are closed.</p>
            ) : (
              <form className="mt-10 space-y-8" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
                <div className="space-y-2">
                  <Label htmlFor="pr-color" className={label}>Your favorite color</Label>
                  <Input id="pr-color" value={color} maxLength={200} onChange={(e) => setColor(e.target.value)} className={field} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pr-sign" className={label}>Your horoscope sign</Label>
                  <select id="pr-sign" value={sign} onChange={(e) => setSign(e.target.value)} className={`${field} w-full h-10 border px-3`}>
                    <option value="">Choose</option>
                    {SIGNS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pr-files" className={label}>Pictures or files you would like printed</Label>
                  <input id="pr-files" ref={fileInput} type="file" multiple accept="image/*,application/pdf" className="sr-only" onChange={(e) => addFiles(e.target.files)} />
                  {data.files.length > 0 && (
                    <ul className="space-y-1" data-testid="print-request-files">
                      {data.files.map((f) => (
                        <li key={f.path} className="flex items-center justify-between gap-3 border border-blueprint-line px-3 py-2 text-sm">
                          <span className="truncate">{f.name}</span>
                          <button type="button" aria-label={`Remove ${f.name}`} onClick={() => removeFile.mutate(f.path)}><X className="h-4 w-4" /></button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Button type="button" variant="outline" disabled={uploading || data.files.length >= MAX_FILES}
                    className="rounded-none border-blueprint-ink bg-transparent text-blueprint-ink w-full h-12" onClick={() => fileInput.current?.click()}>
                    {uploading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Uploading</> : "Add pictures or files"}
                  </Button>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pr-links" className={label}>Links to anything you would like printed</Label>
                  <Textarea id="pr-links" rows={3} value={links} onChange={(e) => setLinks(e.target.value)} className={field} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pr-notes" className={label}>Anything else you would like us to know</Label>
                  <Textarea id="pr-notes" rows={4} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className={field} />
                </div>
                {problem && <p role="alert" className="text-sm text-red-800">{problem}</p>}
                {message && <p role="status" className="text-sm">{message}</p>}
                <Button type="submit" disabled={save.isPending || uploading} className="rounded-none h-12 w-full bg-blueprint-ink text-blueprint-paper hover:bg-blueprint-ink/90">
                  {save.isPending ? "Saving" : "Save"}
                </Button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
