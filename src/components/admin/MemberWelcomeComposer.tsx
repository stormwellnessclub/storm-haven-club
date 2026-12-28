import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { createWelcomeDraft, renderMemberWelcome, welcomeImages, type WelcomePreferences, type WelcomeActivation } from "@/lib/memberWelcome";

export function MemberWelcomeComposer({ preferences, activation }: { preferences: WelcomePreferences; activation: WelcomeActivation }) {
  const [draft, setDraft] = useState(() => createWelcomeDraft(preferences, welcomeImages, activation));
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  const [editing, setEditing] = useState(false);
  const html = useMemo(() => renderMemberWelcome(draft, welcomeImages), [draft]);
  return <div className="space-y-5 min-w-0">
    <div className="flex flex-wrap justify-between items-start gap-4">
      <div className="min-w-0"><p className="text-xs uppercase tracking-widest text-muted-foreground">Personalized welcome / Draft</p><h2 className="font-serif text-3xl mt-1">A first look at their time here</h2><p className="text-sm text-muted-foreground mt-2">Review every word before sending. This preview cannot approve, charge or email anyone.</p></div>
      <Button variant="outline" onClick={() => setEditing(!editing)}>{editing ? "Hide editor" : "Edit welcome"}</Button>
    </div>
    <div className="rounded-md border bg-muted/30 p-4 text-sm space-y-2">
      <p><span className="font-medium">Personalization inputs:</span> {preferences.name} · {preferences.tier}</p>
      <p><span className="font-medium">Selected interests:</span> {preferences.services.join(", ") || "No interests recorded — general club introduction"}</p>
      <p><span className="font-medium">Selected goals:</span> {preferences.goals.join(", ") || "No goals recorded"}</p>
      <p className="text-muted-foreground">No private notes, payment details or free-text health answers are used. No application information is sent to AI for this preview.</p>
    </div>
    {editing && <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="welcome-subject">Email subject</Label><Input id="welcome-subject" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })}/></div>
      <div className="space-y-2"><Label htmlFor="welcome-name">Greeting name</Label><Input id="welcome-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })}/></div>
      <div className="space-y-2 lg:col-span-2"><Label htmlFor="welcome-letter">Personal welcome letter</Label><Textarea id="welcome-letter" rows={8} value={draft.letter} onChange={(e) => setDraft({ ...draft, letter: e.target.value })}/></div>
      <div className="space-y-2 lg:col-span-2"><Label htmlFor="welcome-arrival">First-visit arrival</Label><Textarea id="welcome-arrival" rows={3} value={draft.arrival} onChange={(e) => setDraft({ ...draft, arrival: e.target.value })}/></div>
      {draft.sections.map((s, index) => <div key={s.key} className="space-y-3 rounded-md border p-4">
        <Label htmlFor={`welcome-heading-${s.key}`}>Section {index + 1} heading</Label><Input id={`welcome-heading-${s.key}`} value={s.heading} onChange={(e) => setDraft({ ...draft, sections: draft.sections.map((v, i) => i === index ? { ...v, heading: e.target.value } : v) })}/>
        <Label htmlFor={`welcome-copy-${s.key}`}>Section {index + 1} description</Label><Textarea id={`welcome-copy-${s.key}`} rows={5} value={s.body} onChange={(e) => setDraft({ ...draft, sections: draft.sections.map((v, i) => i === index ? { ...v, body: e.target.value } : v) })}/>
      </div>)}
      <div className="space-y-2 lg:col-span-2"><Label htmlFor="welcome-preparation">Before you come in</Label><Textarea id="welcome-preparation" rows={4} value={draft.preparation} onChange={(e) => setDraft({ ...draft, preparation: e.target.value })}/></div>
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
      <p className="text-sm"><span className="text-muted-foreground">Subject:</span> {draft.subject}</p>
      <div className="flex gap-2"><Button variant={width === "desktop" ? "default" : "outline"} size="sm" onClick={() => setWidth("desktop")}>Desktop preview</Button><Button variant={width === "phone" ? "default" : "outline"} size="sm" onClick={() => setWidth("phone")}>Phone preview</Button></div>
    </div>
    <div className="bg-muted/50 border p-2 sm:p-5 overflow-hidden">
      <iframe title="Personalized welcome email preview" srcDoc={html} sandbox="" className="block border-0 mx-auto w-full h-[1100px] bg-background" style={{ maxWidth: width === "phone" ? 375 : 680 }}/>
    </div>
    <p className="text-sm text-muted-foreground">Draft wording and design await your approval. Editing stays in this preview until you close it; no send button is enabled.</p>
  </div>;
}