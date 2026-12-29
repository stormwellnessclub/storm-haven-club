import { useEffect, useRef, useState } from "react";
import type { Founder } from "@/hooks/useFounder";
import type { Threads } from "@/hooks/useOffice";
import { clock, dayWord, detroitParts, toTime, type SharedItem } from "@/lib/founder";
import { canWork, detroitMoment, canOffer, isHers, moduleOf, REPEATS, repeatText, stepsOf, whenText, withStorm, type Step } from "@/lib/executive";
import { Drawer } from "./Drawer";

/** Walks through one task: Storm's words, the steps, the conversation, a follow-up time, and handing it back. */
export function WorkDrawer({ f, x, threads, onClose }: { f: Founder; x: SharedItem; threads: Threads; onClose: () => void }) {
  const [text, setText] = useState(""), [adding, setAdding] = useState(""), [who, setWho] = useState(x.waiting_on ?? ""), [busy, setBusy] = useState(false), file = useRef<HTMLInputElement>(null);
  const talk = threads.of(x.id), files = threads.files.filter((a) => a.item_id === x.id), unseen = threads.unseen(x.id);
  const can = canWork(x) && x.assigned === "assistant" && f.may(moduleOf(x)), open = !x.done_at, steps = stepsOf(x), mine = !!x.steps?.length, stage = x.stage ?? "shared";
  useEffect(() => { if (unseen) void threads.saw(x.id); }, [unseen]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (o: Record<string, unknown>) => f.quiet(f.act.change("shared", [x.id], o));
  const saveSteps = (l: Step[]) => change({ steps: l.length ? l : null });
  const moment = (iso: string) => { const p = detroitParts(iso); return `${dayWord(p.date, f.today)} at ${clock(p.minutes)}`; };
  const followUp = x.follow_up_at ? detroitParts(x.follow_up_at) : null;
  const say = async () => { if (!text.trim()) return true; const sent = await threads.say(x.id, text); if (sent) setText(""); return sent; };
  const send = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); await say(); setBusy(false); };
  // Words still in the box go with the work, so a result is never lost by finishing first.
  const finish = async () => {
    setBusy(true);
    if (await say()) { await f.act.changeWithUndo("shared", x, { done_at: new Date().toISOString() }, x.needs_review ? "Sent to Storm for review" : "Completed"); onClose(); }
    setBusy(false);
  };

  return (
    <Drawer title={x.title} about={`${whenText(x, f.today)}${x.urgent ? ". Urgent" : ""}${stage === "returned" ? ". Sent back by Storm" : withStorm(x) ? ". Waiting for Storm to look" : ""}.`} onClose={onClose}>
      {x.note && <div className="ea-card"><small className="ea-cap">{x.created_by === "assistant" ? "Your note" : "From Storm"}</small><p className="ea-words">{x.note}</p></div>}
      {!can && <p>{x.assigned === "owner" ? "Storm has this one. You can follow it and reply." : canWork(x) ? "You can read this one. Storm has not opened changes to you." : x.access === "time" ? "Storm would like you to suggest a time. Reply below." : "Storm shared this for you to read and reply to."}</p>}
      {x.assigned === "owner" && <TakeOver f={f} x={x} />}
      {x.waiting_on && open && <p className="ea-hint">You are waiting on {x.waiting_on}.</p>}
      {can && open && (stage === "shared" || stage === "returned") && <button className="ea-cta" onClick={() => change({ stage: "accepted" })}>I’ve got it</button>}

      {can && <section>
        <h3>How to handle it</h3>
        {!mine && <p className="ea-dim">A starting point. Tick these, or add the real steps.</p>}
        <ul className="ea-steps">{steps.map((s, i) => <li key={i}>
          <label><input type="checkbox" checked={s.done} disabled={!open} onChange={(e) => saveSteps(steps.map((v, j) => (j === i ? { ...v, done: e.target.checked } : v)))} /><span data-done={s.done || undefined}>{s.text}</span></label>
          {open && <button className="ea-link" aria-label={`Remove step: ${s.text}`} onClick={() => saveSteps(steps.filter((_, j) => j !== i))}>Remove</button>}
        </li>)}</ul>
        {open && steps.length < 20 && <form className="ea-inline" onSubmit={(e) => { e.preventDefault(); if (!adding.trim()) return; saveSteps([...(mine ? steps : steps.filter((s) => s.done)), { text: adding.trim(), done: false }]); setAdding(""); }}>
          <input aria-label="Add a step" placeholder="Add a step" maxLength={300} value={adding} onChange={(e) => setAdding(e.target.value)} /><button disabled={!adding.trim()}>Add</button></form>}
        <p className="ea-hint">Bring a recommendation with any question. Pause before you commit Storm to anything or contact someone outside the club.</p>
      </section>}

      {f.may("messages", "view") && <section>
        <h3>Conversation with Storm</h3>
        {threads.error ? <p role="alert">The conversation didn’t load. Close this and open it again.</p> : talk.length ? <ol className="ea-talk">{talk.map((m) => <li key={m.id} data-mine={m.side === f.side || undefined}>
          <small className="ea-cap">{m.side === f.side ? "You" : "Storm"}</small><p className="ea-words">{m.words}</p><span className="ea-dim">{moment(m.created_at)}{m.side === f.side && m.seen_at ? ", seen" : ""}</span></li>)}</ol> : <p className="ea-dim">Nothing said yet.</p>}
        {files.map((a) => <div key={a.id} className="ea-flex ea-file"><span>{a.name}</span><button className="ea-link" onClick={() => void threads.openFile(a)}>Download</button></div>)}
        {f.may("messages") && <form onSubmit={(e) => void send(e)}>
          <textarea aria-label="Write to Storm" rows={3} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="What happened? What is still open?" />
          <div className="ea-actions"><button disabled={busy || !text.trim()}>Send</button><button type="button" disabled={busy} onClick={() => file.current?.click()}>Attach a file</button>
            <input ref={file} type="file" hidden aria-label="Attach a file" onChange={(e) => { const chosen = e.target.files?.[0]; e.target.value = ""; if (chosen) { setBusy(true); void threads.attach(x.id, chosen).finally(() => setBusy(false)); } }} /></div>
        </form>}
      </section>}

      {can && open && isHers(x) && <section>
        <h3>Waiting on someone else?</h3>
        <form className="ea-inline" onSubmit={(e) => { e.preventDefault(); if (who.trim()) change({ waiting_on: who.trim() }); }}>
          <input aria-label="Who you are waiting on" placeholder="The florist" maxLength={120} value={who} onChange={(e) => setWho(e.target.value)} /><button disabled={!who.trim() || who.trim() === x.waiting_on}>Save</button>{x.waiting_on && <button type="button" onClick={() => { setWho(""); change({ waiting_on: null }); }}>They answered</button>}</form>
      </section>}

      {can && open && x.kind === "task" && <section>
        <h3>Repeat</h3>
        {x.repeat && x.repeat_by === "owner" ? <p>{repeatText(x)}. Storm set this one to repeat.</p> : x.item_date ? <><label className="ea-field"><span className="sr-only">Repeat</span><select aria-label="Repeat" value={x.repeat ?? ""} onChange={(e) => change({ repeat: e.target.value || null })}><option value="">Just this once</option>{REPEATS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          {x.repeat && <p className="ea-dim">{repeatText(x)}. The next one appears when you finish this one.{x.repeat_from !== x.item_date && x.repeat !== "daily" && x.repeat !== "weekdays" ? <> This one was moved. <button className="ea-link" onClick={() => change({ repeat_from: x.item_date })}>Repeat from its new day</button></> : null}</p>}</> : <p className="ea-dim">Give it a day first, then it can repeat.</p>}
      </section>}

      {can && open && x.kind === "task" && <section><h3>Due</h3><label className="ea-field">Day<input type="date" value={x.item_date ?? ""} onChange={(e) => e.target.value && change({ item_date: e.target.value })} /></label></section>}

      {can && open && <section>
        <h3>Follow up</h3>
        <div className="ea-actions"><label className="ea-field">Bring this back to the top of my page<input type="datetime-local" value={followUp ? `${followUp.date}T${toTime(followUp.minutes)}` : ""} onChange={(e) => { const [date, time] = e.target.value.split("T"); change({ follow_up_at: date && time ? detroitMoment(date, time) : null }); }} /></label>
          {followUp && <button onClick={() => change({ follow_up_at: null })}>Clear</button>}</div>
      </section>}

      {can && <div className="ea-actions ea-end">
        {!open ? <button onClick={() => { change({ done_at: null }); onClose(); }}>Open it again</button> : withStorm(x) ? <button onClick={() => change({ stage: "working" })}>Take it back to work on</button> : <>
          <button className="ea-cta" disabled={busy} onClick={() => void finish()}>{x.needs_review ? "Send to Storm for review" : "Mark complete"}</button>
          {stage !== "blocked" ? <button onClick={() => change({ stage: "blocked" })}>I’m stuck</button> : <button onClick={() => change({ stage: "working" })}>I’m moving again</button>}</>}
      </div>}
    </Drawer>
  );
}

