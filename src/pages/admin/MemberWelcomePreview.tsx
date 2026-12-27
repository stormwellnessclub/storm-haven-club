import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MemberWelcomeComposer } from "@/components/admin/MemberWelcomeComposer";
import type { WelcomePreferences, WelcomeActivation } from "@/lib/memberWelcome";

const samples: { label: string; preferences: WelcomePreferences; activation: WelcomeActivation }[] = [
  { label: "Classes & community", preferences: { name: "Alex", tier: "Gold", services: ["Fitness Classes", "Spa Services"], goals: ["Improved Flexibility"] }, activation: { mode: "choose", deadline: "January 4, 2027" } },
  { label: "Strength & recovery", preferences: { name: "Jordan", tier: "Platinum", services: ["Personal Training", "Open Gym"], goals: ["Muscle Gain"] }, activation: { mode: "locked", startDate: "January 10, 2027" } },
  { label: "Minimal application", preferences: { name: "Sam", tier: "Silver", services: [], goals: [] }, activation: { mode: "active" } },
];
export default function MemberWelcomePreview() {
  const [selected, setSelected] = useState(0);
  const sample = samples[selected];
  return <main className="min-h-screen bg-background text-foreground px-4 py-8 sm:px-10">
    <div className="max-w-6xl mx-auto space-y-7">
      <Button variant="ghost" asChild><Link to="/admin/applications">Back to Applications</Link></Button>
      <header className="space-y-3"><p className="text-xs uppercase tracking-widest text-muted-foreground">Storm Wellness Club / Welcome design</p><h1 className="font-serif text-4xl">The welcome, before it goes out</h1><p className="text-muted-foreground">Fictional applicants and sample dates only. This page never sends an email or changes membership.</p></header>
      <div className="flex flex-wrap gap-2" aria-label="Example applicants">{samples.map((s, index) => <Button key={s.label} variant={selected === index ? "default" : "outline"} onClick={() => setSelected(index)}>{s.label}</Button>)}</div>
      <MemberWelcomeComposer key={selected} preferences={sample.preferences} activation={sample.activation}/>
    </div>
  </main>;
}