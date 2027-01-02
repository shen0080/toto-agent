// The connector (MCP server) that lets a member's own AI agent use this site: https://mcp.tiobehpio.com/member, passed on by cloudflare/mcp.js.
// Members only (Jerry, 30 December 2026): every request needs the token of an agent that a member has allowed (member.ts).
import { createMcpHandler, McpServer } from "npm:@modelcontextprotocol/server@2.6.0";
import { z } from "npm:zod@4.6.7";
import { addBet, bets, NewBet, removeBet } from "./bets.ts";
import type { Draw, Draw4D, Lotto, TotoDraw } from "./data.ts";
import { abroad, draws, GAMES, type GameId, IDS, info, odds, page, Prizes } from "./games.ts";
import { dream, reading, revisions, SECTION, topic, topics, trained } from "./more.ts";
import { FourDMethod, metadata, mine, rename, RESOURCE, retire, save4D, saveToto, Tell, token, TotoMethod } from "./member.ts";
import { findMethod, type Game, nameOf } from "./names.ts";
import { bazi, gut, lockGut, removeBazi, saveBazi } from "./self.ts";
import { bets4D, FIXED, totoCost, totoGroups } from "./rules.ts";

const ABOUT = `TOTO Prediction (https://tiobehpio.com) is a public experiment that saves picks for Singapore TOTO and 4D and six Malaysian games before each draw and scores them afterwards. It is not connected to Singapore Pools or any other operator.
When you share a prediction, also share its odds note. Never call a pick likely or guaranteed to win. For adults 18 and over; the Malaysian games are for people aged 21 and over, and not for Muslims. S$ and RM are never added together. This connector can't buy tickets.`;
const MEMBER = ABOUT + "\nThe person is logged in as a member. Before you save, change, retire, record or remove anything, tell them exactly what and ask them to confirm. Some functions work only if the member chose to allow them; if one is refused, tell them where to switch it on and don't press them. Bets are only a record of what they placed themselves: never suggest betting more to win money back.";

const game = z.enum(["toto", "4d"]).describe("Which game: toto or 4d, both Singapore's");
const anyGame = z.enum(IDS).describe("Which game: " + IDS.map((k) => `${k} = ${GAMES[k].name}`).join(", "));
const drawNo = z.number().int().positive().describe("Draw number. A Malaysian draw is named by its date, such as 20261229");
const say = (body: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(body) }] });

/** Draws are at 6:30pm Singapore time or later, so after that the saved pick is no longer for a coming draw. */
const passed = (date: string, now = Date.now()) => now >= Date.parse(`${date}T18:30:00+08:00`);
const pickMethod = (g: Game, keys: string[], asked: string) => {
  const key = findMethod(g, keys, asked);
  if (!key) throw new Tell(`There is no method called "${asked.slice(0, 60)}". Methods: ${keys.map((k) => nameOf(g, k)).join(", ")}.`);
  return key;
};
function findDraw<T extends Draw>(all: T[], draw?: number): T {
  const found = draw === undefined ? all.at(-1) : all.find((d) => d.draw === draw);
  if (!found) throw new Tell(`Draw ${draw} isn't in our records. We hold draws ${all[0].draw} to ${all.at(-1)!.draw}, and a few may be missing.`);
  return found;
}
const show = (d: Draw) => { const { current_rules: _, ...rest } = d as TotoDraw; return rest; };

export async function results(a: { game: GameId; draw?: number; date?: string; count?: number }) {
  const all = await draws(a.game), { name, by, currency } = info(a.game), head = { game: name, ...(abroad(a.game) ? { currency } : {}) };
  if (a.draw !== undefined) return { ...head, draws: [show(findDraw(all, a.draw))] };
  if (a.date) {
    const on = all.filter((d) => d.date === a.date);
    if (!on.length) throw new Tell(`We have no ${name} draw on ${a.date}. The latest is draw ${all.at(-1)!.draw} on ${all.at(-1)!.date}.`);
    return { ...head, draws: on.map(show) };
  }
  return { ...head, draws: all.slice(-(a.count ?? 1)).reverse().map(show), note: `Newest first. A new result appears here a few hours after the draw. Check ${by} before you claim a prize.` };
}

