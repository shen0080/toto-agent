// deno run -A tests/mcp_test.ts - the agents' connector: prizes against the Python scoring, names against the site, and every
// function through a real MCP client, with this repository's own files standing in for the live site.
import { Client, StreamableHTTPClientTransport } from "npm:@modelcontextprotocol/client@2.6.0";
import { handle, tooMany } from "../supabase/functions/mcp/index.ts";
import { nameOf } from "../supabase/functions/mcp/names.ts";
import { bets4D, FIXED, totoCost, totoGroups } from "../supabase/functions/mcp/rules.ts";
const ROOT = new URL("..", import.meta.url).pathname, read = (p: string) => Deno.readTextFileSync(ROOT + p);
const eq = (label: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${label}:\n${JSON.stringify(a)}\n${JSON.stringify(b)}`); console.log("ok:", label); };
const real = globalThis.fetch; let down = false;
globalThis.fetch = ((u: any, i?: any) => {
  const s = String(u instanceof Request ? u.url : u);
  if (s.startsWith("http://localhost")) return real(u, i);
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
eq("4D names", Object.keys(D4.next.tickets).filter((k) => nameOf("4d", k) !== N4.about(k)[0]), []);
eq("lists start with the ticket", Object.keys(D.next.lists).filter((k) => String(D.next.lists[k].slice(0, 6).sort((a: number, b: number) => a - b)) !== String(D.next.tickets[k])), []);

const copies = read("supabase/functions/mcp/pick.js"); eq("a new method's numbers follow the site's own rule", ["site/pick.js", "site/pick4d.js"].filter((p) => !copies.includes(read(p))), []);

// ---------- through a real client ----------
const server = Deno.serve({ port: 0, onListen() {} }, handle), url = new URL(`http://localhost:${server.addr.port}/functions/v1/mcp`);
const client = new Client({ name: "test", version: "1" }); await client.connect(new StreamableHTTPClientTransport(url));
const tools = (await client.listTools()).tools;
eq("four functions, all read-only", tools.map((x) => [x.name, x.annotations?.readOnlyHint]), ["get_results", "get_prediction", "get_track_record", "check_numbers"].map((n) => [n, true]));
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
await client.close();

// ---------- agents still on the older protocol, browsers and limits ----------
const post = async (b: unknown) => { const x = await real(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify(b) }); return [x.status, await x.text()] as const; };
for (const v of ["2025-03-26", "2025-06-18", "2025-11-25"]) {
  const x = await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: v, capabilities: {}, clientInfo: { name: "old", version: "1" } } });
  eq(`an agent on the ${v} protocol`, [x[0], x[1].includes(`"protocolVersion":"${v}"`)], [200, true]);
}
eq("the old way of calling a function", /"text":"\{\\"game\\":\\"toto\\"/.test((await post({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "get_results", arguments: { game: "toto" } } }))[1]), true);
eq("opened in a browser", /for AI agents/.test(await (await real(url)).text()), true);
eq("one caller can't flood it", [Array.from({ length: 241 }, () => tooMany("x")).at(-1), tooMany("x", Date.now() + 61_000)], [true, false]);
down = true; const now = Date.now; Date.now = () => now() + 6 * 60_000;
eq("the last good copy is used when the site is down", /"draw\\":/.test((await post({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_results", arguments: { game: "toto" } } }))[1]), true);
await server.shutdown();
