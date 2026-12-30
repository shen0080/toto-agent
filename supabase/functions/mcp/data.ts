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
export type Lotto = { draw: number; date: string; win: number[]; bonus: number | null; jackpot: number | null; jackpot2: number | null };
export type Draw = TotoDraw | Draw4D | Lotto;
const rows = (text: string) => text.trim().split(/\r?\n/).slice(1).map((l) => l.split(","));

// deno-lint-ignore no-explicit-any
export const site = (file: string): Promise<any> => load(SITE + file, JSON.parse);
/** The hourly training writes to its own branch, one file for each game. */
// deno-lint-ignore no-explicit-any
export const training = (file: string): Promise<any> => load(REPO.replace("/main/", "/training/") + file, JSON.parse);
export const toto = (): Promise<TotoDraw[]> => load(REPO + "toto/toto_results_clean.csv", (t) =>
  rows(t).map((r) => ({ draw: +r[0], date: r[1], win: r.slice(2, 8).map(Number), additional: +r[8], current_rules: r[9] === "yes" })));
export const fourD = (): Promise<Draw4D[]> => load(REPO + "fourd/results.csv", (t) =>
  rows(t).map((r) => ({ draw: +r[0], date: r[1], first: r[2], second: r[3], third: r[4], starter: r[5].split(" "), consolation: r[6].split(" ") })));
// The Malaysian games. A draw there has no number, so the site uses its date: 20261230.
const dated = (date: string) => ({ draw: +date.replaceAll("-", ""), date }), amount = (x?: string) => x ? +x : null;
export const myFour = (id: string): Promise<Draw4D[]> => load(REPO + `malaysia/results/${id}.csv`, (t) =>
  rows(t).map((r) => ({ ...dated(r[0]), first: r[1], second: r[2], third: r[3], starter: (r[4] ?? "").split(" ").filter(Boolean), consolation: (r[5] ?? "").split(" ").filter(Boolean) })));
export const lotto = (id: string): Promise<Lotto[]> => load(REPO + `malaysia/results/${id}.csv`, (t) =>
  rows(t).map((r) => ({ ...dated(r[0]), win: r[1].split(" ").map(Number), bonus: amount(r[2]), jackpot: amount(r[3]), jackpot2: amount(r[4]) })));
