// Gets an answer from a free Gemma model: OpenRouter first, then Cloudflare Workers AI if OpenRouter is busy or not set up.
import { GAME, type Game } from "./prompt.ts";

export type Turn = { role: "user" | "assistant"; content: string };
const env = (k: string) => Deno.env.get(k) ?? "";
type Service = { name: string; url: string; key: string; body: Record<string, unknown>; wait: number };

function services(): Service[] {
  // On OpenRouter only models marked free are ever used, so a changed setting can't start a bill.
  const models = (env("CHAT_MODELS") || "google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free").split(",").map((m) => m.trim()).filter((m) => m.endsWith(":free"));
  return [
    { name: "OpenRouter", url: "https://openrouter.ai/api/v1/chat/completions", key: models.length ? env("OPENROUTER_API_KEY") : "", body: { models, reasoning: { enabled: false } }, wait: 25_000 },
    { name: "Cloudflare", url: `https://api.cloudflare.com/client/v4/accounts/${env("CLOUDFLARE_ACCOUNT_ID")}/ai/v1/chat/completions`, key: env("CLOUDFLARE_AI_TOKEN"),
      body: { model: "@cf/google/gemma-4-26b-a4b-it", chat_template_kwargs: { enable_thinking: false } }, wait: 45_000 },
  ].filter((s) => s.key);
}
/** The answer as text, or null if the model declined. Throws with the status if the service didn't answer. */
async function ask(s: Service, messages: Turn[], game: Game): Promise<string | null> {
  const r = await fetch(s.url, {
    method: "POST", headers: { Authorization: `Bearer ${s.key}`, "Content-Type": "application/json", "X-Title": "TOTO Prediction" }, signal: AbortSignal.timeout(s.wait),
    body: JSON.stringify({ ...s.body, max_tokens: 2000, messages: [{ role: "system", content: GAME[game].system }, ...messages], response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: GAME[game].format } } }),
  });
  const out = await r.json().catch(() => ({})), choice = out.choices?.[0], bad = out.error ?? choice?.error;
  if (!r.ok || bad || !choice) throw Object.assign(Error(s.name), { status: Number(bad?.code) || r.status });
  return choice.finish_reason === "stop" ? String(choice.message?.content ?? "") : null;
}
/** These models don't always keep to the format, so anything that isn't a sound method is dropped and only the reply is shown. */
export function parse(text: string, game: Game = "toto") {
  if (!text.trim()) throw Error("empty");
  if (!text.includes("{")) return { reply: text.trim(), method: null };
  const out = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  if (!out.reply) throw Error("no reply");
  let method = null;
  try { if (out.method) method = { name: String(out.method.name).slice(0, 40), rules: GAME[game].rules(out.method) }; } catch { /* no method */ }
  return { reply: String(out.reply).trim(), method };
}
export async function answer(messages: Turn[], game: Game = "toto", by?: (name: string) => void) {
  let last: unknown = Error("no service is set up");
  for (const s of services()) {
    try {
      const text = await ask(s, messages, game), out = text === null ? null : parse(text, game);
      by?.(s.name);
      return out;
    } catch (e) {
      last = e;
      console.error(s.name, (e as { status?: number }).status ?? (e instanceof Error ? e.name : "error")); // never the member's words
    }
  }
  throw last;
}
