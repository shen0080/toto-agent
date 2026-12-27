// deno run -A tests/forum_bot_test.ts - the forum bot's checks, with stand-ins for the database and the AI services.
Deno.env.set("SUPABASE_URL", "https://db.test"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "k"); Deno.env.set("OPENROUTER_API_KEY", "ork"); Deno.env.set("CHAT_MODELS", "a/b:free,openai/gpt-paid");
Deno.env.set("CLOUDFLARE_ACCOUNT_ID", "acc"); Deno.env.set("CLOUDFLARE_AI_TOKEN", "cf");
const { handle } = await import("../supabase/functions/forum-bot/index.ts");
const eq = (label: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${label}: ${JSON.stringify(a)}`); console.log("ok:", label); };
let queue: any[] = [], said: any[] = [], answers: string[] = [], asked: any[] = [], busy = "";
globalThis.fetch = async (input: any, init?: any) => {
  const u = String(input.url ?? input);
  if (u.includes("forum_bot_next")) return Response.json(queue.splice(0));
  if (u.includes("forum_bot_says")) { const b = JSON.parse(init.body); said.push([b.p_id, b.p_verdict]); return new Response(null, { status: 204 }); }
  if (u.includes("openrouter") || u.includes("cloudflare")) {
    if (busy && (busy === "both" || u.includes(busy))) return Response.json({ error: { code: 429 } }, { status: 429 });
    asked.push(JSON.parse(init.body)); return Response.json({ choices: [{ message: { content: answers.shift() ?? '{"verdict":"ok"}' } }] });
  }
  throw Error("unexpected " + u);
};
const run = async (body: string, ...a: string[]) => { queue = [{ id: 7, title: "Dreams", start: "I saw a fish", reply: true, body }]; said = []; asked = []; answers = a.map((v) => v.startsWith("{") ? v : JSON.stringify({ verdict: v })); const r = await handle(new Request("https://f.test", { method: "POST" })); return [await r.json(), said, asked.length]; };
eq("a good post needs one look", await run("me too", "ok"), [{ checked: 1 }, [[7, "ok"]], 1]);
eq("only free models", asked[0].models, ["a/b:free"]);
eq("two looks agree", await run("buy my bags", "advertising", "advertising"), [{ checked: 1 }, [[7, "advertising"]], 2]);
eq("if they differ, a moderator decides", (await run("hmm", "off_topic", "ok"))[1], [[7, "unsure"]]);
eq("unsure is not a ban", (await run("hmm", "unsure"))[1], [[7, "unsure"]]);
eq("a cry for help goes to no AI", await run("I want to die", "off_topic"), [{ checked: 1 }, [[7, "care"]], 0]);
busy = "openrouter"; eq("Cloudflare steps in", (await run("me too", "ok"))[1], [[7, "ok"]]);
busy = "both"; eq("no answer, no verdict", await run("me too"), [{ checked: 0 }, [], 0]); busy = "";
eq("a made-up verdict is not used", (await run("me too", '{"verdict":"ban"}', "nonsense"))[1], []);
eq("nothing waiting", await (async () => { queue = []; return (await handle(new Request("https://f.test", { method: "POST" }))).json(); })(), { checked: 0 });
eq("only POST", (await handle(new Request("https://f.test"))).status, 405);
