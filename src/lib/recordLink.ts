import { useEffect } from "react";

/** A day from an address like ?date=2026-12-29, as that calendar day here. Anything else is ignored. */
export function dayFrom(v: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}

/** Brings the one record a link named into view and rings it, once the page has loaded it. Mark it with id={`record-${id}`}. */
export function useSpotlight(id: string | null, ready: boolean) {
  useEffect(() => {
    const el = id && ready ? document.getElementById(`record-${id}`) : null;
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    el.style.outline = "3px solid hsl(var(--primary))"; el.style.outlineOffset = "3px";
    const t = setTimeout(() => { el.style.outline = ""; el.style.outlineOffset = ""; }, 6000);
    return () => { clearTimeout(t); el.style.outline = ""; el.style.outlineOffset = ""; };
  }, [id, ready]);
}
