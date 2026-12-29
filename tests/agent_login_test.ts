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
eq("seven functions, two of which write", tools.map((t) => [t.name, t.annotations?.readOnlyHint]), [["get_results", true], ["get_prediction", true], ["get_track_record", true], ["check_numbers", true], ["my_methods", true], ["save_toto_method", false], ["save_4d_method", false]]);
let r = await call(a.c, "my_methods", { game: "toto" });
eq("it sees Ann's method, not Bob's", r.v.methods.map((m: Any) => m.name), ["Secret one"]);
eq("but no numbers that come from her 八字", [r.v.methods[0].next.numbers, r.v.methods[0].last], [undefined, undefined]);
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
eq("the 八字 isn't offered as an ingredient", JSON.stringify(tools).includes("my_bazi"), false);
for (const g of ["toto", "4d"] as const) {
  const known = sql(`select pg_get_functiondef('public.rules_ok${g === "4d" ? "_4d" : ""}(jsonb)'::regprocedure)`).match(/known text\[\] := array\[([\s\S]*?)\]/)[1].match(/\w+/g).filter((k: string) => k !== "my_bazi");
  eq(`the ${g} ingredients are the ones the database knows`, ingredients(g).sort(), known.sort());
}

// ---------- what it can't do, going straight to the database and the login server with its token ----------
eq("save a method with the 八字", (await rpc(a.token, "agent_save_method", { p_game: "toto", p_name: "Peek", p_rules: secret })).status, 400);
const fns: [string, string[]][] = JSON.parse(sql("select json_agg(json_build_array(proname, coalesce(proargnames[1:pronargs], '{}')) order by proname) from pg_proc where pronamespace = 'public'::regnamespace and prorettype <> 'trigger'::regtype and proname not in ('agent_methods', 'agent_save_method', 't', 'fails')"));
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
for (let i = 0; i < 40 && (await rpc(a.token, "top_members")).status === 403; i++) await new Promise((f) => setTimeout(f, 100));
eq("first lock off", (await rpc(a.token, "top_members")).status, 200);
for (const t of ["profiles", "methods", "tickets", "methods_4d", "tickets_4d", "gut_picks"]) eq(`second lock: ${t} stays empty`, (await http("GET", `/rest/v1/${t}?select=*`, a.token)).body, []);
eq("second lock: account and 八字", [(await rpc(a.token, "delete_me")).status, (await rpc(a.token, "set_bazi", { p_pillars: null, p_luck: null })).status, (await rpc(a.token, "set_profile", { p_name: "Hacked", p_adult: true })).status], [403, 403, 403]);
sql("alter role authenticator set pgrst.db_pre_request = 'public.agent_gate'"); sql("notify pgrst, 'reload config'");
for (let i = 0; i < 40 && (await rpc(a.token, "top_members")).status === 200; i++) await new Promise((f) => setTimeout(f, 100));
eq("first lock on again", (await rpc(a.token, "top_members")).status, 403);
eq("nothing was changed by any of that", sql("select md5(string_agg(x::text, '' order by x::text)) from (select to_jsonb(p) x from profiles p union all select to_jsonb(m) from methods m union all select to_jsonb(m) from methods_4d m) q"), before);

// ---------- tokens that must not work ----------
const raw = async (t?: string, path = "/member") => { const x = await fetch(MCP + path, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) }); return { status: x.status, body: await x.text(), auth: x.headers.get("www-authenticate") }; };
let x = await raw(); eq("no token: told where to log in", [x.status, /resource_metadata="[^"]*\/\.well-known\/oauth-protected-resource\/member"/.test(x.auth!)], [401, true]);
const [h, p, s] = a.token.split("."), enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_"), claims = JSON.parse(atob(p.replace(/-/g, "+").replace(/_/g, "/")));
eq("changed, unsigned, or the member's own site token", [(await raw(`${h}.${enc({ ...claims, sub: "00000000-0000-0000-0000-000000000000" })}.${s}`)).status, (await raw(`${enc({ alg: "none" })}.${p}.`)).status, (await raw(ann)).status], [401, 401, 401]);
const hs = `${enc({ alg: "HS256", kid: "test" })}.${p}`, k = await crypto.subtle.importKey("raw", new TextEncoder().encode(JSON.stringify(jwk)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
eq("signed with the public key", (await raw(`${hs}.${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(hs))))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_")}`)).status, 401);
x = await raw(a.token, "/mcp"); eq("the open address stays open, without the member functions", [x.status, x.body.includes("save_toto_method"), x.body.includes("get_results")], [200, false, true]);
eq("and never asks for a login", (await fetch(MCP + "/.well-known/oauth-protected-resource")).status, 404);

// ---------- the member's side is as before, and Disconnect works at once ----------
const mine = (await http("GET", "/rest/v1/profiles?select=display_name,bazi", ann)).body;
eq("Ann still reads her 八字", mine, [{ display_name: "Ann_" + run, bazi: [6, 17, 59, 0] }]);
eq("visitors still see the ranking", (await rpc(undefined, "top_members")).status, 200);
const grants = (await http("GET", "/auth/v1/user/oauth/grants", ann)).body;
eq("the account page lists the agent", grants.map((g: Any) => g.client.name), ["Ann's agent"]);
const b = await connect(bob, "Bob's agent"); eq("Bob's agent sees only Bob's", (await call(b.c, "my_methods", { game: "toto" })).v.methods.map((m: Any) => m.name), ["Bob only"]);
await http("DELETE", "/auth/v1/user/oauth/grants?client_id=" + grants[0].client.id, ann);
eq("Disconnect stops it at once", [(await rpc(a.token, "agent_methods", { p_game: "toto" })).status, /disconnected/.test((await call(a.c, "my_methods", { game: "toto" })).v.error)], [403, true]);
eq("and its login can't be renewed", (await fetch(BASE + "/auth/v1/oauth/token", { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: a.login.saved.refresh_token, client_id: a.login.info.client_id }) })).status >= 400, true);
eq("Bob's agent goes on", (await call(b.c, "my_methods", { game: "toto" })).bad, false);
eq("Ann can still delete her account herself", [(await rpc(ann, "delete_me")).status, sql(`select count(*) from profiles where display_name = 'Ann_${run}'`)], [204, "0"]);
console.log(`all ${n} checks passed`); Deno.exit(0);
