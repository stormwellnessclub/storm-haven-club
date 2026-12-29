import { useState } from "react";
import { toast } from "sonner";
import type { Founder } from "@/hooks/useFounder";
import { clock, dayWord, readQuick, toTime, type Repeat } from "@/lib/founder";
import { REPEATS, repeatText } from "@/lib/executive";
import { Drawer } from "./Drawer";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
export function NewTask({ f, onClose }: { f: Founder; onClose: () => void }) {
  const [quick, setQuick] = useState(""), [repeat, setRepeat] = useState<Repeat | "">(""), [busy, setBusy] = useState(false);
  const got = quick.trim() ? readQuick(quick, f.today) : null, day = got?.date ?? (repeat ? f.today : null);
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); if (!got) return; setBusy(true);
    try { await f.act.addShared([{ title: got.title, item_date: day, start_time: got.start == null ? null : toTime(got.start), minutes: got.start == null ? null : 30, assigned: "assistant", stage: "accepted", ...(repeat ? { repeat } : {}) }]); toast(repeat ? "Added, and it will repeat" : "Added to your day"); onClose(); } catch { setBusy(false); /* shown by save, and the words stay */ }
  };
  return <Drawer title="New responsibility" about="Storm sees this on their side too." onClose={onClose}><form onSubmit={(e) => void add(e)}>
    <label className="ea-field">What needs to happen, and when?<input autoFocus maxLength={300} placeholder="Call the florist tomorrow at 3pm" value={quick} onChange={(e) => setQuick(e.target.value)} /></label>
    <label className="ea-field">Repeat<select aria-label="Repeat" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat | "")}><option value="">Just this once</option>{REPEATS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
    <p className="ea-dim" aria-live="polite">{got ? `${day ? `${capital(dayWord(day, f.today))}${got.start == null ? "" : ` at ${clock(got.start)}`}` : "No day yet"}: ${got.title}${repeat ? `. ${repeatText({ repeat, repeat_from: day })}` : ""}` : "Write it the way you would say it."}</p>
    <button className="ea-cta" disabled={!got || busy}>{busy ? "Adding" : "Add to my work"}</button></form></Drawer>;
}
