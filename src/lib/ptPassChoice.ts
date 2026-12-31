/** Which PT package a staff booking deducts from: the first one with a session not already held. */
type Pass = { id: string; sessions_remaining: number; sessions_total?: number };

export function heldByPass(rows: Array<{ pass_id: string }>): Record<string, number> {
  const out: Record<string, number> = {};
  rows.forEach((r) => { out[r.pass_id] = (out[r.pass_id] ?? 0) + 1; });
  return out;
}

export const freeSessions = (p: Pass, held: Record<string, number>) => Math.max(p.sessions_remaining - (held[p.id] ?? 0), 0);

/** Keeps a valid current choice that still has a free session; otherwise the first package with one. */
export function choosePass(passes: Pass[], held: Record<string, number>, current: string): string {
  if (passes.length === 0) return "";
  const cur = passes.find((p) => p.id === current);
  if (cur && freeSessions(cur, held) > 0) return cur.id;
  return (passes.find((p) => freeSessions(p, held) > 0) ?? cur ?? passes[0]).id;
}

export function passSessionsText(p: Pass, held: Record<string, number>): string {
  const h = held[p.id] ?? 0;
  const base = `${p.sessions_remaining}/${p.sessions_total ?? p.sessions_remaining}`;
  return h > 0 ? `${base} · ${freeSessions(p, held)} free, ${h} held` : base;
}
