import type { CSSProperties } from "react";
import type { MarketingKey } from "@/lib/founderMarketing";

/** Each specialist's own colour: for the pearl in the sky, the bead in a list and the top of their panel. */
export const COLOR: Record<MarketingKey, [number, number, number]> = {
  marketing: [.86, .91, 1], planner: [.36, .72, 1], audience: [.50, .50, 1], voice: [.35, .93, .86], reels: [.72, .50, 1], campaigns: [.30, .60, 1],
  growth: [.40, .95, .68], design: [.70, .80, 1], community: [.45, .86, 1], search: [.58, .98, .80], ads: [.74, .66, 1], partners: [.52, .70, 1],
};
export const shade = (k: MarketingKey) => ({ "--bead": `rgb(${COLOR[k].map((n) => Math.round(n * 255)).join(" ")})` }) as CSSProperties;
/** A request as a heading: its first sentence, cut between words. */
export const short = (ask: string) => { const line = ask.split("\n")[0], s = line.match(/^.+?[.?](?=\s|$)/)?.[0].replace(/\.$/, "") ?? line; return s.length > 80 ? `${s.slice(0, 80).replace(/[\s,:]+\S*$/, "")}…` : s; };
