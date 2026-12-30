// The bets a member recorded themselves, if they let this agent use them. The same sums as site/tracker.js: a bet still waiting for its result
// or its jackpot amount isn't in the return, and S$ and RM are never added together.
import { z } from "npm:zod@4.6.7";
import { site } from "./data.ts";
import { abroad, GAMES, type GameId, IDS, info, page } from "./games.ts";
import { rpc, Tell } from "./member.ts";
import { findMethod, type Game, nameOf } from "./names.ts";
import { Prizes } from "./site.ts";

// deno-lint-ignore no-explicit-any
type Any = any;
const TOTO: Record<string, string> = { ordinary: "6", system_7: "7", system_8: "8", system_9: "9", system_10: "10", system_11: "11", system_12: "12", system_roll: "roll" };
const FOUR: Record<string, string> = { big: "big", small: "small", any_order_big: "ibet", system_big: "system" };
const NAME = Object.fromEntries([...Object.entries(TOTO), ...Object.entries(FOUR)].map(([k, v]) => [v, k]));
const WITHOUT: Record<string, string> = { own: "Own numbers", quick: "Quick Pick", dream: "Dream numbers" };
const round = (x: number) => Math.round(x * 100) / 100, cash = (x: number, id: GameId) => `${x < 0 ? "-" : ""}${info(id).currency}${round(Math.abs(x))}`;
const LINK = "https://tiobehpio.com/tracker.html";

const results = async (id: GameId): Promise<Any[]> => (await site(abroad(id) ? "my/results.json" : "results.json"))[id];
const methodName = (b: Any, mine: Any[]) => b.method.startsWith("mine:") ? mine.find((m) => m.kind === info(b.game).kind && "mine:" + m.id === b.method)?.name ?? b.method_name : b.method.startsWith("site:") ? nameOf(info(b.game).kind, b.method.slice(5)) : WITHOUT[b.method];
const sum = (list: Any[]) => {
  const done = list.filter((b) => b.won !== null), spent = done.reduce((t, b) => t + b.cost, 0), won = done.reduce((t, b) => t + b.won, 0), id = list[0].game;
  return { bets: list.length, with_a_result: done.length, spent: cash(spent, id), won: cash(won, id), net: cash(won - spent, id), roi: spent ? `${round((won - spent) / spent * 100)}%` : null, waiting: cash(list.reduce((t, b) => t + (b.won === null ? b.cost : 0), 0), id) };
};
const groups = (list: Any[], key: (b: Any) => string) => { const m = new Map<string, Any[]>(); for (const b of list) m.set(key(b), [...m.get(key(b)) ?? [], b]); return Object.fromEntries([...m].map(([k, v]) => [k, sum(v)])); };

export async function bets(t: string, a: { game?: GameId; count?: number }) {
  const got = await rpc(t, "agent_bets", {}), used = [...new Set<GameId>(got.bets.map((b: Any) => b.game))].filter((g) => GAMES[g]);
  const drawn = Object.fromEntries(await Promise.all(used.map(async (g) => [g, new Map((await results(g)).map((r) => [r.draw, r]))] as const)));
  const all = got.bets.filter((b: Any) => GAMES[b.game as GameId] && (!a.game || b.game === a.game)).map((b: Any) => { const r = drawn[b.game].get(b.draw); return { ...b, cost: +b.cost, drawn: !!r, won: r ? Prizes.score(b, r).prize : null, by: methodName(b, got.methods) }; });
  if (!all.length) return { bets: [], note: `No bets recorded${a.game ? ` for ${info(a.game).name}` : ""} yet. The member adds bets they really placed at ${LINK}, or asks you to.` };
  const money = groups(all, (b) => info(b.game).currency);
  return {
    totals: money, by_game: groups(all, (b) => info(b.game).name), by_method: groups(all, (b) => `${b.by}, ${info(b.game).name}`),
    newest: all.slice(0, a.count ?? 20).map((b: Any) => ({ id: b.id, game: info(b.game).name, date: b.date, draw: b.draw, method: b.by, ...(b.changed ? { changed_the_method_numbers: true } : {}), bet: NAME[b.bet], numbers: b.numbers.join(" "), quantity: b.units, cost: cash(b.cost, b.game),
      result: b.won !== null ? (b.won ? `won ${cash(b.won, b.game)}` : "no prize") : b.drawn ? "won, but the prize amount isn't out yet" : "waiting for the result" })),
    note: `ROI is won minus spent, divided by spent, for bets with a result. One lucky draw can change it a lot, and it doesn't predict later draws. S$ and RM are kept apart. The full list is at ${LINK}.`,
  };
}

