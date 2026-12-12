import { Fragment, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SignaturePad } from "./SignaturePad";
import { FACIAL_CONCERNS, FACIAL_CONSENT_TEXT, FACIAL_SKIN_TYPES, type FacialIntake, type FacialIntakeInput } from "@/hooks/useFacialIntake";

const clip = (v: string, n = 1000) => v.trim().slice(0, n) || null;

function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant={value === true ? "default" : "outline"} onClick={() => onChange(true)}>Yes</Button>
        <Button type="button" size="sm" variant={value === false ? "default" : "outline"} onClick={() => onChange(false)}>No</Button>
      </div>
    </div>
  );
}

export function FacialIntakeForm({ appointmentId, initial, isSubmitting, onSubmit }: {
  appointmentId: string;
  initial?: FacialIntake | null;
  isSubmitting?: boolean;
  onSubmit: (values: FacialIntakeInput) => void | Promise<void>;
}) {
  const [fullName, setFullName] = useState(initial?.full_name || "");
  const [phone, setPhone] = useState(initial?.phone || "");
  const [dob, setDob] = useState(initial?.date_of_birth || "");
  const [skinType, setSkinType] = useState(initial?.skin_type || "");
  const [concerns, setConcerns] = useState<string[]>(initial?.skin_concerns || []);
  const [products, setProducts] = useState(initial?.current_products || "");
  const [retinoids, setRetinoids] = useState<boolean | null>(initial?.uses_retinoids ?? null);
  const [retinoidsWhen, setRetinoidsWhen] = useState(initial?.retinoids_last_used || "");
  const [accutane, setAccutane] = useState<boolean | null>(initial?.accutane_past_year ?? null);
  const [allergies, setAllergies] = useState(initial?.allergies || "");
  const [pregnant, setPregnant] = useState<boolean | null>(initial?.pregnant_or_breastfeeding ?? null);
  const [recent, setRecent] = useState(initial?.recent_treatments || "");
  const [active, setActive] = useState<boolean | null>(initial?.active_skin_issues ?? null);
  const [activeDetails, setActiveDetails] = useState(initial?.active_skin_details || "");
  const [medical, setMedical] = useState(initial?.medical_notes || "");
  const [goals, setGoals] = useState(initial?.goals || "");
  const [consent, setConsent] = useState(!!initial?.consent_agreed);
  const [sigName, setSigName] = useState(initial?.signature_name || "");
  const [sig, setSig] = useState<string | null>(initial?.signature_image || null);

  const toggle = (c: string) => setConcerns((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const submit = () => {
    const missing: string[] = [];
    if (!fullName.trim()) missing.push("your name");
    if (!skinType) missing.push("skin type");
    if (retinoids === null || accutane === null || pregnant === null || active === null) missing.push("every yes/no question");
    if (!consent) missing.push("the consent checkbox");
    if (!sigName.trim() || !sig) missing.push("your signature");
    if (missing.length) { toast.error(`Please add ${missing.join(", ")}.`); return; }
    onSubmit({
      appointment_id: appointmentId,
      full_name: clip(fullName, 120),
      phone: clip(phone, 30),
      date_of_birth: dob || null,
      skin_type: skinType,
      skin_concerns: concerns,
      current_products: clip(products),
      uses_retinoids: retinoids,
      retinoids_last_used: retinoids ? clip(retinoidsWhen, 120) : null,
      accutane_past_year: accutane,
      allergies: clip(allergies),
      pregnant_or_breastfeeding: pregnant,
      recent_treatments: clip(recent),
      active_skin_issues: active,
      active_skin_details: active ? clip(activeDetails) : null,
      medical_notes: clip(medical),
      goals: clip(goals),
      consent_agreed: consent,
      signature_name: clip(sigName, 120),
      signature_image: sig,
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="space-y-1.5"><Label htmlFor="fi-name">Full name</Label><Input id="fi-name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} /></div>
        <div className="space-y-1.5"><Label htmlFor="fi-phone">Phone</Label><Input id="fi-phone" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} /></div>
        <div className="space-y-1.5"><Label htmlFor="fi-dob">Date of birth</Label><Input id="fi-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></div>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Skin type</p>
        <div className="flex flex-wrap gap-2">{FACIAL_SKIN_TYPES.map((t) => <Button key={t} type="button" size="sm" variant={skinType === t ? "default" : "outline"} onClick={() => setSkinType(t)}>{t}</Button>)}</div>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Main skin concerns</p>
        <div className="grid sm:grid-cols-2 gap-2">{FACIAL_CONCERNS.map((c) => (
          <label key={c} className="flex items-center gap-2 text-sm"><Checkbox checked={concerns.includes(c)} onCheckedChange={() => toggle(c)} />{c}</label>
        ))}</div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="fi-products">Skin care products you use now (including prescription creams or acids)</Label><Textarea id="fi-products" value={products} onChange={(e) => setProducts(e.target.value)} maxLength={1000} /></div>
      <YesNo label="Do you use retinol, retinoids (like Retin-A) or exfoliating acids?" value={retinoids} onChange={setRetinoids} />
      {retinoids && <div className="space-y-1.5"><Label htmlFor="fi-ret">When did you last use them?</Label><Input id="fi-ret" value={retinoidsWhen} onChange={(e) => setRetinoidsWhen(e.target.value)} maxLength={120} /></div>}
      <YesNo label="Have you taken Accutane (isotretinoin) in the past 12 months?" value={accutane} onChange={setAccutane} />
      <YesNo label="Are you pregnant or breastfeeding?" value={pregnant} onChange={setPregnant} />
      <YesNo label="Do you have a sunburn, open cuts, cold sores or a skin infection right now?" value={active} onChange={setActive} />
      {active && <div className="space-y-1.5"><Label htmlFor="fi-active">Please describe</Label><Textarea id="fi-active" value={activeDetails} onChange={(e) => setActiveDetails(e.target.value)} maxLength={1000} /></div>}
      <div className="space-y-1.5"><Label htmlFor="fi-allergies">Allergies (products, fragrance, nuts, latex, other)</Label><Textarea id="fi-allergies" value={allergies} onChange={(e) => setAllergies(e.target.value)} maxLength={1000} /></div>
      <div className="space-y-1.5"><Label htmlFor="fi-recent">Recent treatments and dates (Botox or fillers, peels, laser, microneedling, facial waxing or threading)</Label><Textarea id="fi-recent" value={recent} onChange={(e) => setRecent(e.target.value)} maxLength={1000} /></div>
      <div className="space-y-1.5"><Label htmlFor="fi-medical">Medical conditions or medications that affect your skin</Label><Textarea id="fi-medical" value={medical} onChange={(e) => setMedical(e.target.value)} maxLength={1000} /></div>
      <div className="space-y-1.5"><Label htmlFor="fi-goals">What would you like from this facial?</Label><Textarea id="fi-goals" value={goals} onChange={(e) => setGoals(e.target.value)} maxLength={1000} /></div>
      <label className="flex items-start gap-2 text-sm"><Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" /><span>{FACIAL_CONSENT_TEXT}</span></label>
      <div className="space-y-1.5"><Label htmlFor="fi-sig">Type your full name to sign</Label><Input id="fi-sig" value={sigName} onChange={(e) => setSigName(e.target.value)} maxLength={120} /></div>
      <SignaturePad value={sig} onChange={setSig} label="Client signature" />
      <Button type="button" className="w-full" onClick={submit} disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}{initial ? "Update Facial Intake" : "Submit Facial Intake"}
      </Button>
    </div>
  );
}

const yn = (v: boolean | null) => (v === true ? "Yes" : v === false ? "No" : "—");

export function FacialIntakeSummary({ intake }: { intake: FacialIntake | null | undefined }) {
  if (!intake) return <p className="text-sm text-muted-foreground">No facial intake submitted yet.</p>;
  const rows: [string, string | null][] = [
    ["Name", intake.full_name], ["Phone", intake.phone], ["Date of birth", intake.date_of_birth],
    ["Skin type", intake.skin_type], ["Concerns", intake.skin_concerns?.join(", ") || null],
    ["Current products", intake.current_products],
    ["Retinol / retinoids / acids", yn(intake.uses_retinoids) + (intake.retinoids_last_used ? ` (last used ${intake.retinoids_last_used})` : "")],
    ["Accutane in past 12 months", yn(intake.accutane_past_year)],
    ["Pregnant or breastfeeding", yn(intake.pregnant_or_breastfeeding)],
    ["Active skin issues", yn(intake.active_skin_issues) + (intake.active_skin_details ? ` — ${intake.active_skin_details}` : "")],
    ["Allergies", intake.allergies], ["Recent treatments", intake.recent_treatments],
    ["Medical notes", intake.medical_notes], ["Goals", intake.goals],
    ["Consent", intake.consent_agreed ? "Agreed" : "Not agreed"],
    ["Signed", intake.signed_at ? `${intake.signature_name} · ${new Date(intake.signed_at).toLocaleString("en-US", { timeZone: "America/Detroit" })}` : "Not signed"],
  ];
  return (
    <div className="space-y-2 text-sm">
      <dl className="grid grid-cols-[minmax(0,12rem)_1fr] gap-x-3 gap-y-1.5">
        {rows.map(([k, v]) => (<Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd>{v || "—"}</dd></Fragment>))}
      </dl>
      {intake.signature_image && <img src={intake.signature_image} alt="Client signature" className="h-16 border border-border rounded bg-white" />}
    </div>
  );
}
