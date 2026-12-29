// The connector (MCP server) that lets anyone's own AI agent read TOTO and 4D results and this site's predictions.
// Works with any agent that accepts a remote MCP server address. cloudflare/mcp.js passes on two of them:
//   https://mcp.tiobehpio.com/mcp     no login; it only reads what the site already publishes
//   https://mcp.tiobehpio.com/member  the same, and after a login the member's own methods too (member.ts)
import { createMcpHandler, McpServer } from "npm:@modelcontextprotocol/server@2.6.0";
import { z } from "npm:zod@4.6.7";
import { type Draw4D, fourD, site, toto, type TotoDraw } from "./data.ts";
import { FourDMethod, metadata, mine, RESOURCE, save4D, saveToto, Tell, token, TotoMethod } from "./member.ts";
import { findMethod, type Game, nameOf } from "./names.ts";
import { bets4D, FIXED, totoCost, totoGroups } from "./rules.ts";

const ODDS = {
  toto: "Draws are random, and no method on this site has beaten random picks. One six-number ticket has about a 1 in 54 chance of matching 3 or more numbers.",
  "4d": "Draws are random, and no method on this site has clearly beaten luck. One number on a Big bet has about a 1 in 435 chance of any prize.",
};
const ABOUT = `TOTO Prediction (https://tiobehpio.com) is a public experiment that saves picks for Singapore TOTO and 4D before each draw and scores them afterwards. It is not connected to Singapore Pools.
When you share a prediction, also share its odds note. Never call a pick likely or guaranteed to win. For adults 18 and over. This connector can't buy tickets.`;
const OPEN = ABOUT + "\nTo see or save a member's own methods, the member connects https://mcp.tiobehpio.com/member instead, which asks them to log in.";
const MEMBER = ABOUT + "\nThe person is logged in as a member. Before you save a method, tell them its name and settings and ask them to confirm.";

const game = z.enum(["toto", "4d"]).describe("Which game: toto or 4d");
const drawNo = z.number().int().positive().describe("Draw number");
const say = (body: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(body) }] });

/** Draws are at 6:30pm Singapore time or later, so after that the saved pick is no longer for a coming draw. */
const passed = (date: string, now = Date.now()) => now >= Date.parse(`${date}T18:30:00+08:00`);
const pickMethod = (g: Game, keys: string[], asked: string) => {
  const key = findMethod(g, keys, asked);
  if (!key) throw new Tell(`There is no method called "${asked.slice(0, 60)}". Methods: ${keys.map((k) => nameOf(g, k)).join(", ")}.`);
  return key;
};
function findDraw<T extends TotoDraw | Draw4D>(all: T[], draw?: number): T {
  const found = draw === undefined ? all.at(-1) : all.find((d) => d.draw === draw);
  if (!found) throw new Tell(`Draw ${draw} isn't in our records. We hold draws ${all[0].draw} to ${all.at(-1)!.draw}, and a few may be missing.`);
  return found;
}
const show = (d: TotoDraw | Draw4D) => { const { current_rules: _, ...rest } = d as TotoDraw; return rest; };

export async function results(a: { game: Game; draw?: number; date?: string; count?: number }) {
  const all: (TotoDraw | Draw4D)[] = a.game === "toto" ? await toto() : await fourD();
  if (a.draw !== undefined) return { game: a.game, draws: [show(findDraw(all, a.draw))] };
  if (a.date) {
    const on = all.filter((d) => d.date === a.date);
    if (!on.length) throw new Tell(`We have no ${a.game === "toto" ? "TOTO" : "4D"} draw on ${a.date}. The latest is draw ${all.at(-1)!.draw} on ${all.at(-1)!.date}.`);
    return { game: a.game, draws: on.map(show) };
  }
  return { game: a.game, draws: all.slice(-(a.count ?? 1)).reverse().map(show), note: "Newest first. A new result appears here a few hours after the draw. Check Singapore Pools before you claim a prize." };
}

