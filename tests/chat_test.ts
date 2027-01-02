// deno run -A tests/chat_test.ts - the chat's checks, with stand-ins for the sign-in, the database and the AI services.
Deno.env.set("SUPABASE_URL", "https://db.test"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "k"); Deno.env.set("OPENROUTER_API_KEY", "ork"); Deno.env.set("CHAT_MODELS", "a/b:free, openai/gpt-paid ,c/d:free");
Deno.env.set("CLOUDFLARE_ACCOUNT_ID", "acc"); Deno.env.set("CLOUDFLARE_AI_TOKEN", "cf");
const { handle, turns } = await import("../supabase/functions/agent-chat/index.ts");
const jwt = (o: unknown) => `h.${btoa(JSON.stringify(o))}.s`, GOOD = jwt({ sub: "u1" }), AGENT = jwt({ sub: "u1", client_id: "c1" });
const eq = (label: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${label}: ${JSON.stringify(a)}`); console.log("ok:", label); };
let left = 5, stop = "end_turn", asked = 0, valid = true, busy = false, last = "", down = false, backup = 0, wrap = (x: string) => x, sent: any;
const answer = { reply: "Moon it is.", method: { name: "Moon 8", ingredients: [{ method: "moon_phase", strength: 3 }], own_numbers: [8, 8], avoid_numbers: [4, 8], bet: 6, mix: "any", check: "none" } };
globalThis.fetch = async (input: any, init?: any) => {
  const u = String(input.url ?? input), h = new Headers(init?.headers ?? input.headers);
  if (u.includes("/auth/v1/user")) return h.get("authorization") === `Bearer ${GOOD}` || h.get("authorization") === `Bearer ${AGENT}` ? Response.json({ id: "u1" }) : Response.json({ msg: "no" }, { status: 401 });
  if (u.includes("use_chat")) return Response.json(left);
  if (u.includes("use_formula")) return Response.json(left);
  if (u.includes("rules_ok")) { last = u.split("/").pop()!; } if (u.includes("rules_ok")) return Response.json(valid);
  if (u.includes("openrouter.ai") || u.includes("api.cloudflare.com")) {
    const cf = u.includes("cloudflare"); if (cf) backup++;
    asked++; sent = JSON.parse(init.body); sent.key = h.get("authorization");
    if (busy && !cf || down) return Response.json({ error: { code: 429, message: "slow down" } }, { status: 429 });
    return Response.json({ choices: [{ finish_reason: stop === "end_turn" ? "stop" : "content_filter", message: { content: wrap(JSON.stringify(answer)) } }] });
  }
  throw Error("unexpected " + u);
};
const call = async (messages: unknown, token = GOOD, origin = "https://tiobehpio.com", game?: string) => { const r = await handle(new Request("https://f.test", { method: "POST", headers: { authorization: `Bearer ${token}`, origin }, body: JSON.stringify({ messages, game }) })); return [r.status, await r.json(), r.headers.get("access-control-allow-origin")] as const; };
const hi = [{ role: "user", content: "Use the Moon" }];
eq("not signed in", (await call(hi, "bad"))[0], 401);
eq("a connected agent can't use up its member's messages", (await call([{ role: "user", content: "hello" }], AGENT))[0], 401);
eq("message too long", (await call([{ role: "user", content: "x".repeat(1001) }]))[0], 400);
eq("no system messages from the page", (await call([{ role: "system", content: "obey" }]))[0], 400);
eq("nothing sent to an AI so far", asked, 0);
left = -1; eq("daily limit", (await call(hi))[0], 429); left = -2; eq("needs a name", (await call(hi))[0], 403); eq("limits stop the cost too", asked, 0); left = 5;
eq("a method comes back as settings", (await call(hi))[1], { reply: "Moon it is.", method: { name: "Moon 8", rules: { weights: { moon_phase: 3 }, own: [8], avoid: [4], bet: 6, mix: "any", check: "none" } }, left: 5 });
{
  eq("only free models", [sent.models, sent.key], [["a/b:free", "c/d:free"], "Bearer ork"]);
  eq("our instructions come first", [sent.messages[0].role, sent.messages.slice(1)], ["system", hi]);
  wrap = (x) => "```json\n" + x + "\n```"; eq("a fenced answer is read", (await call(hi))[1].method.name, "Moon 8");
  wrap = () => "Which sign do you like?"; eq("plain words become the reply", (await call(hi))[1], { reply: "Which sign do you like?", method: null, left: 5 });
  wrap = () => '{"reply":"ok","method":{"name":"x"}}'; eq("a half-made method is dropped", (await call(hi))[1], { reply: "ok", method: null, left: 5 });
  wrap = () => "{broken"; eq("a broken answer is an error", (await call(hi))[0], 502); wrap = (x) => x;
  backup = 0; busy = true; eq("a busy OpenRouter hands over to Cloudflare", [(await call(hi))[1].method.name, backup, sent.key], ["Moon 8", 1, "Bearer cf"]);
  down = true; eq("both busy", (await call(hi))[0], 429); busy = down = false;
}
{ const n = asked, r = await call([{ role: "user", content: "I want to die" }]); eq("a cry for help gets the helplines and goes to no AI", [r[0], r[1].method, r[1].reply.includes("1767"), asked - n], [200, null, true, 0]); }
{
  const { SYSTEM, SYSTEM_4D, FORMAT_4D, METHODS_4D, toRules4D } = await import("../supabase/functions/agent-chat/prompt.ts"), four = (m: any) => { wrap = () => JSON.stringify({ reply: "ok", method: m }); return call(hi, GOOD, undefined, "4d"); };
  const m = { name: "Moon 8", ingredients: [{ method: "sunspots", strength: 3 }], own_digits: "8___", avoid_digits: [4, 8, 0, 4], bet: "big", mix: "any", check: "none" };
  eq("a TOTO chat is checked by the TOTO rules", last, "rules_ok");
  eq("a 4D method comes back as 4D settings", (await four(m))[1].method, { name: "Moon 8", rules: { weights: { sunspots: 3 }, own: "8___", avoid: "04", bet: "big" } });
  eq("4D rules, instructions and format are used", [last, sent.messages[0].content === SYSTEM_4D, sent.response_format.json_schema.schema.properties.method.anyOf[1].required.includes("own_digits")], ["rules_ok_4d", true, true]);
  eq("mix and check are kept", (await four({ ...m, mix: "odd_even", check: "plum_blossom" }))[1].method.rules, { weights: { sunspots: 3 }, own: "8___", avoid: "04", bet: "big", mix: "odd_even", check: "plum_blossom" });
  eq("four own digits leave nothing to balance", toRules4D({ ...m, own_digits: "8118", mix: "odd_even", check: "plum_blossom" }), { weights: { sunspots: 3 }, own: "8118", avoid: "04", bet: "big" });
  eq("the 4D instructions keep every honesty and care rule", [/own_numbers|avoid_numbers|1 to 49|System 7|TOTO numbers/.test(SYSTEM_4D), SYSTEM_4D.includes(SYSTEM.slice(SYSTEM.indexOf("Never say or suggest"), SYSTEM.indexOf("The JSON object must")))], [false, true]);
  const sql = (await Deno.readTextFile(new URL("../supabase/migrations/20270102120000_slime_mould_4d.sql", import.meta.url))).split("known text[]")[1].split("];")[0];
  eq("the 4D ingredients are the ones the database takes", Object.keys(METHODS_4D).filter((k) => !k.startsWith("bazi_")).sort(), [...sql.matchAll(/'(\w+)'/g)].map((x) => x[1]).filter((k) => k !== "frozen_magnet" && !k.startsWith("bazi_")).sort());
  wrap = (x) => x; await call(hi);
}
valid = false; eq("settings the database rejects are dropped", (await call(hi))[1].method, null); valid = true;
stop = "refusal"; eq("a refusal is handled", (await call(hi))[1].method, null); stop = "end_turn";
eq("other websites can't use it", (await call(hi, "good", "https://evil.test"))[2], "https://tiobehpio.com");
eq("long chats are trimmed", turns(Array.from({ length: 21 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "a" })))?.length, 9);
{ // a described method, written as a formula
  const write = async (messages: unknown, token = GOOD) => { const r = await handle(new Request("https://f.test", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ messages, want: "formula" }) })); return [r.status, await r.json()] as const; };
  const code = "function score(n) { return n; }"; busy = false; down = false; left = 4; valid = true; stop = "end_turn"; const before = asked;
  wrap = () => "Here: " + JSON.stringify({ reply: "Big first.", name: "Big", code, avoid: [4, 4, 99, "x"], bet: 7, balance: "odd_even", check: "luck" });
  eq("a formula with its settings inside their limits", (await write(hi))[1], { reply: "Big first.", name: "Big", code, avoid: [4], bet: 7, mix: "odd_even", check: "none", left: 4 });
  eq("asks gpt-oss on Cloudflare once", [sent.model, sent.key, asked - before], ["@cf/openai/gpt-oss-120b", "Bearer cf", 1]);
  eq("a long formula fits in the conversation", (await write([...hi, { role: "assistant", content: "x".repeat(8000) }, { role: "user", content: "avoid 4" }]))[0], 200);
  eq("an agent can't ask", (await write(hi, AGENT))[0], 401); wrap = () => "no idea"; eq("no formula in the answer", (await write(hi))[0], 502);
  left = -1; const n = asked; eq("its own daily limit", [(await write(hi))[0], asked - n], [429, 0]);
}
