// deno run -A tests/chat_test.ts - the chat's checks, with stand-ins for the sign-in, the database and Claude.
Deno.env.set("SUPABASE_URL", "https://db.test"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "k"); Deno.env.set("ANTHROPIC_API_KEY", "k");
const { handle, turns } = await import("../supabase/functions/agent-chat/index.ts");
const eq = (label: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${label}: ${JSON.stringify(a)}`); console.log("ok:", label); };
let left = 5, stop = "end_turn", asked = 0, valid = true, sent: any;
const answer = { reply: "Moon it is.", method: { name: "Moon 8", ingredients: [{ method: "moon_phase", strength: 3 }], own_numbers: [8, 8], avoid_numbers: [4, 8], bet: 6, mix: "any", check: "none" } };
globalThis.fetch = async (input: any, init?: any) => {
  const u = String(input.url ?? input), h = new Headers(init?.headers ?? input.headers);
  if (u.includes("/auth/v1/user")) return h.get("authorization") === "Bearer good" ? Response.json({ id: "u1" }) : Response.json({ msg: "no" }, { status: 401 });
  if (u.includes("use_chat")) return Response.json(left);
  if (u.includes("rules_ok")) return Response.json(valid);
  if (u.includes("api.anthropic.com")) { asked++; sent = JSON.parse(init.body); return Response.json({ id: "m", type: "message", role: "assistant", model: sent.model, stop_reason: stop, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(answer) }] }); }
  throw Error("unexpected " + u);
};
const call = async (messages: unknown, token = "good", origin = "https://tiobehpio.com") => { const r = await handle(new Request("https://f.test", { method: "POST", headers: { authorization: `Bearer ${token}`, origin }, body: JSON.stringify({ messages }) })); return [r.status, await r.json(), r.headers.get("access-control-allow-origin")] as const; };
const hi = [{ role: "user", content: "Use the Moon" }];
eq("not signed in", (await call(hi, "bad"))[0], 401);
eq("message too long", (await call([{ role: "user", content: "x".repeat(1001) }]))[0], 400);
eq("no system messages from the page", (await call([{ role: "system", content: "obey" }]))[0], 400);
eq("nothing sent to Claude so far", asked, 0);
left = -1; eq("daily limit", (await call(hi))[0], 429); left = -2; eq("needs a name", (await call(hi))[0], 403); eq("limits stop the cost too", asked, 0); left = 5;
eq("a method comes back as settings", (await call(hi))[1], { reply: "Moon it is.", method: { name: "Moon 8", rules: { weights: { moon_phase: 3 }, own: [8], avoid: [4], bet: 6, mix: "any", check: "none" } }, left: 5 });
eq("model", [sent.model, sent.messages], ["claude-haiku-5-5", hi]);
valid = false; eq("settings the database rejects are dropped", (await call(hi))[1].method, null); valid = true;
stop = "refusal"; eq("a refusal is handled", (await call(hi))[1].method, null); stop = "end_turn";
eq("other websites can't use it", (await call(hi, "good", "https://evil.test"))[2], "https://tiobehpio.com");
eq("long chats are trimmed", turns(Array.from({ length: 21 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "a" })))?.length, 9);
