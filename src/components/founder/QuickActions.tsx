import { useState } from "react";
import { Sheet } from "./bits";

export type Quick = { label: string; hint: string; run: () => void };
/** One box that goes anywhere and starts anything. Opens with Command K. */
export function QuickActions({ list, ask, keep, onClose }: { list: Quick[]; ask?: (words: string) => void; keep?: (words: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState(""), [at, setAt] = useState(0), t = text.trim().toLowerCase(), found = list.filter((q) => !t || t.split(/\s+/).every((w) => `${q.label} ${q.hint}`.toLowerCase().includes(w)));
  const all: Quick[] = [...found.slice(0, 9), ...(t && keep ? [{ label: "Keep this as a thought", hint: "Private to you", run: () => void keep(text) }] : []), ...(t && ask ? [{ label: "Ask your chief of staff", hint: "Uses one AI job", run: () => ask(text) }] : [])], pick = Math.min(at, all.length - 1);
  const go = (q?: Quick) => { if (!q) return; onClose(); q.run(); };
  return <Sheet title="What do you need?" onClose={onClose}><div className="fd-form"><input autoFocus aria-label="Go somewhere or start something" placeholder="Go somewhere, start something, or just say it" value={text} maxLength={2000} onChange={(e) => { setText(e.target.value); setAt(0); }} aria-controls="fd-quick-list" aria-activedescendant={all.length ? `fd-quick-${pick}` : undefined} role="combobox" aria-expanded="true"
    onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(all.length - 1, pick + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(0, pick - 1)); } else if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); go(all[pick]); } }} />
    <ul className="fd-rows" id="fd-quick-list" role="listbox">{all.map((q, i) => <li key={q.label} role="option" id={`fd-quick-${i}`} aria-selected={i === pick}><button type="button" tabIndex={-1} data-on={i === pick || undefined} onPointerMove={() => setAt(i)} onClick={() => go(q)}><span><strong>{q.label}</strong><small>{q.hint}</small></span></button></li>)}</ul></div></Sheet>;
}
