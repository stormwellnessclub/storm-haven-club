import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageIcon, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { heicToJpeg, imageType, isHeicFile, uploadWithProgress } from "@/lib/eventIntakeUpload";
import { HOROSCOPE_SIGNS } from "@/lib/eventGuestPrep";
import logo from "@/assets/storm-logo-dark-trim.png.asset.json";

const MAX_BYTES = 25 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif";

type Answers = { favorite_colors?: string; color_no_preference?: boolean; horoscope?: string; words?: string; something_specific?: string; links?: string[]; no_materials?: boolean };
type FormFile = { path: string; name: string; preview_url: string | null };
type FormView = {
  first_name: string; event_title: string; starts_at: string; closes_at: string | null; closed: boolean;
  max_images: number; max_links: number; answers: Answers; submitted_at: string | null; files: FormFile[];
  party: { token: string; label: string }[];
};
type Pending = { id: string; name: string; fraction: number };

async function call(body: Record<string, unknown>): Promise<any> {
  const { data, error } = await supabase.functions.invoke("event-intake", { body });
  if (error) {
    let message = "Something went wrong. Please try again.";
    try { message = (await (error as any).context?.json())?.error || message; } catch { /* keep default */ }
    throw new Error(message);
  }
  return data;
}

const field = "rounded-none border-blueprint-line bg-blueprint-white text-blueprint-ink text-base placeholder:text-blueprint-soft/60 focus-visible:ring-blueprint-ink";
const heading = "font-serif text-[1.65rem] leading-tight font-normal text-blueprint-ink";
const question = "mt-2 text-base leading-relaxed text-blueprint-ink";
const note = "text-sm leading-relaxed text-blueprint-soft";