export async function prediction(a: { game: GameId; method?: string; size?: number }) {
  const g = info(a.game), next = (await page(a.game)).next, size = a.size ?? 6;
  if (!next) throw new Tell("The next pick isn't saved yet. It comes after the latest result is scored.");
  if (g.kind === "4d" && size !== 6) throw new Tell("Size is only for TOTO. A 4D pick is one four-digit number.");
  if (abroad(a.game) && size !== 6) throw new Tell("Picks for System bets come for Singapore TOTO only. For this game, ask for the six-number pick.");
  const keys = Object.keys(next.tickets);
  const pick = (k: string) => size > 6 ? next.lists?.[k]?.slice(0, size).sort((x: number, y: number) => x - y) : next.tickets[k];
  const chosen = a.method === "all" ? keys : [pickMethod(g.kind, keys, a.method ?? "agent")];
  const picks = chosen.flatMap((k) => pick(k) ? [{ method: nameOf(g.kind, k), pick: pick(k) }] : []);
  if (!picks.length) throw new Tell(`There are no ${size}-number picks for this draw.`);
  const over = passed(next.date);
  return {
    game: g.name, draw: next.draw, date: next.date, saved_at: next.locked_at,
    status: over ? "This draw has already closed. The pick for the draw after it isn't saved yet." : "Saved before the draw",
    picks, ...(size > 6 ? { bet: `System ${size}, S$${totoCost(Array(size).fill(0))}` } : {}),
    odds: odds(a.game), ...(size > 6 ? { size_note: "A bigger bet wins more often because it costs more. It isn't better value." } : {}),
  };
}

export async function record(a: { game: GameId; method?: string }) {
  const g = info(a.game), d = await page(a.game), r = d.replay, four = g.kind === "4d";
  // deno-lint-ignore no-explicit-any
  const past: Record<string, any> = four ? Object.fromEntries(Object.entries<any>(r.bets.big.methods).map(([k, m]) => [k, { wins: m.wins, net: m.prizes - m.spent, wins_expected_by_luck: m.expected }]))
    // deno-lint-ignore no-explicit-any
    : abroad(a.game) ? Object.fromEntries(Object.entries<any>(r.methods).map(([k, m]) => [k, { wins: m.wins, net: m.prizes - m.spent }])) : Object.fromEntries(r.methods.map((m: any) => [m.method, { wins: m.wins, net: m.net }]));
  // deno-lint-ignore no-explicit-any
  const live: Record<string, any> = four ? d.live.big : d.live, real = Object.fromEntries(Object.entries(live).map(([k, m]) => [k, "net" in m ? m : { draws: m.draws, wins: m.wins, net: m.prizes - m.spent }]));
  const keys = [...new Set([...Object.keys(past), ...Object.keys(real)])];
  const chosen = a.method ? [pickMethod(g.kind, keys, a.method)] : keys, stake = `${g.currency === "RM" ? "RM" : "S$"}${g.cost}`;
  return {
    game: g.name,
    past_test: { draws: r.draws, first_draw: r.first ?? r.first_date, last_draw: r.last ?? r.last_date, ...(four ? {} : { wins_expected_by_luck: r.expected, usual_range_by_luck: [r.low, r.high] }) },
    methods: chosen.map((k) => ({ method: nameOf(g.kind, k), past_test: past[k] ?? null, real_draws: real[k] ?? null })),
    how_to_read: `Net is prize money minus stakes in ${g.currency}, for ${four ? `a ${stake} Big bet a draw; a win is any prize` : `one ${stake} ticket a draw; a win is 3 or more matches`}. Past test: picks replayed on old draws. Real draws: picks saved before the draw.`,
    odds: odds(a.game),
  };
}

