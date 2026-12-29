import type { Founder } from "@/hooks/useFounder";
import type { Privacy } from "@/hooks/useFounderCalendar";
import type { PrivateItem } from "@/lib/founder";
import { levelName, LEVELS, seenAs, TIME_KINDS, type SeeLevel, type ShowPart } from "@/lib/founderPrivacy";

export type Choice = { level: SeeLevel | ""; show: ShowPart[]; words: string; all: boolean };
/** Where an entry's choice starts when the form opens. An entry that differs from its series opens on just itself. */
export function firstChoice(x: Partial<PrivateItem>, p: Privacy): Choice {
  const s = p.series.find((y) => y.id === x.series_id), own = !!x.visibility || !s;
  return own ? { level: x.visibility ?? "", show: (x.share_show ?? []) as ShowPart[], words: x.share_words ?? "", all: false } : { level: s.visibility ?? "", show: s.share_show, words: s.share_words ?? "", all: true };
}
/** "What your assistant sees", on every appointment. */
export function PrivacyFields({ p, x, life, repeats, value, set }: { f?: Founder; p: Privacy; x: Partial<PrivateItem>; life: PrivateItem["life"]; repeats: boolean; value: Choice; set: (c: Choice) => void }) {
  const kind = TIME_KINDS.find((k) => k.key === (life ?? "office"))!, rule = p.rules.find((r) => r.life === kind.key), inherit = seenAs({ life, visibility: null, series_id: value.all ? null : x.series_id }, p.rules, p.series);
  if (p.error) return <p role="alert">Your privacy choices didn’t load, so they can’t be changed here right now. <button type="button" className="fd-text" onClick={p.retry}>Try again</button></p>;
  if (rule?.hidden) return <p className="fd-soft">{kind.name}: always hidden from your assistant. You can change that in “What my assistant sees”.</p>;
  const part = (k: ShowPart, name: string) => <label className="fd-check"><input type="checkbox" checked={value.show.includes(k)} onChange={(e) => set({ ...value, show: e.target.checked ? [...value.show, k] : value.show.filter((y) => y !== k) })} />{name}</label>, now = value.level || inherit.level;
  return <fieldset className="fd-privacy"><legend>What your assistant sees</legend>
    <select aria-label="What your assistant sees" value={value.level} onChange={(e) => set({ ...value, level: e.target.value as SeeLevel | "" })}><option value="">{inherit.from === "series" ? "Same as the other repeats" : `Same as ${kind.name.toLowerCase()}`}: {levelName(inherit.level).toLowerCase()}</option>{LEVELS.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}</select>
    <small>{LEVELS.find((l) => l.key === now)!.about}</small>
    {value.level === "limited" && <><label>Say this instead of the real name<input value={value.words} maxLength={300} placeholder="Out of the club" onChange={(e) => set({ ...value, words: e.target.value })} /></label><div className="fd-row">{!value.words.trim() && part("title", "The real name")}{!value.words.trim() && !value.show.includes("title") && part("kind", "The kind of time")}{part("note", "My note")}</div></>}
    {x.series_id && x.id && <div className="fd-tabs" role="group" aria-label="Which repeats"><button type="button" aria-pressed={!value.all} onClick={() => set({ ...value, all: false })}>Only this one</button><button type="button" aria-pressed={value.all} onClick={() => set({ ...value, all: true })}>Every repeat</button></div>}
    {repeats && <small>Every repeat follows this. You can make any one of them different later.</small>}
  </fieldset>;
}
