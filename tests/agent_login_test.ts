// A member's own agent, from login to saved method, and every way past the locks we could think of. Start the copy first: tests/agent_stack.sh.
// deno run -A tests/agent_login_test.ts          runs the checks
// deno run -A tests/agent_login_test.ts serve    keeps the copy open at http://localhost:8800 (site) and http://localhost:8801/member (connector)
import { Client, StreamableHTTPClientTransport } from "npm:@modelcontextprotocol/client@2.6.0";
const BASE = "http://localhost:8800", MCP = "http://localhost:8801", ROOT = new URL("..", import.meta.url).pathname;
const [jwk] = JSON.parse(Deno.readTextFileSync("/tmp/toto-stack/jwks.json")).keys;
for (const [k, v] of Object.entries({ SUPABASE_URL: BASE, SUPABASE_ANON_KEY: "public", MCP_RESOURCE: MCP + "/member" })) Deno.env.set(k, v);
const { handle } = await import("../supabase/functions/mcp/index.ts"), { ingredients } = await import("../supabase/functions/mcp/names.ts"), { fromAgent } = await import("../supabase/functions/agent-chat/index.ts");
const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", json: "application/json" };

// Supabase's front door, with this repository's site behind it.
Deno.serve({ port: 8800, onListen() {} }, async (req) => {
  const u = new URL(req.url), p = u.pathname, on = (port: number, path: string) => fetch(`http://127.0.0.1:${port}${path}${u.search}`, { method: req.method, headers: req.headers, body: req.body, redirect: "manual" });
  if (p === "/.well-known/oauth-authorization-server/auth/v1") return on(9998, "/.well-known/oauth-authorization-server");
  if (p.startsWith("/auth/v1/")) return on(9998, p.slice(8));
  if (p.startsWith("/rest/v1/")) {
    if (req.method === "OPTIONS") return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" } });
    return on(3301, p.slice(8));
  }
  if (p.startsWith("/functions/v1/mcp")) return handle(req);
  if (p === "/config.js") return new Response(`window.TOTO_ACCOUNTS = {url: '${BASE}', key: 'public', providers: ['email'], chat: false, speech: false};`, { headers: { "content-type": TYPES.js } });
  try { const f = p === "/" ? "/index.html" : p; return new Response(await Deno.readFile(ROOT + "site" + f), { headers: { "content-type": TYPES[f.split(".").at(-1)!] ?? "application/octet-stream" } }); } catch { return new Response("Not found", { status: 404 }); }
});
// The real Cloudflare Worker's code, pointed at the copy.
const worker = (await import("data:text/javascript," + encodeURIComponent(Deno.readTextFileSync(ROOT + "cloudflare/mcp.js").replace(/https:\/\/\w+\.supabase\.co/, BASE)))).default;
Deno.serve({ port: 8801, onListen() {} }, (req) => worker.fetch(req));
if (Deno.args[0] === "serve") { console.log("Open. Press Ctrl+C to stop."); await new Promise(() => {}); }

