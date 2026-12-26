import { useState } from "react";
import { Link } from "react-router-dom";
import type { Founder } from "@/hooks/useFounder";
import { addDays, daysUntil, longDay, monthDay, payrollState, plural, shortDay } from "@/lib/founder";
import { PageHead, Section } from "./bits";

export function PayrollPage({ f }: { f: Founder }) {
  const { settings, payroll } = f.data, [changing, setChanging] = useState(false), [day, setDay] = useState("");
  const p = payrollState(payroll ?? [], settings, f.today), target = p.due.state === "sent" ? p.current : p.due, offset = settings?.payday_offset_days ?? null;
  const left = target.payday ? daysUntil(target.payday, f.today) : null, picked = day ? daysUntil(day, p.due.end) : 0, ok = picked >= 1 && picked <= 21;
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (!ok) return; try { await f.act.setSettings({ payday_offset_days: picked }); setChanging(false); } catch { /* shown by save */ } };
  const steps = [{ t: "The pay period is finished", done: target.end < f.today }, { t: "Check the hours and approve", done: target.state !== "open" }, { t: "Send it to be paid", done: target.state === "sent" }], at = steps.findIndex((s) => !s.done);
  if (!payroll) return <div className="fd-page fd-narrow"><PageHead title="Payroll" /><p role="alert">Payroll dates didn’t load. <button className="fd-text" onClick={f.retry}>Try again</button></p></div>;
  return <div className="fd-page fd-narrow"><PageHead title="Payroll" action={<Link className="fd-button fd-go" to="/admin/payroll">Open payroll</Link>}>Only you see this page. It follows the real Payroll page, so there is nothing to tick here.</PageHead>
    <article className="fd-do" data-first><h3>{left == null ? `${monthDay(target.start)} to ${monthDay(target.end)}` : left < 0 ? `Payday was ${plural(-left, "day")} ago` : left === 0 ? "Payday is today" : `${plural(left, "day")} to payday`}</h3><p>{target.payday ? `${longDay(target.payday)}, for work from ${monthDay(target.start)} to ${monthDay(target.end)}.` : "Add your payday below and I will count down to it."}</p>
      <ol className="fd-track">{steps.map((s, i) => <li key={s.t} data-done={s.done || undefined} data-next={i === at || undefined}>{s.t}<span className="sr-only">{s.done ? ", done" : i === at ? ", next" : ""}</span></li>)}</ol></article>
    {(!offset || changing) ? <Section title="When is payday?"><p>Your last pay period ended {shortDay(p.due.end)}. Pick the day people are paid for it.</p><form className="fd-row" onSubmit={save}><input type="date" aria-label="Payday" value={day} min={addDays(p.due.end, 1)} max={addDays(p.due.end, 21)} onChange={(e) => setDay(e.target.value)} /><button className="fd-go" disabled={!ok}>Save payday</button>{changing && <button type="button" className="fd-text" onClick={() => setChanging(false)}>Cancel</button>}</form></Section>
      : <Section title="Coming up" action={<button className="fd-text" onClick={() => setChanging(true)}>Change my payday</button>}><ul className="fd-plain">{[p.current, p.next, p.after].map((x) => <li key={x.start}><strong>{longDay(x.payday!)}</strong><small>For {monthDay(x.start)} to {monthDay(x.end)}</small></li>)}</ul></Section>}
  </div>;
}