/** The draw on a date: one with a result, Singapore's next one, or a Malaysian draw day up to 30 days ahead (Wednesdays, weekends and special days). */
async function drawOn(id: GameId, date: string): Promise<number> {
  const past = (await results(id)).find((r) => r.date === date); if (past) return past.draw;
  if (!abroad(id)) {
    const next = (await page(id)).next; if (next?.date === date) return next.draw;
    throw new Tell(`There's no ${info(id).name} draw on ${date} that can be recorded.${next ? ` The next one is on ${next.date}.` : ""}`);
  }
  const d = new Date(date + "T00:00:00Z"), last = (await results(id)).at(-1).date, special: string[] = (await site("my/results.json")).special;
  if (date > last && ([0, 3, 6].includes(d.getUTCDay()) || special.includes(date))) return +date.replaceAll("-", "");
  throw new Tell(`There's no ${info(id).name} draw on ${date} that can be recorded. Draws are on Wednesdays, Saturdays, Sundays and a few special days.`);
}

export const NewBet = z.object({
  game: z.enum(IDS).describe("Which game: " + IDS.map((k) => `${k} = ${GAMES[k].name}`).join(", ")),
  draw_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("The draw's date in Singapore, YYYY-MM-DD"),
  bet: z.enum([...Object.keys(TOTO), ...Object.keys(FOUR)] as [string, ...string[]]).describe("Toto games: ordinary, system_7 to system_12, and for Singapore TOTO system_roll. 4D games: big, small, any_order_big (iBet, mBox, i-Perm or iBox) or system_big"),
  numbers: z.string().max(60).describe('Toto: the numbers on the ticket, such as "3 17 20 24 26 29", or 5 of them for system_roll. 4D: four digits, such as "0361"'),
  quantity: z.number().int().min(1).max(1000).default(1).describe("Toto: how many of this ticket. 4D: the stake in S$ or RM on each number bought"),
  method: z.string().max(80).default("own numbers").describe('Where the numbers came from: "own numbers", "Quick Pick", "dream numbers", the name of one of the member\'s methods, or the name of a method on the site'),
  changed_numbers: z.boolean().default(false).describe("True if the member changed the numbers the method gave"),
});
export async function addBet(t: string, a: z.infer<typeof NewBet>) {
  const g = info(a.game), bet = (g.kind === "4d" ? FOUR : TOTO)[a.bet];
  if (!bet || bet === "roll" && a.game !== "toto") throw new Tell(`${g.name} has no ${a.bet} bet here. Choose ${Object.keys(g.kind === "4d" ? FOUR : TOTO).filter((k) => a.game === "toto" || k !== "system_roll").join(", ")}.`);
  const numbers = g.kind === "4d" ? [a.numbers.trim()] : a.numbers.split(/[^0-9]+/).filter(Boolean).map((n) => String(+n));
  const plain = a.method.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), draw = await drawOn(a.game, a.draw_date);
  let from = ({ own: "own", ownnumbers: "own", myownnumbers: "own", quick: "quick", quickpick: "quick", dream: "dream", dreamnumbers: "dream" } as Record<string, string>)[plain], called = WITHOUT[from];
  if (!from) {
    const mine: Any[] = (await rpc(t, "agent_bets", {})).methods.filter((m: Any) => m.kind === g.kind), same = mine.filter((m) => m.name.toLowerCase() === a.method.trim().toLowerCase()), own = same.find((m) => !m.retired) ?? same.at(-1);
    const keys = own ? [] : Object.keys((await page(a.game)).next?.tickets ?? {}).filter((k) => /^[a-z0-9_]+$/.test(k) && !k.startsWith("challenger_")), key = findMethod(g.kind as Game, keys, a.method);
    if (!own && !key) throw new Tell(`There is no method called "${a.method}". The member's methods: ${mine.filter((m) => !m.retired).map((m) => m.name).join(", ") || "none"}. The site's: ${keys.map((k) => nameOf(g.kind, k)).join(", ")}. Or use "own numbers", "Quick Pick" or "dream numbers".`);
    [from, called] = own ? [`mine:${own.id}`, own.name] : [`site:${key}`, nameOf(g.kind, key!)];
  }
  const id = await rpc(t, "agent_add_bet", { p_game: a.game, p_draw: draw, p_date: a.draw_date, p_method: from, p_changed: a.changed_numbers, p_bet: bet, p_numbers: numbers, p_units: a.quantity });
  return { recorded: true, id, game: g.name, date: a.draw_date, bet: a.bet, numbers: numbers.join(" "), method: called, cost: cash(Prizes.cost(a.game, bet, numbers) * a.quantity, a.game), note: `This is only a record. No ticket was bought. The member sees it at ${LINK}.` };
}
export async function removeBet(t: string, a: { id: number }) {
  await rpc(t, "agent_remove_bet", { p_id: a.id });
  return { removed: true, id: a.id, note: "It's gone from the member's totals. If they keep a Google Sheet, it shows there as deleted after the next sync." };
}
