// The agent that helps a signed-in member write a method. It can only answer with text and a set of method settings.
// It can't save anything, see other members, or change the site: the member presses Save, and the database checks the settings again.
import Anthropic from "npm:@anthropic-ai/sdk@1.25.0";
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { CARE, FORMAT, HELP, SYSTEM, toRules } from "./prompt.ts";

// Two ways to answer: free models on OpenRouter, if OPENROUTER_API_KEY is saved, or else Claude, which costs money.
const FREE = !!Deno.env.get("OPENROUTER_API_KEY");
const EACH = Number(Deno.env.get("CHAT_PER_MEMBER") ?? (FREE ? 10 : 20)); // messages a day for one member
const ALL = Number(Deno.env.get("CHAT_PER_DAY") ?? (FREE ? 45 : 500)); // for everyone together; OpenRouter allows 50 free ones a day
// Tried in this order. Only models marked free are ever used, so a changed setting can't start a bill.
const MODELS = (Deno.env.get("CHAT_MODELS") ?? "google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free").split(",").map((m) => m.trim()).filter((m) => m.endsWith(":free"));
const ORIGINS = ["https://tiobehpio.com", "https://www.tiobehpio.com"];
const env = (k: string) => Deno.env.get(k) ?? "";
const secret = () => env("SUPABASE_SERVICE_ROLE_KEY") || Object.values<string>(JSON.parse(env("SUPABASE_SECRET_KEYS")))[0];

type Turn = { role: "user" | "assistant"; content: string };
/** The last few turns, starting and ending with the member; null if the request isn't what the page sends. */
export function turns(x: unknown): Turn[] | null {
  if (!Array.isArray(x) || !x.length || x.length > 200) return null;
  const t = x.slice(-9).map((m) => ({ role: m?.role, content: m?.content }));
  while (t.length && t[0].role !== "user") t.shift();
  const ok = t.every((m, i) => m.role === (i % 2 ? "assistant" : "user") && typeof m.content === "string" && m.content.trim() && m.content.length <= (i % 2 ? 3000 : 1000));
  return ok && t.length % 2 ? t as Turn[] : null;
}

/** The model's answer as text, or null if it declined. Throws with the status if the service didn't answer. */
async function ask(messages: Turn[]): Promise<string | null> {
  if (FREE) {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST", headers: { Authorization: `Bearer ${env("OPENROUTER_API_KEY")}`, "Content-Type": "application/json", "HTTP-Referer": ORIGINS[0], "X-Title": "TOTO Prediction" },
      body: JSON.stringify({ models: MODELS, max_tokens: 4000, messages: [{ role: "system", content: SYSTEM }, ...messages], provider: { require_parameters: true },
        response_format: { type: "json_schema", json_schema: { name: "answer", strict: true, schema: FORMAT.schema } } }),
      signal: AbortSignal.timeout(60_000),
    });
    const out = await r.json().catch(() => ({})), choice = out.choices?.[0], bad = out.error ?? choice?.error;
    if (!r.ok || bad || !choice) throw Object.assign(Error(`OpenRouter ${bad?.code ?? r.status}`), { status: Number(bad?.code ?? r.status) });
    return choice.finish_reason === "stop" ? String(choice.message?.content ?? "") : null;
  }
  const r = await new Anthropic().messages.create({
    model: "claude-haiku-5-5", max_tokens: 4000, system: SYSTEM, messages, output_config: { effort: "low", format: FORMAT },
  });
  return r.stop_reason === "end_turn" ? r.content.flatMap((b) => b.type === "text" ? [b.text] : []).join("") : null;
}
/** Free models don't always keep to the format, so anything that isn't a sound method is dropped and only the reply is shown. */
export function parse(text: string) {
  if (!text.includes("{")) return { reply: text.trim(), method: null };
  const out = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  let method = null;
  try { if (out.method) method = { name: String(out.method.name).slice(0, 40), rules: toRules(out.method) }; } catch { /* no method */ }
  return { reply: String(out.reply ?? "").trim(), method };
}

export async function handle(req: Request): Promise<Response> {
  const origin = req.headers.get("origin") ?? "";
  const headers = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
  const say = (status: number, body: unknown) => Response.json(body, { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return say(405, { error: "Not allowed." });

  const db = createClient(env("SUPABASE_URL"), secret(), { auth: { persistSession: false } });
  const { data: { user } } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
  if (!user) return say(401, { error: "Please sign in." });
  const text = await req.text();
  let messages: Turn[] | null = null;
  try { if (text.length < 40000) messages = turns(JSON.parse(text).messages); } catch { /* answered below */ }
  if (!messages) return say(400, { error: "Please keep each message under 1,000 characters." });

  if (CARE.test(messages.at(-1)!.content)) return say(200, { reply: HELP, method: null, left: EACH }); // never left to the model

  const { data: left, error } = await db.rpc("use_chat", { p_user: user.id, p_each: EACH, p_all: ALL });
  if (error) { console.error(error.message); return say(500, { error: "The agent can't answer right now." }); }
  if (left === -2) return say(403, { error: "Please choose a display name first." });
  if (left < 0) return say(429, { error: "That's all the messages for today. You can still build a method with the form." });

  try {
    const text = await ask(messages);
    if (text === null) return say(200, { reply: "I can't help with that one. Tell me which signs, patterns or numbers you'd like your method to use.", method: null, left });
    const out = parse(text);
    if (!out.reply) throw Error("empty answer");
    let method = out.method;
    if (method) {
      const { data: ok } = await db.rpc("rules_ok", { r: method.rules });
      if (!ok) method = null;
    }
    return say(200, { reply: out.reply.slice(0, 3000), method, left });
  } catch (e) {
    const status = (e as { status?: number }).status;
    console.error(status ?? (e instanceof Error ? e.name : "error")); // never the member's words
    if (status === 429) return say(429, { error: "The agent is busy. Please try again in a minute, or build a method with the form." });
    return say(502, { error: "The agent can't answer right now. You can still build a method with the form." });
  }
}

if (import.meta.main) Deno.serve(handle);
