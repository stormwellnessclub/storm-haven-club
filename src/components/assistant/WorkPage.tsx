import { useMemo, useState } from "react";
import type { Founder } from "@/hooks/useFounder";
import type { Threads } from "@/hooks/useOffice";
import { plural } from "@/lib/founder";
import { GROUPS, groupWork, type GroupKey } from "@/lib/executive";
import { Drawer } from "./Drawer";
import { NewTask } from "./NewTask";
import { TaskRow } from "./TaskRow";
import { WorkDrawer } from "./WorkDrawer";

/** Everything the assistant is responsible for, each piece in exactly one group. */
export function WorkPage({ f, threads, adding, onAdded }: { f: Founder; threads: Threads; adding: boolean; onAdded: () => void }) {
  const [pick, setPick] = useState<GroupKey | null>(null), [open, setOpen] = useState<string | null>(null);
  const groups = useMemo(() => groupWork(f.data.shared, f.today), [f.data.shared, f.today]), left = GROUPS.reduce((n, g) => n + (g.key === "done" ? 0 : groups[g.key].length), 0);
  const shown = GROUPS.filter((g) => (pick ? g.key === pick : groups[g.key].length > 0 && g.key !== "done")), x = open ? f.data.shared.find((s) => s.id === open) : null;
  return <>
    <header className="ea-head"><h1>My <i>work.</i></h1><p>{left ? `${plural(left, "thing")} open${groups.late.length ? `, ${groups.late.length} overdue` : ""}.` : "Nothing is open. When Storm shares something, it appears here by itself."}</p></header>
    <div className="ea-tabs" role="group" aria-label="Choose a group"><button aria-pressed={!pick} onClick={() => setPick(null)}>All open <b>{left}</b></button>
      {GROUPS.map((g) => <button key={g.key} aria-pressed={pick === g.key} onClick={() => setPick(g.key)}>{g.name} <b>{groups[g.key].length}</b></button>)}</div>
    <div className="ea-groups">{shown.map((g) => <section key={g.key} className="ea-card" data-late={g.key === "late" || undefined}><div className="ea-flex"><h2>{g.name}</h2></div><p className="ea-dim">{g.about}</p>
      {groups[g.key].length ? <ul className="ea-list">{groups[g.key].map((s) => <TaskRow key={s.id} f={f} x={s} threads={threads} open={() => setOpen(s.id)} />)}</ul> : <p>{g.none}</p>}</section>)}</div>
    {adding && <NewTask f={f} onClose={onAdded} />}
    {!adding && open && (x && !x.revoked_at ? <WorkDrawer key={x.id} f={f} x={x} threads={threads} onClose={() => setOpen(null)} /> : <Drawer title="No longer shared" about="Storm has taken this one back." onClose={() => setOpen(null)}>{null}</Drawer>)}
  </>;
}
