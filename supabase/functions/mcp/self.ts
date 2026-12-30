// What a member can let their agent do about themselves: the gut feeling test and their 八字. The database checks that they chose it.
import { page } from "./games.ts";
import { rpc, Tell } from "./member.ts";
import { Bazi, GutLuck } from "./site.ts";

// deno-lint-ignore no-explicit-any
type Any = any;
const two = (x: number) => Math.round(x * 100) / 100;

export async function gut(t: string) {
  const g = await rpc(t, "agent_gut", {}), next = g.next, open = next && Date.now() < Date.parse(next.closes_at), locked = next && g.mine.find((p: Any) => p.draw === next.draw);
  const done = g.mine.filter((p: Any) => p.matches !== null && p.win), n = done.length, total = done.reduce((s: number, p: Any) => s + p.matches, 0), many = Math.max(1, +g.strong), chance = n ? GutLuck.person(n, total) : 1;
  return {
    next_draw: next ? { draw: next.draw, date: next.date, closes_at: next.closes_at, open, people_locked_in: next.picks, your_numbers: locked ? locked.numbers : null } : null,
    your_record: n ? { draws_scored: n, matches: total, matches_a_draw: two(total / n), chance_that_luck_does_as_well: `${two(chance * 100)}%`,
      verdict: n < GutLuck.ENOUGH ? `Too early to say. ${GutLuck.ENOUGH - n} more draws before the record can stand out.` : chance < GutLuck.BAR / many ? "The record stands out. Now it has to happen again over the next 20 draws." : "So far this is within what luck does." } : null,
    your_latest: done.slice(0, 5).map((p: Any) => ({ draw: p.draw, date: p.date, your_numbers: p.numbers, winning_numbers: p.win, matches: p.matches })),
    everyone: +g.picks ? { draws: +g.draws, picks: +g.picks, matches_a_draw: two(g.matches / g.picks) } : null, luck_alone: `${two(GutLuck.MEAN)} matches a draw`,
    note: "A test of whether anyone can sense the six Singapore TOTO numbers. The member senses them; don't choose for them. A locked pick can't be changed. No ticket is bought.",
  };
}
export async function lockGut(t: string, a: { numbers: number[] }) {
  const next = (await rpc(t, "agent_gut", {})).next; if (!next) throw new Tell("The next draw isn't open yet. It opens after the latest result is in.");
  await rpc(t, "agent_lock_gut", { p_draw: next.draw, p_numbers: a.numbers });
  return { locked: true, draw: next.draw, date: next.date, numbers: [...a.numbers].sort((x, y) => x - y), note: "It can't be changed now. The matches come after the draw. No ticket was bought." };
}

const PILLAR = ["year", "month", "day", "hour"];
const show = (p: number) => { const c = Bazi.cell(p); return { characters: c.stem + c.branch, stem: c.stemEl, branch: c.branchEl }; };
async function chart(pillars: number[], luck: number[] | null) {
  const r = Bazi.read(pillars), days = [...new Set((await Promise.all((["toto", "4d"] as const).map((g) => page(g).then((p) => p.next?.date).catch(() => null)))).filter(Boolean))] as string[];
  const against = days.sort().map((date) => { const d = Bazi.draw(pillars, luck, date); return { date, favours: d.lucky, last_digits: Bazi.DIGITS[d.lucky], ten_year_pillar: d.era ? show(d.era.pillar).characters : null }; });
  return { pillars: Object.fromEntries(PILLAR.map((n, i) => [n, pillars[i] === undefined ? "not known" : show(pillars[i])])), day_master: r.master, strength: r.strong ? "strong" : "weak", elements: r.count, favours_on_its_own: r.lucky, next_draws: against };
}
const NOTE = "This is the site's own simple version of the tradition, and it hasn't beaten luck. Keep it private: only the member and the agents they chose can see it.";
export async function bazi(t: string) {
  const d = await rpc(t, "agent_bazi", {});
  if (!d.bazi) return { saved: false, note: "The member hasn't saved a 八字. They can do it at https://tiobehpio.com/methods.html#bazi, where the birth date never leaves their browser, or give you their birth date and time to save it here." };
  return { saved: true, ...await chart(d.bazi, d.luck), methods_that_use_it: d.used_by, note: NOTE };
}
/** Methods that use the old pillars retire with them, so the member has to know first. */
async function used(t: string, ok: boolean) {
  const by: string[] = (await rpc(t, "agent_bazi", {})).used_by;
  if (by.length && !ok) throw new Tell(`This also retires ${by.join(", ")}, because it uses the saved 八字, and a retired method's score can't be brought back. Ask the member first, then call again with retire_methods set to true.`);
  return by;
}
export async function saveBazi(t: string, a: { birth_date: string; birth_time?: string; sex?: "male" | "female"; retire_methods?: boolean }) {
  const born = Date.parse(a.birth_date + "T00:00:00Z"); if (!(born >= Date.UTC(1900, 0, 1) && born <= Date.now()) || new Date(born).toISOString().slice(0, 10) !== a.birth_date) throw new Tell("Give a real birth date from 1900 to today, as YYYY-MM-DD.");
  const c = Bazi.chart(a.birth_date, a.birth_time ?? ""), luck = a.sex ? Bazi.luck(a.birth_date, a.birth_time ?? "", a.sex === "male") : null, now = await rpc(t, "agent_bazi", {});
  const same = JSON.stringify([now.bazi, now.luck]) === JSON.stringify([c.pillars, luck]), by = same ? [] : await used(t, !!a.retire_methods);
  if (!same) await rpc(t, "agent_set_bazi", { p_pillars: c.pillars, p_luck: luck });
  return { saved: true, ...await chart(c.pillars, luck), ...(by.length ? { retired: by } : {}), ...(c.unsure ? { please_check: "The solar month changed around the time of birth. Please check the month and year pillars with an almanac." } : {}), note: `We saved the pillars only, not the birth date or time. ${NOTE}` };
}
export async function removeBazi(t: string, a: { retire_methods?: boolean }) {
  const by = await used(t, !!a.retire_methods); await rpc(t, "agent_set_bazi", { p_pillars: null, p_luck: null });
  return { removed: true, ...(by.length ? { retired: by } : {}) };
}
