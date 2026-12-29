/** Remembers where the owner was on the dashboard, so coming back from a record lands on the same page, dates, filters and height. This tab only. */
const KEY = "founder-return";
export type Place = { url: string; y: number };
export const savePlace = (p: Place) => { try { sessionStorage.setItem(KEY, JSON.stringify(p)); } catch { /* the dashboard still opens, only at the top */ } };
export const readPlace = (): Place | null => { try { const p = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); return p && typeof p.url === "string" && p.url.startsWith("/admin/founder") ? { url: p.url, y: Number(p.y) || 0 } : null; } catch { return null; } };
export const forgetPlace = () => { try { sessionStorage.removeItem(KEY); } catch { /* nothing kept */ } };
/** Goes back down to where the page was, waiting for it to grow. Stops as soon as the person scrolls. */
export function restoreHeight(y: number) {
  if (y < 40) return () => undefined;
  let on = true; const stop = () => { on = false; }, until = Date.now() + 4000;
  const step = () => { if (!on) return; window.scrollTo(0, y); if (Math.abs(window.scrollY - y) > 4 && Date.now() < until) setTimeout(step, 80); };
  for (const e of ["wheel", "touchstart", "keydown"]) addEventListener(e, stop, { once: true, passive: true });
  step();
  return stop;
}
