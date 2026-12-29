import { useEffect, useState } from "react";

/** State that survives leaving the dashboard and coming back in the same tab. `ok` drops anything that no longer makes sense. */
export function useKept<T>(key: string, first: T, ok: (v: T) => boolean = () => true) {
  const [v, set] = useState<T>(() => { try { const s = sessionStorage.getItem(`founder:${key}`); if (s != null) { const x = JSON.parse(s) as T; if (ok(x)) return x; } } catch { /* start fresh */ } return first; });
  useEffect(() => { try { sessionStorage.setItem(`founder:${key}`, JSON.stringify(v)); } catch { /* it just won't be kept */ } }, [key, v]);
  return [v, set] as const;
}