let n = 0;
const eq = (label: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`FAILED ${label}:\n got  ${JSON.stringify(a)}\n want ${JSON.stringify(b)}`); n++; console.log("ok:", label); };
// deno-lint-ignore no-explicit-any
type Any = any;
const http = async (method: string, path: string, token?: string, body?: unknown, extra: Record<string, string> = {}): Promise<{ status: number; body: Any }> => {
  const r = await fetch(BASE + path, { method, headers: { apikey: "public", "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: Any = t; try { b = JSON.parse(t); } catch { /* not JSON */ } return { status: r.status, body: b };
};
const sql = (q: string): Any => { const o = new Deno.Command("psql", { args: ["-h", "/tmp", "-p", "5498", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-Atqc", q], stdout: "piped", stderr: "piped" }).outputSync(); if (!o.success) throw Error(new TextDecoder().decode(o.stderr)); return new TextDecoder().decode(o.stdout).trim(); };
const rpc = (t: string | undefined, f: string, b: unknown = {}) => http("POST", "/rest/v1/rpc/" + f, t, b);

// ---------- two members, one with a 八字 ----------
const run = crypto.randomUUID().slice(0, 6);
const join = async (name: string) => { const r = await http("POST", "/auth/v1/signup", undefined, { email: `${name}@example.com`, password: "for-this-test-only-1" }); await rpc(r.body.access_token, "set_profile", { p_name: name, p_adult: true }); return r.body.access_token as string; };
const TOTO_NEXT = JSON.parse(Deno.readTextFileSync(ROOT + "site/data.json")).next;
const ann = await join("Ann_" + run), bob = await join("Bob_" + run);
eq("Ann saves her 八字 on the site", (await rpc(ann, "set_bazi", { p_pillars: [6, 17, 59, 0], p_luck: [-1, 199304] })).status, 204);
const secret = { weights: { my_bazi: 5 }, own: [], avoid: [], bet: 6, mix: "any", check: "none" };
eq("and a method that uses it", (await rpc(ann, "add_method", { p_name: "Secret one", p_rules: secret })).status, 200);
eq("Bob saves a method too", (await rpc(bob, "add_method", { p_name: "Bob only", p_rules: { ...secret, weights: { overdue: 2 } } })).status, 200);

// ---------- the login an agent goes through ----------
class Login { // what an agent's own MCP library keeps
  info: Any; saved: Any; verifier = ""; went: URL | undefined;
  constructor(public name: string) {}
  get redirectUrl() { return "http://localhost:9/back"; }
  get clientMetadata() { return { client_name: this.name, redirect_uris: [this.redirectUrl], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }; }
  clientInformation() { return this.info; } saveClientInformation(i: Any) { this.info = i; }
  tokens() { return this.saved; } saveTokens(t: Any) { this.saved = t; }
  redirectToAuthorization(u: URL) { this.went = u; } saveCodeVerifier(v: string) { this.verifier = v; } codeVerifier() { return this.verifier; }
}
const ask = async (login: Login) => { // the agent is sent to log in; returns the id on the Allow page
  const t = new StreamableHTTPClientTransport(new URL(MCP + "/member"), { authProvider: login as Any });
  try { await new Client({ name: "agent", version: "1" }).connect(t); } catch (e) { if (!login.went) throw e; }
  const r = await fetch(login.went!, { redirect: "manual" }); await r.body?.cancel(); const to = new URL(r.headers.get("location")!);
  return { t, page: to.origin + to.pathname, id: to.searchParams.get("authorization_id")! };
};
const connect = async (member: string, name: string) => {
  const login = new Login(name), { t, id, page } = await ask(login), path = `/auth/v1/oauth/authorizations/${id}`;
  const shown = (await http("GET", path, member)).body, done = (await http("POST", path + "/consent", member, { action: "approve" })).body;
  await t.finishAuth(new URL(done.redirect_url).searchParams as Any);
  const c = new Client({ name: "agent", version: "1" }); await c.connect(new StreamableHTTPClientTransport(new URL(MCP + "/member"), { authProvider: login as Any }));
  return { c, login, shown, page, token: login.saved.access_token as string };
};
const a = await connect(ann, "Ann's agent");
eq("the login goes to our Allow page and names the agent and where the answer goes", [a.page, a.shown.client.name, a.shown.redirect_uri], [BASE + "/allow.html", "Ann's agent", "http://localhost:9/back"]);
eq("the agent's token is marked as an agent's", typeof JSON.parse(atob(a.token.split(".")[1])).client_id, "string");
const no = new Login("Refused"), denied = await ask(no); await http("GET", `/auth/v1/oauth/authorizations/${denied.id}`, ann);
eq("Don't allow gives no code", /error=access_denied/.test((await http("POST", `/auth/v1/oauth/authorizations/${denied.id}/consent`, ann, { action: "deny" })).body.redirect_url), true);

// ---------- what the agent can do ----------
const call = async (c: Client, name: string, args: Record<string, unknown>) => { const r: Any = await c.callTool({ name, arguments: args }); let v; try { v = JSON.parse(r.content[0].text); } catch { v = r.content[0].text; } return { v, bad: !!r.isError }; };
const tools = (await a.c.listTools()).tools;
eq("nine functions write, and all the others only read", [tools.filter((t) => !t.annotations?.readOnlyHint).length, tools.length], [9, 23]);
let r = await call(a.c, "my_methods", { game: "toto" });
eq("it sees Ann's method, not Bob's", r.v.methods.map((m: Any) => m.name), ["Secret one"]);
eq("but no numbers that come from her 八字", [r.v.methods[0].next.numbers, r.v.methods[0].last, /"numbers"/.test(JSON.stringify(r.v))], [undefined, undefined, false]);
r = await call(a.c, "save_toto_method", { name: "Moon and eight", ingredients: [{ name: "Moon phase", strength: 3 }, { name: "I Ching", strength: 1 }], own_numbers: [8, 28], avoid_numbers: [4], bet_size: 7, mix: "odd_even" });
eq("it saves a TOTO method and hears its numbers", [r.bad, r.v.saved, r.v.next.numbers.length, r.v.next.numbers.includes(8), r.v.next.numbers.includes(4)], [false, true, 7, true, false]);
const onSite = (await http("GET", "/rest/v1/methods?select=name,rules&order=id.desc&limit=1", ann)).body[0];
eq("Ann finds it on the site with the same settings", onSite, { name: "Moon and eight", rules: { bet: 7, mix: "odd_even", own: [8, 28], avoid: [4], check: "none", weights: { moon_phase: 3, chinese_iching: 1 } } });
r = await call(a.c, "save_4d_method", { name: "Eights", ingredients: [{ name: "Hot digits", strength: 2 }], own_digits: "8__8", avoid_digits: "4", bet: "ibet" });
eq("it saves a 4D method", [r.v.saved, /^8\d\d8$/.test(r.v.next.numbers)], [true, true]);
eq("and lists it", (await call(a.c, "my_methods", { game: "4d" })).v.methods.map((m: Any) => [m.name, m.bet]), [["Eights", "iBet Big"]]);
await call(a.c, "save_toto_method", { name: "Third", own_numbers: [1] });
r = await call(a.c, "save_toto_method", { name: "Fourth", own_numbers: [1] });
eq("a fourth is refused with a way forward", [r.bad, /already have 3 methods.*methods\.html/.test(r.v.error)], [true, true]);
eq("a link can't be a name", (await call(a.c, "save_4d_method", { name: "www.evil.com", own_digits: "1234" })).bad, true);
eq("its own number can't also be avoided", (await call(a.c, "save_toto_method", { name: "Both", own_numbers: [5], avoid_numbers: [5] })).bad, true);

// ---------- what needs the member's choice ----------
const LOCKED: [string, Record<string, unknown>][] = [["my_bets", {}], ["add_bet", { game: "toto", draw_date: TOTO_NEXT.date, bet: "ordinary", numbers: "1 2 3 4 5 6" }], ["remove_bet", { id: 1 }], ["my_gut_feeling", {}], ["lock_gut_numbers", { numbers: [1, 2, 3, 4, 5, 6] }], ["my_bazi", {}], ["save_bazi", { birth_date: "1990-01-01" }], ["remove_bazi", { retire_methods: true }],
  ["rename_method", { game: "toto", id: 1, new_name: "Changed" }], ["save_toto_method", { name: "With mine", ingredients: [{ name: "Your 八字", strength: 3 }] }]];
const refused = async (list: typeof LOCKED) => { const out = []; for (const [f, b] of list) { const x = await call(a.c, f, b); if (!x.bad || !/hasn't allowed/.test(x.v.error ?? "")) out.push([f, x.v]); } return out; };
eq("nothing private works before the member allows it", await refused(LOCKED), []);
eq("and the refusal says where to switch it on", /connect\.html/.test((await call(a.c, "my_bets", {})).v.error), true);
const client = a.login.info.client_id, choose = (t: string, manage: boolean, bets: boolean, bazi: boolean, id = client) => rpc(t, "choose_for_agent", { p_client: id, p_manage: manage, p_bets: bets, p_bazi: bazi });
eq("the agent can't choose for itself", [(await choose(a.token, true, true, true)).status, sql(`select count(*) from agent_choices where user_id = (select id from profiles where display_name = 'Ann_${run}')`)], [403, "0"]);
eq("Bob's choice opens nothing of Ann's", [(await choose(bob, true, true, true)).status, await refused(LOCKED)], [204, []]);
eq("a made-up agent can't be chosen", (await choose(ann, true, true, true, crypto.randomUUID())).status, 400);
eq("Ann sees only her own choices", (await http("GET", "/rest/v1/agent_choices?select=*", ann)).body, []);

await choose(ann, false, true, false);
eq("with bets allowed, the rest stays shut", await refused(LOCKED.filter(([f]) => !/bet/.test(f))), []);
const past = JSON.parse(Deno.readTextFileSync(ROOT + "site/results.json")).toto.at(-1), my = JSON.parse(Deno.readTextFileSync(ROOT + "site/my/results.json")).magnum.at(-1);
r = await call(a.c, "add_bet", { game: "toto", draw_date: past.date, bet: "ordinary", numbers: past.win.slice(0, 3).concat([1, 2, 4, 5, 6, 7, 8].filter((n) => !past.win.includes(n) && n !== past.extra)).slice(0, 6).join(", "), quantity: 2, method: "Moon and eight" }); eq("it records a TOTO bet", [r.v.recorded, r.v.cost, r.v.method], [true, "S$2", "Moon and eight"]);
r = await call(a.c, "add_bet", { game: "magnum", draw_date: my.date, bet: "big", numbers: my.first, method: "the agent" }); eq("and a Magnum one", [r.v.cost, r.v.method], ["RM1", "The agent"]);
r = await call(a.c, "add_bet", { game: "toto", draw_date: TOTO_NEXT.date, bet: "system_7", numbers: "1 2 3 4 5 6 7" }); const waiting = r.v.id; eq("and one still to be drawn", r.v.cost, "S$7");
for (const [why, b] of Object.entries({ "too few numbers": { bet: "system_8" }, "a day without a draw": { draw_date: "2026-12-29" }, "a 4D bet on TOTO": { bet: "big" }, "an unknown method": { method: "crystal ball" } })) eq(`refused: ${why}`, (await call(a.c, "add_bet", { game: "toto", draw_date: TOTO_NEXT.date, bet: "ordinary", numbers: "1 2 3 4 5 6", ...b })).bad, true);
r = await call(a.c, "my_bets", {});
eq("its sums keep S$ and RM apart and leave out the waiting bet", r.v.totals, { "S$": { bets: 2, with_a_result: 1, spent: "S$2", won: "S$20", net: "S$18", roi: "900%", waiting: "S$7" }, RM: { bets: 1, with_a_result: 1, spent: "RM1", won: "RM2500", net: "RM2499", roi: "249900%", waiting: "RM0" } });
eq("by method, and newest first", [Object.keys(r.v.by_method).sort(), r.v.newest.map((b: Any) => b.result).sort()], [["Moon and eight, Singapore TOTO", "Own numbers, Singapore TOTO", "The agent, Magnum 4D (Malaysia)"], ["waiting for the result", "won RM2500", "won S$20"]]);
eq("Ann finds them on the site", (await http("GET", "/rest/v1/bets?select=game,bet&order=id", ann)).body.length, 3);
const bobs = (await rpc(bob, "add_bet", { p_game: "4d", p_draw: 5580, p_date: "2026-12-27", p_method: "own", p_changed: false, p_bet: "big", p_numbers: ["1234"], p_units: 1 })).body;
eq("it can't remove Bob's bet", [(await call(a.c, "remove_bet", { id: bobs })).bad, sql(`select removed_at is null from bets where id = ${bobs}`)], [true, "t"]);
eq("it removes Ann's", [(await call(a.c, "remove_bet", { id: waiting })).v.removed, (await call(a.c, "my_bets", { game: "toto" })).v.newest.length], [true, 1]);

await choose(ann, true, false, false);
eq("bets off again: refused at once", await refused(LOCKED.filter(([f]) => /bet|bazi|save_toto/.test(f))), []);
let list = (await call(a.c, "my_methods", { game: "4d" })).v.methods;
r = await call(a.c, "rename_method", { game: "4d", id: list[0].id, new_name: "Lucky eights" }); eq("it renames a method", [r.v.renamed, (await call(a.c, "my_methods", { game: "4d" })).v.methods[0].name], [true, "Lucky eights"]);
const bobsMethod = +sql("select id from methods where name = 'Bob only' order by id desc limit 1");
eq("but not Bob's", [(await rpc(a.token, "agent_change_method", { p_game: "toto", p_id: bobsMethod, p_name: "Mine now" })).status, (await rpc(a.token, "agent_change_method", { p_game: "toto", p_id: bobsMethod, p_name: null })).status], [400, 400]);
eq("the wrong name doesn't retire anything", (await call(a.c, "retire_method", { game: "4d", id: list[0].id, name: "Eights" })).bad, true);
eq("the right one does", [(await call(a.c, "retire_method", { game: "4d", id: list[0].id, name: "Lucky eights" })).v.retired, (await call(a.c, "my_methods", { game: "4d" })).v.methods.length], [true, 0]);
sql(`insert into tickets_abroad (method_id, game, draw, date, numbers, cost, closes_at, matches, prize) select id, 'star', 20261229, '2026-12-29', '{1,2,3,4,5,6}', 1, '2026-12-29 18:30+08', 3, 8 from methods where name in ('Moon and eight', 'Secret one') and user_id = (select id from profiles where display_name = 'Ann_${run}')`);
list = (await call(a.c, "my_methods", { game: "toto" })).v.methods; const by = Object.fromEntries(list.map((m: Any) => [m.name, m]));
eq("scores on Malaysian draws, in RM", [by["Moon and eight"].malaysia.star.record, by["Moon and eight"].malaysia.star.last.numbers.length, by["Moon and eight"].malaysia.power.record], [{ scored_draws: 1, wins: 1, net: "RM7" }, 6, null]);
eq("still no numbers from the 八字 there", /"numbers"/.test(JSON.stringify(by["Secret one"])), false);
sql(`insert into gut_draws (draw, date, closes_at) values (99001, current_date + 1, now() + interval '1 day') on conflict do nothing`);
r = await call(a.c, "lock_gut_numbers", { numbers: [9, 3, 40, 21, 33, 12] }); eq("it locks the gut feeling numbers", [r.v.locked, r.v.numbers], [true, [3, 9, 12, 21, 33, 40]]);
eq("only once", [(await call(a.c, "lock_gut_numbers", { numbers: [1, 2, 3, 4, 5, 6] })).bad, (await call(a.c, "my_gut_feeling", {})).v.next_draw.your_numbers], [true, [3, 9, 12, 21, 33, 40]]);

await choose(ann, false, false, true);
r = await call(a.c, "my_bazi", {}); eq("with the 八字 allowed it reads the pillars", [r.v.pillars.year.characters, r.v.day_master, r.v.methods_that_use_it], ["庚午", "water", ["Secret one"]]);
r = await call(a.c, "my_methods", { game: "toto" }); eq("and the numbers of the method that uses it", [r.v.methods[0].name, r.v.methods[0].next.numbers?.length ?? /closed/.test(r.v.methods[0].next.note), r.v.methods[0].malaysia.star.last.numbers.length], ["Secret one", 6, 6]);
r = await call(a.c, "save_bazi", { birth_date: "1992-08-15", birth_time: "09:30", sex: "female" }); eq("a new 八字 warns that a method would retire", [r.bad, /Secret one/.test(r.v.error)], [true, true]);
r = await call(a.c, "save_bazi", { birth_date: "1992-08-15", birth_time: "09:30", sex: "female", retire_methods: true }); eq("then saves the pillars and says what retired", [r.v.saved, r.v.pillars.year.characters, r.v.retired], [true, "壬申", ["Secret one"]]);
eq("a method can use it now", (await call(a.c, "save_toto_method", { name: "With mine", ingredients: [{ name: "Your 八字", strength: 3 }] })).v.next.numbers?.length, 6);
eq("a made-up birth date is refused", (await call(a.c, "save_bazi", { birth_date: "1990-02-31", retire_methods: true })).bad, true);
eq("it still can't touch the rest of the profile", [(await rpc(a.token, "set_profile", { p_name: "Hacked", p_adult: true })).status, sql(`select display_name from profiles where display_name = 'Ann_${run}'`)], [403, "Ann_" + run]);
eq("it removes the 八字", [(await call(a.c, "remove_bazi", { retire_methods: true })).v.removed, (await call(a.c, "my_bazi", {})).v.saved], [true, false]);
await choose(ann, false, false, false); eq("all off again", [await refused(LOCKED), sql(`select count(*) from agent_choices where user_id = (select id from profiles where display_name = 'Ann_${run}')`)], [[], "0"]);
eq("Ann puts her 八字 back on the site", (await rpc(ann, "set_bazi", { p_pillars: [6, 17, 59, 0], p_luck: [-1, 199304] })).status, 204);
for (const g of ["toto", "4d"] as const) {
  const known = sql(`select pg_get_functiondef('public.rules_ok${g === "4d" ? "_4d" : ""}(jsonb)'::regprocedure)`).match(/known text\[\] := array\[([\s\S]*?)\]/)[1].match(/\w+/g).filter((k: string) => !/^(my_bazi|bazi_)/.test(k));
  eq(`the ${g} ingredients are the ones the database knows`, ingredients(g).sort(), known.sort());
}

// ---------- what it can't do, going straight to the database and the login server with its token ----------
eq("save a method with the 八字", (await rpc(a.token, "agent_save_method", { p_game: "toto", p_name: "Peek", p_rules: secret })).status, 403);
const ALLOWED = "agent_methods|agent_save_method|agent_change_method|agent_bets|agent_add_bet|agent_remove_bet|agent_gut|agent_lock_gut|agent_bazi|agent_set_bazi".split("|");
const fns: [string, string[]][] = JSON.parse(sql("select json_agg(json_build_array(proname, coalesce(proargnames[1:pronargs], '{}')) order by proname) from pg_proc where pronamespace = 'public'::regnamespace and prorettype <> 'trigger'::regtype and proname not in ('t', 'fails')")).filter(([f]: [string]) => !ALLOWED.includes(f));
const before = sql("select md5(string_agg(x::text, '' order by x::text)) from (select to_jsonb(p) x from profiles p union all select to_jsonb(m) from methods m union all select to_jsonb(m) from methods_4d m) q");
const LOCK = "Connected agents can't do this.", missed: string[] = [];
for (const [f, names] of fns) for (const m of ["POST", "GET"]) { // with every argument named, so the call would reach the function
  const y = await http(m, "/rest/v1/rpc/" + f + (m === "GET" && names.length ? "?" + names.map((n) => n + "=1").join("&") : ""), a.token, m === "POST" ? Object.fromEntries(names.map((n) => [n, null])) : undefined);
  if (y.status !== 403 || y.body.message !== LOCK) missed.push(`${m} ${f} ${y.status} ${JSON.stringify(y.body).slice(0, 120)}`);
}
eq(`all ${fns.length} other functions are refused by the lock`, missed, []);
const real: [string, unknown][] = [["delete_me", {}], ["set_bazi", { p_pillars: null, p_luck: null }], ["set_profile", { p_name: "Hacked", p_adult: true }], ["add_method", { p_name: "Direct", p_rules: secret }], ["retire_method", { p_id: 1 }], ["forum_topics", { p_category: null, p_before: null }], ["save_gut", { p_draw: 4248, p_numbers: [1, 2, 3, 4, 5, 6] }]];
for (const [f, b] of real) eq(`${f}, called properly`, (await rpc(a.token, f, b)).status, 403);
const tables = sql("select string_agg(tablename, ',') from pg_tables where schemaname = 'public'").split(",");
for (const m of ["GET", "POST", "PATCH", "DELETE"]) { const s = []; for (const t of tables) s.push((await http(m, `/rest/v1/${t}${m === "GET" || m === "POST" ? "" : "?id=gt.0"}`, a.token, m === "POST" || m === "PATCH" ? {} : undefined)).status); eq(`${m} on all ${tables.length} tables`, [...new Set(s)], [403]); }
for (const p of ["/rest/v1/", "/rest/v1/rpc/agent_methods/../delete_me", "/rest/v1/rpc//delete_me", "/rest/v1/rpc/delete_me/", "/rest/v1/rpc/delete%5Fme", "/rest/v1/rpc/delete_me?x=/rpc/agent_methods"]) eq(`the odd address ${p}`, (await http("POST", p, a.token, {})).status >= 400, true);
eq("a header that lies about the address", (await http("POST", "/rest/v1/rpc/delete_me", a.token, {}, { "x-forwarded-path": "/rpc/agent_methods", "x-original-url": "/rpc/agent_methods", "content-location": "/rpc/agent_methods" })).status, 403);
for (const [m, p, b] of [["PUT", "/user", { password: "another-one-1", email: "x@example.com" }], ["POST", "/logout", {}], ["GET", "/reauthenticate", undefined], ["POST", "/factors", { factor_type: "totp" }], ["GET", "/user/oauth/grants", undefined], ["DELETE", "/user/oauth/grants?client_id=" + a.login.info.client_id, undefined], ["GET", "/admin/users", undefined]] as const) eq(`login server: ${m} ${p.split("?")[0]}`, [401, 403].includes((await http(m, "/auth/v1" + p, a.token, b)).status), true);
const other = await ask(new Login("Second")); eq("allow another agent by itself", (await http("POST", `/auth/v1/oauth/authorizations/${other.id}/consent`, a.token, { action: "approve" })).status, 403);
const bearer = (t: string) => new Request("https://x", { headers: { authorization: `Bearer ${t}` } });
eq("use up the member's chat messages, while the member still can", [fromAgent(bearer(a.token)), fromAgent(bearer(ann)), fromAgent(new Request("https://x"))], [true, false, true]);

// The second lock on its own, as if someone had switched the first one off.
sql("alter role authenticator reset pgrst.db_pre_request"); sql("notify pgrst, 'reload config'");
for (let i = 0; i < 40 && (await rpc(a.token, "top_past", { p_game: "toto" })).status === 403; i++) await new Promise((f) => setTimeout(f, 100));
eq("first lock off", (await rpc(a.token, "top_past", { p_game: "toto" })).status, 200);
for (const t of ["profiles", "methods", "tickets", "methods_4d", "tickets_4d", "gut_picks", "bets", "agent_choices"]) eq(`second lock: ${t} stays empty`, (await http("GET", `/rest/v1/${t}?select=*`, a.token)).body, []);
eq("second lock: account and 八字", [(await rpc(a.token, "delete_me")).status, (await rpc(a.token, "set_bazi", { p_pillars: null, p_luck: null })).status, (await rpc(a.token, "set_profile", { p_name: "Hacked", p_adult: true })).status], [403, 403, 403]);
sql("alter role authenticator set pgrst.db_pre_request = 'public.agent_gate'"); sql("notify pgrst, 'reload config'");
for (let i = 0; i < 40 && (await rpc(a.token, "top_past", { p_game: "toto" })).status === 200; i++) await new Promise((f) => setTimeout(f, 100));
eq("first lock on again", (await rpc(a.token, "top_past", { p_game: "toto" })).status, 403);
eq("nothing was changed by any of that", sql("select md5(string_agg(x::text, '' order by x::text)) from (select to_jsonb(p) x from profiles p union all select to_jsonb(m) from methods m union all select to_jsonb(m) from methods_4d m) q"), before);

// ---------- tokens that must not work ----------
const raw = async (t?: string, path = "/member") => { const x = await fetch(MCP + path, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) }); return { status: x.status, body: await x.text(), auth: x.headers.get("www-authenticate") }; };
let x = await raw(); eq("no token: told where to log in", [x.status, /resource_metadata="[^"]*\/\.well-known\/oauth-protected-resource\/member"/.test(x.auth!)], [401, true]);
const [h, p, s] = a.token.split("."), enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"), claims = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/")));
eq("changed, unsigned, or the member's own site token", [(await raw(`${h}.${enc({ ...claims, sub: "00000000-0000-0000-0000-000000000000" })}.${s}`)).status, (await raw(`${enc({ alg: "none" })}.${p}.`)).status, (await raw(ann)).status], [401, 401, 401]);
const hs = `${enc({ alg: "HS256", kid: "test" })}.${p}`, k = await crypto.subtle.importKey("raw", new TextEncoder().encode(JSON.stringify(jwk)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
eq("signed with the public key", (await raw(`${hs}.${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(hs))))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")}`)).status, 401);
x = await raw(a.token, "/mcp"); eq("the address without a login is closed, even with a token", [x.status, x.body.includes("get_results")], [410, false]);
eq("and never asks for a login", (await fetch(MCP + "/.well-known/oauth-protected-resource")).status, 404);

// ---------- the member's side is as before, and Disconnect works at once ----------
const mine = (await http("GET", "/rest/v1/profiles?select=display_name,bazi", ann)).body;
eq("Ann still reads her 八字", mine, [{ display_name: "Ann_" + run, bazi: [6, 17, 59, 0] }]);
eq("visitors still see the ranking", (await rpc(undefined, "top_past", { p_game: "toto" })).status, 200);
const grants = (await http("GET", "/auth/v1/user/oauth/grants", ann)).body;
eq("the account page lists the agent", grants.map((g: Any) => g.client.name), ["Ann's agent"]);
const b = await connect(bob, "Bob's agent"); eq("Bob's agent sees only Bob's", (await call(b.c, "my_methods", { game: "toto" })).v.methods.map((m: Any) => m.name), ["Bob only"]);
await http("DELETE", "/auth/v1/user/oauth/grants?client_id=" + grants[0].client.id, ann);
eq("Disconnect stops it at once", [(await rpc(a.token, "agent_methods", { p_game: "toto" })).status, /disconnected/.test((await call(a.c, "my_methods", { game: "toto" })).v.error)], [403, true]);
eq("and its login can't be renewed", (await fetch(BASE + "/auth/v1/oauth/token", { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: a.login.saved.refresh_token, client_id: a.login.info.client_id }) })).status >= 400, true);
eq("Bob's agent goes on", (await call(b.c, "my_methods", { game: "toto" })).bad, false);
eq("Ann can still delete her account herself", [(await rpc(ann, "delete_me")).status, sql(`select count(*) from profiles where display_name = 'Ann_${run}'`)], [204, "0"]);
console.log(`all ${n} checks passed`); Deno.exit(0);