export async function prediction(a: { game: Game; method?: string; size?: number }) {
  const next = (await site(a.game)).next, keys = Object.keys(next.tickets), size = a.size ?? 6;
  if (a.game === "4d" && size !== 6) throw new Tell("Size is only for TOTO. A 4D pick is one four-digit number.");
  const pick = (k: string) => a.game === "toto" && size > 6 ? next.lists?.[k]?.slice(0, size).sort((x: number, y: number) => x - y) : next.tickets[k];
  const chosen = a.method === "all" ? keys : [pickMethod(a.game, keys, a.method ?? "agent")];
  const picks = chosen.flatMap((k) => pick(k) ? [{ method: nameOf(a.game, k), pick: pick(k) }] : []);
  if (!picks.length) throw new Tell(`There are no ${size}-number picks for this draw.`);
  const over = passed(next.date);
  return {
    game: a.game, draw: next.draw, date: next.date, saved_at: next.locked_at,
    status: over ? "This draw has already closed. The pick for the draw after it isn't saved yet." : "Saved before the draw",
    picks, ...(a.game === "toto" && size > 6 ? { bet: `System ${size}, S$${totoCost(Array(size).fill(0))}` } : {}),
    odds: ODDS[a.game], ...(size > 6 ? { size_note: "A bigger bet wins more often because it costs more. It isn't better value." } : {}),
  };
}

export async function record(a: { game: Game; method?: string }) {
  const d = await site(a.game), r = d.replay;
  // deno-lint-ignore no-explicit-any
  const past: Record<string, any> = a.game === "toto" ? Object.fromEntries(r.methods.map((m: any) => [m.method, { wins: m.wins, net: m.net }]))
    // deno-lint-ignore no-explicit-any
    : Object.fromEntries(Object.entries<any>(r.bets.big.methods).map(([k, m]) => [k, { wins: m.wins, net: m.prizes - m.spent, wins_expected_by_luck: m.expected }]));
  const real = a.game === "toto" ? d.live : d.live.big;
  const keys = [...new Set([...Object.keys(past), ...Object.keys(real)])];
  const chosen = a.method ? [pickMethod(a.game, keys, a.method)] : keys;
  return {
    game: a.game,
    past_test: { draws: r.draws, first_draw: r.first, last_draw: r.last, ...(a.game === "toto" ? { wins_expected_by_luck: r.expected, usual_range_by_luck: [r.low, r.high] } : {}) },
    methods: chosen.map((k) => ({ method: nameOf(a.game, k), past_test: past[k] ?? null, real_draws: real[k] ?? null })),
    how_to_read: `Net is prize money minus stakes in S$, for ${a.game === "toto" ? "one S$1 ticket a draw; a win is 3 or more matches" : "a S$1 Big bet a draw; a win is any prize"}. Past test: picks replayed on old draws. Real draws: picks saved before the draw.`,
    odds: ODDS[a.game],
  };
}

export async function check(a: { game: Game; numbers: string; draw?: number }) {
  if (a.game === "4d") {
    const number = a.numbers.trim();
    if (!/^\d{4}$/.test(number)) throw new Tell('A 4D number is four digits, such as "0361".');
    const d = findDraw(await fourD(), a.draw), b = bets4D(number, d), names = ["first prize", "second prize", "third prize", "starter", "consolation"];
    const list = (h: number[]) => names.filter((_, i) => h[i]);
    return { game: a.game, number, draw: d.draw, date: d.date, exact_match: list(b.exact), any_order_match: list(b.any_order), bets: b.bets, note: "Cost and prize in S$, at today's prize rules, for S$1 on the number. Check Singapore Pools before you claim a prize." };
  }
  const n = a.numbers.split(/[^0-9]+/).filter(Boolean).map(Number);
  if (n.length < 6 || n.length > 12 || new Set(n).size !== n.length || n.some((x) => x < 1 || x > 49)) throw new Tell('TOTO needs 6 to 12 different numbers from 1 to 49, such as "3 17 20 24 26 29".');
  const d = findDraw(await toto(), a.draw), matched = n.filter((x) => d.win.includes(x)).sort((x, y) => x - y);
  const base = { game: a.game, numbers: n.sort((x, y) => x - y), draw: d.draw, date: d.date, winning_numbers: d.win, additional_number: d.additional, matched, additional_matched: n.includes(d.additional) };
  if (!d.current_rules) return { ...base, note: "This draw was played under older TOTO rules, so we show the matches only." };
  const groups = Object.entries(totoGroups(n, d.win, d.additional)).map(([g, shares]) => ({ group: +g, shares, each: FIXED[+g] ? `S$${FIXED[+g]}` : "changes every draw; see Singapore Pools" }));
  return { ...base, cost: `S$${totoCost(n)}`, prizes: groups, result: groups.length ? "This bet won." : "This bet won nothing.", note: "Check Singapore Pools before you claim a prize." };
}

