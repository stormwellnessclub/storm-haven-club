// Build-time only. Some modules read localStorage / sessionStorage when they
// load (e.g. the Supabase client). On the build machine there is no browser,
// so give them empty in-memory storage. Deliberately no fake `window`: code
// that checks for a browser keeps seeing none.
class MemoryStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
const g = globalThis as any;
if (typeof g.localStorage === "undefined") g.localStorage = new MemoryStorage();
if (typeof g.sessionStorage === "undefined") g.sessionStorage = new MemoryStorage();
export {};