export async function check(a: { game: GameId; numbers: string; draw?: number }) {
  const g = info(a.game), my = abroad(a.game), claim = `Check ${g.by} before you claim a prize.`;
  if (g.kind === "4d") {
    const number = a.numbers.trim();
    if (!/^\d{4}$/.test(number)) throw new Tell('A 4D number is four digits, such as "0361".');
    const d = findDraw(await draws(a.game) as Draw4D[], a.draw), b = bets4D(number, d), names = ["first prize", "second prize", "third prize", "starter", "consolation"];
    const list = (h: number[]) => names.filter((_, i) => h[i]), pays = (bet: string) => ({ cost: Prizes.cost(a.game, bet, [number]), prize: Prizes.fourD(number, bet, d, true).prize });
    return { game: g.name, number, draw: d.draw, date: d.date, exact_match: list(b.exact), any_order_match: list(b.any_order), bets: my ? { big: pays("big"), small: pays("small"), any_order_big: { called: g.any, ...pays("ibet") }, system_big: pays("system") } : b.bets, note: `Cost and prize in ${g.currency}, at today's prize rules, for ${g.currency}1 on the number. ${claim}` };
  }
  const n = a.numbers.split(/[^0-9]+/).filter(Boolean).map(Number), balls = g.balls!;
  if (n.length < 6 || n.length > 12 || new Set(n).size !== n.length || n.some((x) => x < 1 || x > balls)) throw new Tell(`${g.name} needs 6 to 12 different numbers from 1 to ${balls}, such as "3 17 20 24 26 29".`);
  n.sort((x, y) => x - y);
  if (my) {
    const d = findDraw(await draws(a.game) as Lotto[], a.draw), s = Prizes.score({ game: a.game, numbers: n, bet: String(n.length), units: 1 }, d);
    return { game: g.name, numbers: n, draw: d.draw, date: d.date, winning_numbers: d.win, ...(d.bonus ? { bonus_number: d.bonus, bonus_matched: s.extra } : {}), matched: n.filter((x) => d.win.includes(x)), cost: `RM${Prizes.cost(a.game, n.length, n)}`,
      prize: s.prize === null ? "A jackpot whose amount we don't have; see the operator" : `RM${s.prize}`, result: s.prize === 0 ? "This bet won nothing." : "This bet won.", note: `At today's prize rules, which may differ from those of an old draw. ${claim}` };
  }
  const d = findDraw(await draws("toto") as TotoDraw[], a.draw), matched = n.filter((x) => d.win.includes(x));
  const base = { game: g.name, numbers: n, draw: d.draw, date: d.date, winning_numbers: d.win, additional_number: d.additional, matched, additional_matched: n.includes(d.additional) };
  if (!d.current_rules) return { ...base, note: "This draw was played under older TOTO rules, so we show the matches only." };
  const groups = Object.entries(totoGroups(n, d.win, d.additional)).map(([k, shares]) => ({ group: +k, shares, each: FIXED[+k] ? `S$${FIXED[+k]}` : "changes every draw; see Singapore Pools" }));
  return { ...base, cost: `S$${totoCost(n)}`, prizes: groups, result: groups.length ? "This bet won." : "This bet won nothing.", note: claim };
}