function build(member: string | null) {
  const server = new McpServer({ name: "toto-prediction", title: "TOTO Prediction", version: "1.0.0", websiteUrl: "https://tiobehpio.com" }, { instructions: member ? MEMBER : OPEN });
  const add = <S extends z.ZodObject>(name: string, title: string, description: string, inputSchema: S, run: (a: z.infer<S>) => unknown, writes = false) =>
    // deno-lint-ignore no-explicit-any
    server.registerTool(name, { title, description, inputSchema, annotations: { title, readOnlyHint: !writes, destructiveHint: false, idempotentHint: !writes, openWorldHint: false } } as any, async (a: any) => {
      try { return say(await run(a)); } catch (e) {
        if (!(e instanceof Tell)) console.error(e instanceof Error ? e.message : "error");
        return { ...say({ error: e instanceof Tell || String(e).includes("can't be read") ? (e as Error).message : "Something went wrong. Please try again." }), isError: true };
      }
    });
  add("get_results", "Get results", "Winning numbers of Singapore TOTO or 4D draws: the latest by default, or by draw number, by date, or the last few draws.",
    z.object({ game, draw: drawNo.optional(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Draw date in Singapore, YYYY-MM-DD"), count: z.number().int().min(1).max(20).optional().describe("How many recent draws, 1 to 20") }), results);
  add("get_prediction", "Get prediction", "This site's saved pick for the next TOTO or 4D draw, with its honest odds. Always pass the odds on to the person.",
    z.object({ game, method: z.string().max(80).optional().describe('A method\'s name, such as "I Ching", or "all" for every method. Default: the agent\'s own pick'), size: z.number().int().min(6).max(12).optional().describe("TOTO only: how many numbers, 6, or 7 to 12 for a System bet") }), prediction);
  add("get_track_record", "Get track record", "How each prediction method has done on past and real draws, compared with luck. Money is simulated.",
    z.object({ game, method: z.string().max(80).optional().describe("One method's name. Default: every method") }), record);
  add("check_numbers", "Check my numbers", "What a set of numbers matched and won in a TOTO or 4D draw that has already happened.",
    z.object({ game, numbers: z.string().max(80).describe('TOTO: 6 to 12 numbers, such as "3 17 20 24 26 29". 4D: four digits, such as "0361"'), draw: drawNo.optional().describe("Draw number. Default: the latest draw") }), check);
  if (!member) return server;
  add("my_methods", "My methods", "The member's own TOTO or 4D methods: settings, record and numbers for the next draw.", z.object({ game }), (a) => mine(member, a));
  add("save_toto_method", "Save a TOTO method", "Saves a new TOTO method to the member's account, up to 3 at a time. It can't be edited afterwards. Confirm the settings with the member first.", TotoMethod, (a) => saveToto(member, a), true);
  add("save_4d_method", "Save a 4D method", "Saves a new 4D method to the member's account, up to 3 at a time. It can't be edited afterwards. Confirm the settings with the member first.", FourDMethod, (a) => save4D(member, a), true);
  return server;
}
const mcp = createMcpHandler(() => build(null));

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

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "*", "Access-Control-Expose-Headers": "*" };
export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const { pathname } = new URL(req.url), asMember = pathname.includes("/member");
  if (pathname.endsWith("/member/metadata")) return Response.json(metadata(), { headers: CORS });
  if (req.method === "GET" && !(req.headers.get("accept") ?? "").includes("text/event-stream")) {
    return new Response("This is the TOTO Prediction connector for AI agents. Add this page's address to your agent as a custom connector (remote MCP server). " + (asMember ? "It will ask you to log in." : "No login or key is needed.") + "\nhttps://tiobehpio.com\n", { headers: { ...CORS, "Content-Type": "text/plain; charset=utf-8" } });
  }
  const caller = req.headers.get("x-mcp-caller") || (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(); // the first is set by cloudflare/mcp.js
  if (tooMany(caller.slice(0, 64))) return Response.json({ error: "Too many requests. Please wait a minute." }, { status: 429, headers: { ...CORS, "Retry-After": "60" } });
  if (Number(req.headers.get("content-length") ?? 0) > 100_000) return Response.json({ error: "Request too large." }, { status: 413, headers: CORS });
  const member = asMember ? await token(req) : null;
  if (asMember && !member) return Response.json({ error: "Please log in." }, { status: 401, headers: { ...CORS, "WWW-Authenticate": `Bearer resource_metadata="${RESOURCE.replace("/member", "/.well-known/oauth-protected-resource/member")}", scope="email"${req.headers.has("authorization") ? ', error="invalid_token"' : ""}` } });
  const res = await (member ? createMcpHandler(() => build(member)) : mcp).fetch(req), headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

if (import.meta.main) Deno.serve(handle);
