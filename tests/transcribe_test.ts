// deno run -A tests/transcribe_test.ts - the speech service's checks, with a stand-in for Cloudflare.
Deno.env.set("CLOUDFLARE_ACCOUNT_ID", "acc"); Deno.env.set("CLOUDFLARE_AI_TOKEN", "k");
const { handle, tooMany } = await import("../supabase/functions/transcribe/index.ts");
const eq = (label: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${label}: ${JSON.stringify(a)}`); console.log("ok:", label); };
let status = 200, asked: any[] = [], hears = ["zh"];
globalThis.fetch = async (u: any, init?: any) => {
  if (!String(u).includes("/accounts/acc/ai/run/@cf/openai/whisper-large-v3-turbo")) throw Error("unexpected " + u);
  const body = JSON.parse(init.body); asked.push(body);
  return Response.json({ result: { text: body.language ?? "我梦见一条蛇", transcription_info: { language: hears.shift() } } }, { status });
};
const wav = (s: number, rate = 16000) => { const b = new Uint8Array(44 + s * 32000), v = new DataView(b.buffer); [..."RIFF"].forEach((c, i) => b[i] = c.charCodeAt(0)); [..."WAVE"].forEach((c, i) => b[8 + i] = c.charCodeAt(0)); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint16(34, 16, true); return b; };
let who = 0;
const call = async (body: BodyInit, page = "en", origin = "https://tiobehpio.com") => { const r = await handle(new Request(`https://f.test/?page=${page}`, { method: "POST", headers: { origin, "x-forwarded-for": `1.1.1.${who++}` }, body })); return [r.status, await r.json()] as const; };
eq("other websites can't use it", (await call(wav(2), "en", "https://evil.test"))[0], 403);
eq("too long", (await call(wav(70)))[0], 400);
eq("not a recording", (await call("hello ".repeat(3000)))[0], 400);
eq("wrong kind of recording", (await call(wav(2, 44100)))[0], 400);
eq("nothing sent to Cloudflare so far", asked.length, 0);
eq("Mandarin", await call(wav(2)), [200, { text: "我梦见一条蛇", language: "zh" }]);
eq("the language isn't forced", asked[0].language, undefined);
hears = ["ms", "en"]; eq("a third language falls back to the page's", (await call(wav(2), "zh"))[1], { text: "zh", language: "zh" });
status = 429; eq("the free minutes are used up", await call(wav(2)), [429, { error: "day_full" }]);
status = 500; eq("Cloudflare is down", (await call(wav(2)))[0], 502);
eq("one visitor can't use it all", [Array.from({ length: 13 }, () => tooMany("x")).at(-1), tooMany("x", Date.now() + 11 * 60_000)], [true, false]);
Deno.env.delete("CLOUDFLARE_AI_TOKEN"); eq("off without its key", (await call(wav(2)))[0], 503);