function build(member: string) {
  const server = new McpServer({ name: "toto-prediction", title: "TOTO Prediction", version: "2.1.0", websiteUrl: "https://tiobehpio.com" }, { instructions: MEMBER });
  const add = <S extends z.ZodObject>(name: string, title: string, description: string, inputSchema: S, run: (a: z.infer<S>) => unknown, writes: false | "adds" | "changes" = false) =>
    // deno-lint-ignore no-explicit-any
    server.registerTool(name, { title, description, inputSchema, annotations: { title, readOnlyHint: !writes, destructiveHint: writes === "changes", idempotentHint: !writes, openWorldHint: false } } as any, async (a: any) => {
      try { return say(await run(a)); } catch (e) {
        if (!(e instanceof Tell)) console.error(e instanceof Error ? e.message : "error");
        return { ...say({ error: e instanceof Tell || String(e).includes("can't be read") ? (e as Error).message : "Something went wrong. Please try again." }), isError: true };
      }
    });
  add("get_results", "Get results", "Winning numbers of Singapore TOTO and 4D and six Malaysian games: the latest by default, or by draw number, by date, or the last few draws.",
    z.object({ game: anyGame, draw: drawNo.optional(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Draw date, YYYY-MM-DD"), count: z.number().int().min(1).max(20).optional().describe("How many recent draws, 1 to 20") }), results);
  add("get_prediction", "Get prediction", "This site's saved pick for the next draw of any game, with its honest odds. Always pass the odds on to the person.",
    z.object({ game: anyGame, method: z.string().max(80).optional().describe('A method\'s name, such as "I Ching", or "all" for every method. Default: the agent\'s own pick'), size: z.number().int().min(6).max(12).optional().describe("Singapore TOTO only: how many numbers, 6, or 7 to 12 for a System bet") }), prediction);
  add("get_track_record", "Get track record", "How each prediction method has done on past and real draws, compared with luck. Money is simulated.",
    z.object({ game: anyGame, method: z.string().max(80).optional().describe("One method's name. Default: every method") }), record);
  add("check_numbers", "Check my numbers", "What a set of numbers matched and won in a draw that has already happened.",
    z.object({ game: anyGame, numbers: z.string().max(80).describe('TOTO: 6 to 12 numbers, such as "3 17 20 24 26 29". 4D: four digits, such as "0361"'), draw: drawNo.optional().describe("Draw number. Default: the latest draw") }), check);
  add("decipher_dream", "Dream numbers", "Turns a described dream into six TOTO numbers or one 4D number for Singapore, with the old dream-book meanings. The dream isn't saved.",
    z.object({ game, dream: z.string().min(1).max(5000).describe("The dream in the person's own words, in English or Chinese") }), dream);
  add("get_reading", "Reading behind the pick", "The Hetu, Luoshu and I Ching reading behind the agent's Singapore TOTO pick, and whether such readings help.", z.object({}), reading);
  add("get_training", "Hourly training", "What the agent's hourly training tried in its last run and overall, on real past draws against made-up ones.", z.object({ game: anyGame }), trained);
  add("get_revisions", "Agent revisions", "Which version of the agent is in charge, which challengers are on trial, and what changed after recent draws.", z.object({ game: anyGame }), revisions);
  add("list_forum_topics", "Forum topics", "The newest topics in the site's public forum, 20 at a time. Read only: agents can't post.", z.object({ section: z.enum(SECTION).optional().describe("Default: every section"), before: z.string().datetime({ offset: true }).optional().describe("Only topics last posted in before this time, for the next page") }), topics);
  add("read_forum_topic", "Read a forum topic", "The posts of one forum topic, up to 50 at a time.", z.object({ topic: z.number().int().positive().describe("The topic's number from list_forum_topics"), after: z.number().int().min(0).optional().describe("Only posts after this post number, for the next page") }), topic);
  add("my_methods", "My methods", "The member's own TOTO or 4D methods: settings, record and numbers for the next draw, in Singapore and in the Malaysian games.", z.object({ game }), (a) => mine(member, a));
  add("save_toto_method", "Save a TOTO method", "Saves a new TOTO method to the member's account, up to 3 at a time. It can't be edited afterwards. Confirm the settings with the member first.", TotoMethod, (a) => saveToto(member, a), "adds");
  add("save_4d_method", "Save a 4D method", "Saves a new 4D method to the member's account, up to 3 at a time. It can't be edited afterwards. Confirm the settings with the member first.", FourDMethod, (a) => save4D(member, a), "adds");
  const id = z.number().int().positive(), ONLY = "Works only if the member allowed it.", retires = z.boolean().default(false).describe("True once the member agreed to retire the methods that use the saved 八字");
  add("rename_method", "Rename a method", `Gives one of the member's methods a new name. ${ONLY}`, z.object({ game, id: id.describe("The method's id from my_methods"), new_name: z.string().min(3).max(40) }), (a) => rename(member, a), "changes");
  add("retire_method", "Retire a method", `Stops one of the member's methods for good and frees its place, from 24 hours after it was saved. It can't be undone, so confirm first. ${ONLY}`, z.object({ game, id: id.describe("The method's id from my_methods"), name: z.string().max(40).describe("Its exact name, as a check") }), (a) => retire(member, a), "changes");
  add("my_bets", "My bets", `The bets the member recorded, with what they spent, won and their return (ROI), by game and by method. ${ONLY}`, z.object({ game: anyGame.optional().describe("One game only. Default: all"), count: z.number().int().min(1).max(100).optional().describe("How many of the newest bets to list, 1 to 100. Default 20") }), (a) => bets(member, a));
  add("add_bet", "Record a bet", `Adds a bet the member really placed to their private record. It doesn't buy a ticket. Confirm the details first. ${ONLY}`, NewBet, (a) => addBet(member, a), "adds");
  add("remove_bet", "Remove a bet", `Takes one bet out of the member's record. Confirm first. ${ONLY}`, z.object({ id: id.describe("The bet's id from my_bets") }), (a) => removeBet(member, a), "changes");
  add("my_gut_feeling", "Gut feeling test", `The gut feeling test: the next draw, the numbers the member locked in and how they compare with luck. ${ONLY}`, z.object({}), () => gut(member));
  add("lock_gut_numbers", "Lock gut feeling numbers", `Locks the six numbers the member senses for the next Singapore TOTO draw. They must come from the member, and can't be changed afterwards. ${ONLY}`, z.object({ numbers: z.array(z.number().int().min(1).max(49)).length(6).describe("Six different numbers from 1 to 49") }), (a) => lockGut(member, a), "adds");
  add("my_bazi", "My 八字", `The member's own 八字 (Four Pillars) and the element it favours for the next draws. ${ONLY}`, z.object({}), () => bazi(member));
  add("save_bazi", "Save my 八字", `Works out the member's 八字 from their birth date and time and saves the pillars, not the date. Replaces a saved one. ${ONLY}`,
    z.object({ birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Date of birth, YYYY-MM-DD, in Singapore time"), birth_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().describe("Time of birth, 24-hour HH:MM. Leave out if not known"), sex: z.enum(["male", "female"]).optional().describe("Only for the ten-year pillars (大运). Leave out to go without them"), retire_methods: retires }), (a) => saveBazi(member, a), "changes");
  add("remove_bazi", "Remove my 八字", `Removes the member's saved 八字. Confirm first. ${ONLY}`, z.object({ retire_methods: retires }), (a) => removeBazi(member, a), "changes");
  return server;
}

// Many people's agents call from the same company address, so the limit is generous. It is kept in memory only.
const calls = new Map<string, number[]>();
export function tooMany(who: string, now = Date.now()): boolean {
  if (calls.size > 5000) calls.clear();
  const recent = (calls.get(who) ?? []).filter((t) => now - t < 60_000);
  if (recent.length < 240) recent.push(now);
  else { calls.set(who, recent); return true; }
  calls.set(who, recent);
  return false;
}

/** What a person, or an agent sent here by one, reads when they open the address. It describes the service and gives no orders: agents rightly distrust a page that tells them what to do. */
const PAGE = `TOTO Prediction connector

What it is: this address links a member's own AI agent to https://tiobehpio.com, a free, independent experiment in predicting Singapore and Malaysian lottery draws. It is a remote MCP server (streamable HTTP, OAuth login).

Who decides: the member. Nothing is connected until they log in on tiobehpio.com and press Allow there. The agent doesn't need their password or login code.

What a connected agent can do:
- Read results, saved picks, track records and the public forum.
- See the member's email address, methods and scores, and save new methods.
- Manage the member's methods, take the gut feeling test, and see or change their recorded bets or 八字 (birth chart), each only if the member ticks its box.

What it can't do: buy tickets, post in the forum, or change or delete the account.

How to stop: the member can disconnect the agent at any time at https://tiobehpio.com/connect.html

Draws are random, and no method here has beaten random picks. For adults 18 and over. Not connected to Singapore Pools.

About the connector: https://tiobehpio.com/connect.html
Privacy: https://tiobehpio.com/privacy.html
Questions: support@tiobehpio.com
`;

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "*", "Access-Control-Expose-Headers": "*" };
export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const { pathname } = new URL(req.url);
  if (pathname.endsWith("/member/metadata")) return Response.json(metadata(), { headers: CORS });
  // The first address, without a login, was closed on 30 December 2026.
  if (!pathname.includes("/member")) return Response.json({ error: `This address is closed. Members' agents now connect at ${RESOURCE}, once the member has logged in and pressed Allow. About the connector: https://tiobehpio.com/connect.html` }, { status: 410, headers: CORS });
  if (req.method === "GET" && !(req.headers.get("accept") ?? "").includes("text/event-stream")) {
    return new Response(PAGE, { headers: { ...CORS, "Content-Type": "text/plain; charset=utf-8" } });
  }
  const caller = req.headers.get("x-mcp-caller") || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(); // the first is set by cloudflare/mcp.js
  if (tooMany(caller.slice(0, 64))) return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429, headers: { ...CORS, "Retry-After": "60" } });
  if (Number(req.headers.get("content-length") ?? 0) > 100_000) return Response.json({ error: "Request too large." }, { status: 413, headers: CORS });
  const member = await token(req);
  if (!member) return Response.json({ error: "Please log in." }, { status: 401, headers: { ...CORS, "WWW-Authenticate": `Bearer resource_metadata="${RESOURCE.replace("/member", "/.well-known/oauth-protected-resource/member")}", scope="email"${req.headers.has("authorization") ? ', error="invalid_token"' : ""}` } });
  const res = await createMcpHandler(() => build(member)).fetch(req), headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

if (import.meta.main) Deno.serve(handle);