export default function EventPrintRequests({ preview = false }: { preview?: boolean }) {
  const { token = "" } = useParams();
  const qc = useQueryClient();
  const key = ["event-print-requests", token];
  const { data: privateData, isLoading: privateLoading, error } = useQuery<FormView>({ queryKey: key, queryFn: () => call({ action: "get", token }), retry: false, enabled: !preview });
  // This public preview never fetches a guest record, token, answer or upload.
  const data = preview ? { first_name: "", event_title: "The 2027 Blueprint", starts_at: "", closes_at: null, closed: false,
    max_images: 5, max_links: 2, answers: {}, submitted_at: null, files: [], party: [] } as FormView : privateData;
  const isLoading = !preview && privateLoading;

  const [colors, setColors] = useState("");
  const [noPreference, setNoPreference] = useState(false);
  const [horoscope, setHoroscope] = useState("");
  const [words, setWords] = useState("");
  const [specific, setSpecific] = useState("");
  const [links, setLinks] = useState<string[]>(preview ? ["", ""] : []);
  const [noMaterials, setNoMaterials] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const loadedFor = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);

  useEffect(() => {
    if (preview || !data || loadedFor.current === token) return;
    loadedFor.current = token;
    setColors(data.answers.favorite_colors ?? "");
    setNoPreference(!!data.answers.color_no_preference);
    setHoroscope(data.answers.horoscope ?? "");
    setWords(data.answers.words ?? "");
    setSpecific(data.answers.something_specific ?? "");
    setLinks(Array.from({ length: data.max_links }, (_, i) => data.answers.links?.[i] ?? ""));
    setNoMaterials(!!data.answers.no_materials);
    setDone(false);
    setProblem(null);
  }, [data, token, preview]);

  const save = useMutation({
    mutationFn: () => call({
      action: "save", token,
      answers: {
        favorite_colors: noPreference ? "" : colors, color_no_preference: noPreference, horoscope, words, something_specific: specific,
        links: links.map((l) => l.trim()).filter(Boolean).map((l) => (/^https?:\/\//i.test(l) ? l : `https://${l}`)),
        no_materials: noMaterials,
      },
    }),
    onMutate: () => setProblem(null),
    onSuccess: (view) => { qc.setQueryData(key, view); setDone(true); window.scrollTo({ top: 0 }); },
    onError: (e: Error) => setProblem(e.message),
  });

  const removeFile = useMutation({
    mutationFn: (path: string) => call({ action: "remove_file", token, path }),
    onSuccess: (view) => qc.setQueryData(key, view),
    onError: (e: Error) => setProblem(e.message),
  });

  const sendOne = async (file: File) => {
    const id = crypto.randomUUID();
    const progress = (fraction: number) => setPending((p) => p.map((x) => (x.id === id ? { ...x, fraction } : x)));
    setPending((p) => [...p, { id, name: file.name, fraction: 0 }]);
    try {
      const type = imageType(file);
      if (file.size > MAX_BYTES) throw new Error("Each image can be up to 25 MB.");
      // A HEIC photograph keeps its original and gains a JPEG copy for previews and printing.
      const copy = isHeicFile(file) ? await heicToJpeg(file) : null;
      const original = await call({ action: "upload_url", token, name: file.name, type, size: file.size });
      let printPath: string | null = null;
      if (copy) {
        const c = await call({ action: "upload_url", token, name: copy.name, type: "image/jpeg", size: copy.size, print_copy: true });
        await uploadWithProgress(c.path, c.upload_token, copy, "image/jpeg", (f) => progress(f * 0.3));
        printPath = c.path;
      }
      await uploadWithProgress(original.path, original.upload_token, file, type, (f) => progress(copy ? 0.3 + f * 0.7 : f));
      const view = await call({ action: "add_file", token, path: original.path, print_path: printPath });
      setLocalPreviews((p) => ({ ...p, [original.path]: URL.createObjectURL(copy ?? file) }));
      qc.setQueryData(key, view);
    } finally {
      setPending((p) => p.filter((x) => x.id !== id));
    }
  };

  const addFiles = async (picked: FileList | null) => {
    if (!picked || !data) return;
    setProblem(null);
    const list = Array.from(picked);
    const swap = replacing.current;
    replacing.current = null;
    try {
      if (swap) await call({ action: "remove_file", token, path: swap }).then((v) => qc.setQueryData(key, v));
      const room = data.max_images - (data.files.length - (swap ? 1 : 0));
      if (list.length > room) setProblem(`You can add up to ${data.max_images} images.`);
      for (const file of list.slice(0, Math.max(room, 0))) await sendOne(file);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const uploading = pending.length > 0;
  const full = !!data && data.files.length + pending.length >= data.max_images;

  return (
    <div className="min-h-screen bg-blueprint-white text-blueprint-ink">
      <SEOHead path="/events/print-requests" title="The 2027 Blueprint | Storm Wellness Club" description="Storm Wellness Club" noindex />
      <main className="max-w-xl mx-auto px-6 pt-10 pb-20 md:pt-14">
        <img src={logo.url} alt="Storm Wellness Club" className="mx-auto h-auto w-40 md:w-48" />
        <div className="mt-8 border-t border-blueprint-letter" />
        {isLoading && <div className="py-16 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>}
        {error && <h1 className="font-serif text-3xl mt-10 text-center">This link is not active.</h1>}
        {data && done && (
          <section className="py-16 text-center" data-testid="guest-form-confirmation">
            <p className="font-serif text-2xl md:text-3xl leading-snug">
              Thank you for sharing a little of your vision with us. We're looking forward to preparing your materials and seeing what you create on Friday.
            </p>
            {!data.closed && (
              <Button type="button" variant="outline" className="mt-10 rounded-none border-blueprint-ink bg-transparent text-blueprint-ink h-12 px-8"
                onClick={() => setDone(false)}>Update my response</Button>
            )}
          </section>
        )}
        {data && !done && (
          <>
            <header className="pt-10 text-center">
              <p className="text-xs uppercase tracking-[0.28em] text-blueprint-soft">The 2027 Blueprint</p>
              <h1 className="font-serif text-[2.6rem] md:text-6xl leading-[1.05] font-normal mt-4">Design your year.</h1>
              <p className="font-serif italic text-2xl md:text-3xl mt-3">Let's make it yours.</p>
            </header>
            <div className="mt-10 space-y-5 text-base leading-relaxed">
              <p>We're preparing an extensive collection of photographs, stickers, quotes, affirmations and creative materials for our evening together. Our collection will cover health, fitness, lifestyle, career, abundance, relationships, travel, manifestation, energy, spirituality and personal growth.</p>
              <p>You do not need to bring or prepare anything in advance.</p>
              <p>However, if there is something particularly meaningful to you, whether it's a personal photograph, a specific destination, a meaningful quote or an image that represents something you envision for yourself, we would love to prepare it for you.</p>
              <p>We will also have a printing station available throughout the evening should you discover additional inspiration while creating your board.</p>
            </div>

            {data.party.length > 1 && (
              <nav className="mt-10 flex flex-wrap gap-2" aria-label="Guests">
                {data.party.map((p) => (
                  <Link key={p.token} to={`/events/print-requests/${p.token}`} aria-current={p.token === token ? "page" : undefined}
                    className={`px-4 py-2 text-sm border ${p.token === token ? "border-blueprint-ink bg-blueprint-ink text-blueprint-white" : "border-blueprint-line text-blueprint-ink"}`}>
                    {p.label}
                  </Link>
                ))}
              </nav>
            )}

            {data.closed ? (
              <p className="mt-12 text-base text-center" data-testid="print-requests-closed">Requests are closed.</p>
            ) : (
              <form className="mt-12 space-y-12" onSubmit={(e) => { e.preventDefault(); if (!preview) save.mutate(); }}>
                <fieldset disabled={preview} className="space-y-12" data-testid="guest-preparation-fields">
                <section className="border-t border-blueprint-letter pt-10">
                  <h2 className={heading}>Your favorite colors</h2>
                  <label htmlFor="gf-colors" className={`${question} block`}>What is your favorite color or preferred color palette?</label>
                  <Input id="gf-colors" value={noPreference ? "" : colors} disabled={noPreference} maxLength={300} onChange={(e) => setColors(e.target.value)} className={`${field} mt-4 h-12`} />
                  <label className="mt-3 flex items-center gap-3 text-sm">
                    <Checkbox checked={noPreference} onCheckedChange={(v) => setNoPreference(v === true)} className="rounded-none border-blueprint-ink data-[state=checked]:bg-blueprint-ink data-[state=checked]:text-blueprint-white" />
                    No preference
                  </label>
                </section>

                <section className="border-t border-blueprint-letter pt-10">
                  <h2 className={heading}>Your horoscope</h2>
                  <label htmlFor="gf-horoscope" className={`${question} block`}>What is your horoscope sign?</label>
                  <select id="gf-horoscope" value={horoscope} onChange={(e) => setHoroscope(e.target.value)} className={`${field} mt-4 h-12 w-full border px-3 text-base`}>
                    <option value="">Select your sign</option>
                    {HOROSCOPE_SIGNS.map((sign) => <option key={sign} value={sign}>{sign}</option>)}
                  </select>
                </section>

                <section className="border-t border-blueprint-letter pt-10">
                  <h2 className={heading}>Personal photographs and inspiration</h2>
                  <p className={question}>Are there any specific photographs or images you would like us to prepare for your vision board?</p>
                  <div className="mt-4 space-y-3 bg-blueprint-paper/60 px-5 py-4">
                    <p className={note}>We will already have a wide selection of creative materials available. Please use this section for images that are especially personal or unique to your vision.</p>
                    <p className={note}>If you have inspiration saved on Pinterest or Instagram, please save the image or take a screenshot and upload it here.</p>
                  </div>
                  <input id="gf-files" ref={fileInput} type="file" multiple accept={ACCEPT} className="sr-only" aria-label="Upload images" onChange={(e) => addFiles(e.target.files)} />
                  {(data.files.length > 0 || uploading) && (
                    <ul className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3" data-testid="guest-form-images">
                      {data.files.map((f) => {
                        const src = localPreviews[f.path] || f.preview_url;
                        return (
                          <li key={f.path} className="border border-blueprint-line">
                            <div className="aspect-square bg-blueprint-paper flex items-center justify-center overflow-hidden">
                              {src ? <img src={src} alt={f.name} className="h-full w-full object-cover" /> : <ImageIcon className="h-6 w-6 text-blueprint-soft" aria-hidden />}
                            </div>
                            <p className="px-2 pt-2 text-xs truncate">{f.name}</p>
                            <div className="flex justify-between px-2 pb-2 pt-1 text-xs">
                              <button type="button" className="underline underline-offset-2" disabled={uploading}
                                onClick={() => { replacing.current = f.path; fileInput.current?.click(); }}>Replace</button>
                              <button type="button" className="inline-flex items-center gap-1" aria-label={`Remove ${f.name}`} disabled={uploading}
                                onClick={() => removeFile.mutate(f.path)}><X className="h-3 w-3" /> Remove</button>
                            </div>
                          </li>
                        );
                      })}
                      {pending.map((p) => (
                        <li key={p.id} className="border border-blueprint-line">
                          <div className="aspect-square bg-blueprint-paper flex items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-blueprint-soft" aria-hidden /></div>
                          <p className="px-2 pt-2 text-xs truncate">{p.name}</p>
                          <div className="mx-2 mb-2 mt-1 h-1 bg-blueprint-letter" role="progressbar" aria-label={`Uploading ${p.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.fraction * 100)}>
                            <div className="h-1 bg-blueprint-ink transition-all" style={{ width: `${Math.round(p.fraction * 100)}%` }} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Button type="button" variant="outline" disabled={uploading || full}
                    className="mt-5 rounded-none border-blueprint-ink bg-transparent text-blueprint-ink w-full h-12"
                    onClick={() => { replacing.current = null; fileInput.current?.click(); }}>
                    {uploading ? "Uploading" : "Upload images"}
                  </Button>
                  <p className={`${note} mt-2 text-center`}>{data.files.length} of {data.max_images} · JPEG, PNG or HEIC</p>

                  {data.max_links > 0 && (
                    <div className="mt-8">
                      <h3 className="text-sm uppercase tracking-[0.18em] text-blueprint-soft">Direct image link (optional)</h3>
                      <p className={`${note} mt-2`}>Uploading an image directly is preferred.</p>
                      <div className="mt-3 space-y-2">
                        {links.map((value, i) => (
                          <Input key={i} type="url" inputMode="url" aria-label={`Direct image link ${i + 1}`} placeholder="https://…/image.jpg" value={value} maxLength={600}
                            onChange={(e) => { setProblem(null); setLinks((l) => l.map((x, j) => (j === i ? e.target.value : x))); }} className={`${field} h-11`} />
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                <section className="border-t border-blueprint-letter pt-10">
                  <h2 className={heading}>Words that mean something to you</h2>
                  <label htmlFor="gf-words" className={`${question} block`}>Are there any specific quotes, affirmations, mantras, prayers, scripture, meaningful dates or words you would like us to print?</label>
                  <Textarea id="gf-words" rows={5} maxLength={4000} value={words} onChange={(e) => setWords(e.target.value)} className={`${field} mt-4`} />
                </section>

                <section className="border-t border-blueprint-letter pt-10">
                  <h2 className={heading}>Something specific</h2>
                  <label htmlFor="gf-specific" className={`${question} block`}>Is there anything else you would like us to prepare specifically for you?</label>
                  <Textarea id="gf-specific" rows={4} maxLength={4000} value={specific} onChange={(e) => setSpecific(e.target.value)} className={`${field} mt-4`} />
                </section>

                <section className="border-t border-blueprint-letter pt-8">
                  <label className="flex items-start gap-3 text-base">
                    <Checkbox checked={noMaterials} onCheckedChange={(v) => setNoMaterials(v === true)} className="mt-1 rounded-none border-blueprint-ink data-[state=checked]:bg-blueprint-ink data-[state=checked]:text-blueprint-white" />
                    I do not need any personalized materials.
                  </label>
                </section>

                </fieldset>

                {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
                {preview ? (
                  <Button asChild className="rounded-none h-14 w-full bg-blueprint-ink text-blueprint-white hover:bg-blueprint-ink/90 uppercase tracking-[0.2em] text-xs">
                    <Link to="/events/the-2027-blueprint">Reserve your place</Link>
                  </Button>
                ) : <Button type="submit" disabled={save.isPending || uploading} className="rounded-none h-14 w-full bg-blueprint-ink text-blueprint-white hover:bg-blueprint-ink/90 uppercase tracking-[0.2em] text-xs">
                  {save.isPending ? "Sending" : "Submit"}
                </Button>}
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