/** Asks Storm for one of their own responsibilities. It changes hands only on Storm's yes. */
function TakeOver({ f, x }: { f: Founder; x: SharedItem }) {
  const [words, setWords] = useState(""), [busy, setBusy] = useState(false);
  const save = async (o: Record<string, unknown>) => { setBusy(true); try { await f.act.change("shared", [x.id], o); setWords(""); } catch { /* shown by save */ } setBusy(false); };
  if (x.offer === "open") return <section className="ea-card"><small className="ea-cap">Your offer is with Storm</small><p className="ea-words">{x.offer_words}</p>{f.may("shared") && <button disabled={busy} onClick={() => void save({ offer: null })}>Withdraw my offer</button>}</section>;
  if (!canOffer(x) || !f.may("shared")) return null;
  return <section><h3>Offer to take over</h3>{x.offer === "no" && <p className="ea-hint">Storm kept this one last time{x.offer_reply ? `: ${x.offer_reply}` : "."}</p>}
    <form onSubmit={(e) => { e.preventDefault(); if (words.trim()) void save({ offer: "open", offer_words: words.trim() }); }}><label className="ea-field">How would you handle it?<textarea rows={3} maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} placeholder="What you would do first, and when Storm would see it finished" /></label>
      <button className="ea-cta" disabled={busy || !words.trim()}>{busy ? "Sending" : "Offer to take this over"}</button></form></section>;
}
