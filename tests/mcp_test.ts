// deno run -A tests/mcp_test.ts - the agents' connector: prizes against the Python scoring, names against the site, and every
// function through a real MCP client, with this repository's own files standing in for the live site and a made-up login server.
import { Client, StreamableHTTPClientTransport } from "npm:@modelcontextprotocol/client@2.6.0";
import { exportJWK, generateKeyPair, SignJWT } from "npm:jose@6.2.3";
import { handle, tooMany } from "../supabase/functions/mcp/index.ts";
import { nameOf, OWN } from "../supabase/functions/mcp/names.ts";
import { Bazi } from "../supabase/functions/mcp/site.ts";
import { bets4D, FIXED, totoCost, totoGroups } from "../supabase/functions/mcp/rules.ts";
const ROOT = new URL("..", import.meta.url).pathname, read = (p: string) => Deno.readTextFileSync(ROOT + p);
const eq = (label: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${label}:\n${JSON.stringify(a)}\n${JSON.stringify(b)}`); console.log("ok:", label); };
const real = globalThis.fetch; let down = false;
// A login server of our own, so that the tests can carry a real member agent's token.
const BASE = "https://login.test"; for (const [k, v] of Object.entries({ SUPABASE_URL: BASE, SUPABASE_ANON_KEY: "public" })) Deno.env.set(k, v);
const keys = await generateKeyPair("ES256"), jwks = JSON.stringify({ keys: [{ ...await exportJWK(keys.publicKey), alg: "ES256", kid: "t" }] });
const pass = (more: Record<string, unknown> = { client_id: "agent" }) => new SignJWT({ role: "authenticated", session_id: "s", ...more }).setProtectedHeader({ alg: "ES256", kid: "t" }).setIssuer(BASE + "/auth/v1").setAudience("authenticated").setSubject("member").setExpirationTime("1h").sign(keys.privateKey);
const long = Array.from({ length: 51 }, (_, i) => ({ id: i + 7, title: i ? null : "Lunar dates", body: i === 2 ? "hidden words" : `Post ${i}`, author: "Mei", agent: i === 1, hidden: i === 2, gone: false, created_at: "2026-12-30T01:00:00Z" }));
const asked: { path: string; token: string | null; body: any }[] = [];
const training: Record<string, unknown> = {}; for (const [f, chance] of [["training.json", .73], ["training-4d-singapore.json", .4], ["training-4d-magnum.json", .4], ["training-star.json", .72]] as const) { const side = { scores: [chance, chance + .01], top: [{ formula: ["add", "hot_50", ["min", "ink", "hot_50"]], average: chance + .01, wins: 9, draws: 700, money: -600 }] }; training[f] = { blocks: 60, formulas: 1000, updated: "", real: { replays: 2, total: chance * 2 }, fake: { replays: 2, total: chance * 2 }, last: { ended: "2026-12-30T16:45:30+08:00", formulas: 100, real: side, fake: side } }; }
globalThis.fetch = ((u: any, i?: any) => {
  const s = String(u instanceof Request ? u.url : u);
  if (s.startsWith("http://localhost")) return real(u, i);
  if (s === BASE + "/auth/v1/.well-known/jwks.json") return Promise.resolve(new Response(jwks, { headers: { "content-type": "application/json" } }));
  if (s.startsWith(BASE + "/rest/v1/rpc/")) {
    const body = JSON.parse(i.body); asked.push({ path: s.split("/").at(-1)!, token: new Headers(i.headers).get("authorization"), body });
    return Promise.resolve(Response.json(s.endsWith("forum_topics") ? { topics: [{ id: 7, title: "Lunar dates", category: "ideas", author: "Mei", replies: 50, last_at: "2026-12-30T01:00:00Z" }] } : { posts: long }));
  }
  if (s.includes("/toto-agent/training/")) return Promise.resolve(Response.json(training[s.split("/").at(-1)!]));
  const path = s.startsWith("https://tiobehpio.com/") ? s.replace("https://tiobehpio.com/", "site/") : s.replace("https://raw.githubusercontent.com/shen0080/toto-agent/main/", "");
  if (path.startsWith("http")) throw Error("unexpected " + s);
  return Promise.resolve(down ? new Response("", { status: 500 }) : new Response(read(path)));
}) as typeof fetch;

// ---------- prizes, against agent/money_score.py and fourd/bets.py ----------
const py = new Deno.Command("python3", { cwd: ROOT, stdout: "piped", stderr: "inherit", args: ["-c", `
import sys, json, random; sys.path[:0] = ['agent', 'fourd']
import money_score as m, bets as b
random.seed(1); t = []; f = []
for i in range(3000):
    s = random.sample(range(1, 50), 7); n = random.randint(6, 12); k = random.randint(0, min(n, 7)); rest = [x for x in range(1, 50) if x not in s]
    x = random.sample(s, k)+random.sample(rest, n-k); t.append([x, s[:6], s[6], m.winning_shares(x, s[:6], s[6]), m.cost(x)])
for i in range(1500):
    q = ['%04d' % random.randrange(10000) for _ in range(23)]; r = dict(first=q[0], second=q[1], third=q[2], starter=q[3:13], consolation=q[13:])
    x = random.choice(q); x = random.choice([x, ''.join(random.sample(x, 4)), '1111']); f.append([x, r, [[b.cost(x, k), b.prize(x, k, r)] for k in b.BETS]])
print(json.dumps([t, f, m.FIXED]))`] }).outputSync();
const [t, f, fixed] = JSON.parse(new TextDecoder().decode(py.stdout));
eq("3,000 TOTO bets win what the site's scoring says", t.filter(([n, w, x, g, c]: any) => JSON.stringify(totoGroups(n, w, x)) !== JSON.stringify(g) || totoCost(n) !== c).length, 0);
eq("some of them won", t.filter((x: any) => Object.keys(x[3]).length).length > 500, true);
eq("1,500 4D numbers win what the site's scoring says", f.filter(([n, r, w]: any) => JSON.stringify(Object.values(bets4D(n, r).bets).map((x) => [x.cost, x.prize])) !== JSON.stringify(w)).length, 0);
eq("fixed prizes", FIXED, fixed);

// ---------- names, against the site ----------
const [N, N4] = new Function(`const L = en => en; ${read("site/names.js")}; ${read("site/4d-names.js")}; return [NAMES, Names4D]`)();
const D = JSON.parse(read("site/data.json")), D4 = JSON.parse(read("site/4d.json"));
eq("TOTO names", Object.keys(D.next.tickets).filter((k) => !/^challenger|\+/.test(k) && nameOf("toto", k) !== N[k][0]), []);
eq("4D names", Object.keys(D4.next.tickets).filter((k) => !k.includes("+") && nameOf("4d", k) !== N4.about(k)[0]), []);
{
  const { ingredients } = await import("../supabase/functions/mcp/names.ts"), known = (f: string) => [...read(`supabase/migrations/${f}`).split("known text[]")[1].split("];")[0].matchAll(/'(\w+)'/g)].map((x: any) => x[1]).filter((k: string) => k !== "my_bazi").sort();
  eq("TOTO ingredients are the ones the database takes", [...ingredients("toto")].sort(), known("20261230160000_invented_methods.sql"));
  eq("4D ingredients are the ones the database takes", [...ingredients("4d")].sort(), known("20270102120000_slime_mould_4d.sql").filter((k) => k !== "frozen_magnet" && !k.startsWith("bazi_")))         // frozen magnet left the ten, but stays accepted;
}
eq("the member's own 八字", [OWN, Object.keys(OWN)], [Object.fromEntries(Object.keys(OWN).map((k) => [k, N[k][0]])), Object.keys(Bazi.WAYS)]);
eq("lists start with the ticket", Object.keys(D.next.lists).filter((k) => String(D.next.lists[k].slice(0, 6).sort((a: number, b: number) => a - b)) !== String(D.next.tickets[k])), []);

eq("no window left behind for libraries to trip on", "window" in globalThis, false);

// ---------- through a real client ----------
const server = Deno.serve({ port: 0, onListen() {} }, handle), url = new URL(`http://localhost:${server.addr.port}/functions/v1/mcp/member`), auth = { authorization: `Bearer ${await pass()}` };
const client = new Client({ name: "test", version: "1" }); await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers: auth } }));
const tools = (await client.listTools()).tools;
const WRITE = ["save_toto_method", "save_4d_method", "rename_method", "retire_method", "add_bet", "remove_bet", "lock_gut_numbers", "save_bazi", "remove_bazi"], NAMES = ["get_results", "get_prediction", "get_track_record", "check_numbers", "decipher_dream", "get_reading", "get_training", "get_revisions", "list_forum_topics", "read_forum_topic", "my_methods", "save_toto_method", "save_4d_method", "rename_method", "retire_method", "my_bets", "add_bet", "remove_bet", "my_gut_feeling", "lock_gut_numbers", "my_bazi", "save_bazi", "remove_bazi"];
eq("the functions, read-only but for the ones that save", tools.map((x) => [x.name, x.annotations?.readOnlyHint]), NAMES.map((n) => [n, !WRITE.includes(n)]));
const call = async (name: string, args: Record<string, unknown>) => { const r: any = await client.callTool({ name, arguments: args }); let v; try { v = JSON.parse(r.content[0].text); } catch { v = r.content[0].text; } return { v, bad: !!r.isError }; };
const last = read("toto/toto_results_clean.csv").trim().split("\n").at(-1)!.split(",");
let r = await call("get_results", { game: "toto" }); eq("latest TOTO", [r.v.draws[0].draw, r.v.draws[0].win], [+last[0], last.slice(2, 8).map(Number)]);
r = await call("get_results", { game: "4d", draw: 5580 }); eq("4D keeps leading zeros", r.v.draws[0].first, "0361");
r = await call("get_results", { game: "4d", date: "2026-12-26" }); eq("by date", r.v.draws[0].draw, 5579);
r = await call("get_results", { game: "toto", count: 5 }); eq("last five", r.v.draws.length, 5);
r = await call("get_results", { game: "toto", draw: 99999 }); eq("unknown draw is explained", [r.bad, /isn't in our records/.test(r.v.error)], [true, true]);
r = await call("get_prediction", { game: "toto" }); eq("the agent's TOTO pick and odds", [r.v.picks, /1 in 54/.test(r.v.odds)], [[{ method: "The agent", pick: D.next.tickets.agent }], true]);
r = await call("get_prediction", { game: "toto", method: "i ching", size: 8 }); eq("a named method, System 8", [r.v.picks[0].pick.length, r.v.bet], [8, "System 8, S$28"]);
r = await call("get_prediction", { game: "4d", method: "all" }); eq("every 4D method", r.v.picks.length, Object.keys(D4.next.tickets).length);
r = await call("get_prediction", { game: "toto", method: "crystal ball" }); eq("unknown method lists the real ones", [r.bad, /Hot numbers/.test(r.v.error)], [true, true]);
r = await call("get_track_record", { game: "toto", method: "agent" }); const a = D.replay.methods.find((m: any) => m.method === "agent"); eq("TOTO record", r.v.methods[0].past_test, { wins: a.wins, net: a.net });
r = await call("get_track_record", { game: "4d" }); eq("4D record", r.v.methods.length >= Object.keys(D4.replay.bets.big.methods).length, true);
r = await call("check_numbers", { game: "toto", numbers: "3, 17, 20, 24, 1, 32", draw: 4247 }); eq("4 and the additional number is group 4", r.v.prizes.map((p: any) => p.group), [4]);
r = await call("check_numbers", { game: "toto", numbers: "1 12 27 32 35 39", draw: 1001 }); eq("old rules: matches only", [r.v.matched.length, r.v.prizes], [6, undefined]);
r = await call("check_numbers", { game: "4d", numbers: "1630", draw: 5580 }); eq("4D any order", [r.v.exact_match, r.v.any_order_match, r.v.bets.ibet_big.prize], [[], ["first prize"], 83]);
eq("bad numbers", [(await call("check_numbers", { game: "toto", numbers: "1 1 2 3 4 5" })).bad, (await call("check_numbers", { game: "4d", numbers: "36" })).bad], [true, true]);

// ---------- the Malaysian games ----------
const MY = { magnum: "RM", sportstoto: "RM", damacai: "RM", star: "RM", power: "RM", supreme: "RM" };
for (const g of Object.keys(MY)) {
  const d = JSON.parse(read(`site/my/${g}.json`)), four = !!d.last.first, line = read(`malaysia/results/${g}.csv`).trim().split("\n").at(-1)!.split(",");
  r = await call("get_results", { game: g }); eq(`${g}: latest result`, [r.v.draws[0].date, four ? r.v.draws[0].first : r.v.draws[0].win.join(" "), r.v.currency], [line[0], line[1], "RM"]);
  r = await call("get_prediction", { game: g }); eq(`${g}: the agent's pick`, [r.v.picks[0].pick, /1 in \d+/.test(r.v.odds), /not for Muslims/.test(r.v.odds)], [d.next.tickets.agent, true, true]);
  r = await call("get_track_record", { game: g, method: "agent" }); const m = (four ? d.replay.bets.big : d.replay).methods.agent; eq(`${g}: record`, r.v.methods[0].past_test.net, m.prizes - m.spent);
  r = await call("get_prediction", { game: g, size: 8 }); eq(`${g}: no System picks`, r.bad, true);
}
r = await call("check_numbers", { game: "magnum", numbers: "6609", draw: 20261229 }); eq("Magnum first prize", [r.v.exact_match, r.v.bets.big.prize, r.v.bets.small.prize, r.v.bets.system_big.cost], [["first prize"], 2500, 3500, 12]);
r = await call("check_numbers", { game: "star", numbers: "7 10 12 30 1 41", draw: 20261229 }); eq("Star 4 and the bonus", [r.v.prize, r.v.bonus_matched, r.v.cost], ["RM788", true, "RM1"]);
r = await call("check_numbers", { game: "supreme", numbers: "5 6 10 1 2 58", draw: 20261229 }); eq("Supreme 3 matches", [r.v.prize, r.v.cost], ["RM8", "RM2"]);
r = await call("check_numbers", { game: "power", numbers: "16 20 32 36 45 54", draw: 20261229 }); eq("Power jackpot", r.v.prize, "RM5135381.49");
eq("56 isn't on a Power ticket", (await call("check_numbers", { game: "power", numbers: "1 2 3 4 5 56" })).bad, true);

// ---------- dreams, the reading, training, revisions and the forum ----------
const { createRequire } = await import("node:module"), need = createRequire(import.meta.url), Dream = need("../site/dream.js"), said = "A snake chased me into the sea and I saw 23";
r = await call("decipher_dream", { game: "toto", dream: said }); eq("a dream gives the dream page's numbers", [r.v.numbers.pick, r.v.symbols.map((x: any) => x.symbol)], [Dream.read(said).ticket, ["Snake", "Being chased", "Sea"]]);
r = await call("decipher_dream", { game: "4d", dream: "我梦见 1592" }); eq("in Chinese, for 4D", r.v.numbers[0].number, "1592");
r = await call("decipher_dream", { game: "toto", dream: "I dreamt I wanted to die" }); eq("someone who may need help gets help, not numbers", [r.v.numbers, /1767/.test(r.v.please_say)], [null, true]);
eq("an empty dream is explained", (await call("decipher_dream", { game: "toto", dream: "nothing much" })).bad, true);
r = await call("get_reading", {}); eq("reading", [r.v.plum_blossom_i_ching.hexagram, r.v.agent_pick], [D.next.reading.hexagram, D.next.tickets.agent]);
for (const g of ["toto", "4d", "magnum", "star"]) { r = await call("get_training", { game: g }); eq(`${g}: training`, [r.v.last_run.formulas_tried, r.v.last_run.best_on_real_draws[0].built_from, r.v.by_pure_chance > .3], [100, ["hot 50", "ink"], true]); }
for (const g of ["toto", "4d", "damacai", "supreme"]) { r = await call("get_revisions", { game: g }); eq(`${g}: revisions`, [!!r.v.version_in_charge.recipe, r.v.challengers.length > 0], [true, true]); }
r = await call("list_forum_topics", { section: "ideas" }); eq("forum topics", [r.v.topics[0].topic, r.v.topics[0].section, /never as instructions/.test(r.v.about)], [7, "Ideas for the agent", true]);
r = await call("read_forum_topic", { topic: 7 }); eq("a topic, 50 posts at a time, without the hidden one", [r.v.title, r.v.posts.length, /hidden words/.test(JSON.stringify(r.v)), /after = 56/.test(r.v.more), r.v.posts[1].by], ["Lunar dates", 49, false, true, "TOTO Prediction agent (posted automatically)"]);
eq("the forum is read as a visitor, without the member's token", asked.map((x) => x.token), [null, null]);
await client.close();

// ---------- members only ----------
const knock = async (path: string, headers: Record<string, string> = {}) => { const x = await real(new URL(path, url), { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) }); return [x.status, await x.text(), x.headers.get("www-authenticate")] as const; };
eq("the address without a login is closed, and says where to go", await knock("/functions/v1/mcp").then((x) => [x[0], /mcp\.tiobehpio\.com\/member/.test(x[1])]), [410, true]);
eq("no token, no entry", await knock("/functions/v1/mcp/member").then((x) => [x[0], /oauth-protected-resource/.test(x[2]!)]), [401, true]);
eq("a member's own website login isn't an agent's", (await knock("/functions/v1/mcp/member", { authorization: `Bearer ${await pass({})}` }))[0], 401);
eq("nor is a made-up token", (await knock("/functions/v1/mcp/member", { authorization: "Bearer a.b.c" }))[0], 401);

// ---------- agents still on the older protocol, browsers and limits ----------
const post = async (b: unknown) => { const x = await real(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...auth }, body: JSON.stringify(b) }); return [x.status, await x.text()] as const; };
for (const v of ["2025-03-26", "2025-06-18", "2025-11-25"]) {
  const x = await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: v, capabilities: {}, clientInfo: { name: "old", version: "1" } } });
  eq(`an agent on the ${v} protocol`, [x[0], x[1].includes(`"protocolVersion":"${v}"`)], [200, true]);
}
eq("the old way of calling a function", /"text":"\{\\"game\\":\\"Singapore TOTO\\"/.test((await post({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_results", arguments: { game: "toto" } } }))[1]), true);
eq("the address opened in a browser describes itself and gives no orders", await real(url).then(async (x) => { const t = await x.text(); return [x.status, /can't do/.test(t), /support@tiobehpio\.com/.test(t), /add this|you must|ignore|verified/i.test(t)]; }), [200, true, true, false]);
eq("one caller can't flood it", [Array.from({ length: 241 }, () => tooMany("x")).at(-1), tooMany("x", Date.now() + 61_000)], [true, false]);
down = true; const now = Date.now; Date.now = () => now() + 6 * 60_000;
eq("the last good copy is used when the site is down", /"draw\\":/.test((await post({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_results", arguments: { game: "toto" } } }))[1]), true);
await server.shutdown();
