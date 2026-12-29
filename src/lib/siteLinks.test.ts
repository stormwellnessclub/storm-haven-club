// @vitest-environment node
import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { METRICS } from "./founderOffice";
import { recordPage, RECORDS, type RecordKey } from "./founderRecords";

/** Every page the site really has, read from App.tsx. */
const paths = [...readFileSync("src/App.tsx", "utf8").matchAll(/<Route\s+[^>]*?path="([^"]+)"/g)].map((m) => m[1]).filter((p) => p !== "*");
const pages = paths.map((p) => new RegExp(`^${p.replace(/[.*+^$()|[\]\\]/g, "\\$&").replace(/:[A-Za-z]+\??/g, "[^/]+")}/?$`));
const exists = (url: string) => { const p = url.split(/[?#]/)[0]; return pages.some((r) => r.test(p)); };
const sections = [...new Set(paths.filter((p) => p.split("/").length > 2 && !p.startsWith("/:")).map((p) => p.split("/")[1]))].sort((a, b) => b.length - a.length).join("|");
const LINK = new RegExp(`(["'\`])(?:https://(?:www\\.)?stormwellnessclub\\.com|\\$\\{[A-Za-z_.()]+\\})?(/(?:${sections})(?:/[^"'\`\\s<>]*)?)(?=["'\`?#])`, "g");
/** Written in the code but not addresses anyone can press. */
const NOT_LINKS = new Set(["/admin/dashboard", "/admin/portal", "/gifts"]);
const isBuilt = (p: string) => /\.[a-z0-9]{2,5}$/.test(p) || p.endsWith("/") || /^\/spa\/X(\/X)?$/.test(p); // spa service pages are built from the live menu

function links(files: string[]) {
  const out: { at: string; url: string }[] = [];
  for (const f of files) {
    if (f.includes(".test.") || f.endsWith("integrations/supabase/types.ts")) continue;
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(LINK)) out.push({ at: `${f}:${s.slice(0, m.index).split("\n").length}`, url: m[2].replace(/\$\{[^}]*\}/g, "X").split(/[?#]/)[0] });
  }
  return out;
}

describe("no link on the site leads to a missing page", () => {
  it("in the pages, the emails and the database records", () => {
    const all = links([...globSync("src/**/*.{ts,tsx}"), ...globSync("supabase/functions/**/*.ts"), ...globSync("drizzle/migrations/03*.sql")]);
    expect(all.length).toBeGreaterThan(1000);
    expect(all.filter((l) => !isBuilt(l.url) && !NOT_LINKS.has(l.url) && !exists(l.url)).map((l) => `${l.url} in ${l.at}`)).toEqual([]);
  });
  it("behind any figure or list on the Founder dashboard", () => {
    for (const m of Object.values(METRICS)) expect(exists(m.link), m.link).toBe(true);
    for (const k of Object.keys(RECORDS) as RecordKey[]) expect(exists(recordPage(k, "2026-12-22", "2026-12-28")), k).toBe(true);
  });
  it("and it would notice a wrong one", () => { expect(exists("/admin/spa")).toBe(false); expect(exists("/portal/billing")).toBe(false); expect(exists("/admin/class-roster/abc")).toBe(true); });
});
