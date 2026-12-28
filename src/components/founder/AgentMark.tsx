import type { AgentKey } from "@/lib/founderAgents";

const GLYPH: Record<AgentKey, JSX.Element> = {
  chief: <><path d="M32 17l5 15-5 15-5-15z" /><path d="M17 32h7M40 32h7" /></>,
  events: <><path d="M32 17c6 7 8 11 8 15a8 8 0 0 1-16 0c0-4 2-8 8-15z" /><path d="M32 40v8" /></>,
  marketing: <><circle cx="24" cy="40" r="3" /><path d="M24 29a11 11 0 0 1 11 11M24 19a21 21 0 0 1 21 21" /></>,
  brand: <><rect x="26" y="16" width="12" height="20" rx="6" /><path d="M20 31a12 12 0 0 0 24 0M32 43v6" /></>,
  members: <><circle cx="26" cy="32" r="10" /><circle cx="38" cy="32" r="10" /></>,
  operations: <><circle cx="32" cy="32" r="15" /><path d="M32 22v10l7 5" /></>,
  planner: <><rect x="19" y="20" width="26" height="25" rx="2" /><path d="M19 28h26M27 16v7M37 16v7" /></>,
  audience: <><circle cx="29" cy="29" r="10" /><path d="M37 37l9 9" /></>,
  voice: <path d="M18 20h28v19H32l-8 7v-7h-6z" />,
  reels: <><rect x="17" y="20" width="30" height="24" rx="2" /><path d="M28 26l9 6-9 6z" /></>,
  campaigns: <><rect x="17" y="21" width="30" height="22" rx="1" /><path d="M17 22l15 12 15-12" /></>,
  design: <><circle cx="32" cy="33" r="8" /><path d="M17 23h8l3-5h8l3 5h8v22H17z" /></>,
  community: <><path d="M17 19h20v14H26l-5 5v-5h-4z" /><path d="M41 27h6v13h-4v5l-5-5h-7" /></>,
  search: <><path d="M32 47c-8-9-12-14-12-19a12 12 0 0 1 24 0c0 5-4 10-12 19z" /><circle cx="32" cy="28" r="4" /></>,
  ads: <><circle cx="32" cy="32" r="14" /><circle cx="32" cy="32" r="5" /></>,
  partners: <path d="M17 32h11M36 32h11M28 26v12M36 26v12M28 32h8" />,
  programming: <><rect x="17" y="37" width="30" height="6" rx="3" /><path d="M22 37V26M42 37V26M22 26h20" /></>,
  spa: <><path d="M32 45c-9 0-14-6-14-13 6 0 11 3 14 8 3-5 8-8 14-8 0 7-5 13-14 13z" /><path d="M32 40c-4-7-4-14 0-21 4 7 4 14 0 21z" /></>,
  finance: <><circle cx="32" cy="32" r="15" /><path d="M37 27c-2-3-10-3-10 1s10 3 10 7-8 5-10 1M32 21v22" /></>,
  growth: <path d="M18 45V34M27 45V28M36 45V32M45 45V19" />,
};
/** An agent's sign. The ring turns while it works, beats when its area needs someone, and fills when work is ready. */
export function AgentMark({ k, state = "calm", size = 56 }: { k: AgentKey; state?: "calm" | "needs" | "working" | "ready"; size?: number }) {
  return <svg className="fd-mark" data-agent={k} data-state={state} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><circle className="fd-mark-ring" cx="32" cy="32" r="29" /><g>{GLYPH[k]}</g></svg>;
}
