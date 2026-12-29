// Reads only what the site and its public repository already publish. Each file is kept for five minutes.
import type { Result4D } from "./rules.ts";
const SITE = "https://tiobehpio.com/", REPO = "https://raw.githubusercontent.com/shen0080/toto-agent/main/", KEEP = 5 * 60_000;
const kept = new Map<string, { at: number; value: Promise<unknown> }>();

function load<T>(url: string, read: (text: string) => T): Promise<T> {
  const old = kept.get(url);
  if (old && Date.now() - old.at < KEEP) return old.value as Promise<T>;
  const value = fetch(url, { signal: AbortSignal.timeout(15_000) }).then(async (r) => {
    if (!r.ok) { await r.body?.cancel(); throw new Error(`${url}: ${r.status}`); }
    return read(await r.text());
  }).catch((e) => {
    console.error(String(e));
    if (!old) { kept.delete(url); throw new Error("The site's data can't be read right now. Please try again in a few minutes."); }
    return old.value as Promise<T>; // the last good copy, tried again in five minutes
  });
  kept.set(url, { at: Date.now(), value });
  return value;
}

export type TotoDraw = { draw: number; date: string; win: number[]; additional: number; current_rules: boolean };
export type Draw4D = Result4D & { draw: number; date: string };
const rows = (text: string) => text.trim().split(/\r?\n/).slice(1).map((l) => l.split(","));

// deno-lint-ignore no-explicit-any
export const site = (game: "toto" | "4d"): Promise<any> => load(SITE + (game === "toto" ? "data.json" : "4d.json"), JSON.parse);
export const toto = (): Promise<TotoDraw[]> => load(REPO + "toto/toto_results_clean.csv", (t) =>
  rows(t).map((r) => ({ draw: +r[0], date: r[1], win: r.slice(2, 8).map(Number), additional: +r[8], current_rules: r[9] === "yes" })));
export const fourD = (): Promise<Draw4D[]> => load(REPO + "fourd/results.csv", (t) =>
  rows(t).map((r) => ({ draw: +r[0], date: r[1], first: r[2], second: r[3], third: r[4], starter: r[5].split(" "), consolation: r[6].split(" ") })));
