// The agent that helps a signed-in member write a method. It can only answer with text and a set of method settings.
// It can't save anything, see other members, or change the site: the member presses Save, and the database checks the settings again.
import Anthropic from "npm:@anthropic-ai/sdk@1.25.0";
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { FORMAT, SYSTEM, toRules } from "./prompt.ts";

const EACH = Number(Deno.env.get("CHAT_PER_MEMBER") ?? 20); // messages a day for one member
const ALL = Number(Deno.env.get("CHAT_PER_DAY") ?? 500); // messages a day for everyone together
const ORIGINS = ["https://tiobehpio.com", "https://www.tiobehpio.com"];
const env = (k: string) => Deno.env.get(k) ?? "";
const secret = () => env("SUPABASE_SECRET_KEYS") ? JSON.parse(env("SUPABASE_SECRET_KEYS")).default : env("SUPABASE_SERVICE_ROLE_KEY");

type Turn = { role: "user" | "assistant"; content: string };
/** The last few turns, starting and ending with the member; null if the request isn't what the page sends. */
export function turns(x: unknown): Turn[] | null {
  if (!Array.isArray(x) || !x.length || x.length > 200) return null;
  const t = x.slice(-9).map((m) => ({ role: m?.role, content: m?.content }));
  while (t.length && t[0].role !== "user") t.shift();
  const ok = t.every((m, i) => m.role === (i % 2 ? "assistant" : "user") && typeof m.content === "string" && m.content.trim() && m.content.length <= (i % 2 ? 3000 : 1000));
  return ok && t.length % 2 ? t as Turn[] : null;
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

  const { data: left, error } = await db.rpc("use_chat", { p_user: user.id, p_each: EACH, p_all: ALL });
  if (error) { console.error(error.message); return say(500, { error: "The agent can't answer right now." }); }
  if (left === -2) return say(403, { error: "Please choose a display name first." });
  if (left < 0) return say(429, { error: "That's all the messages for today. You can still build a method with the form." });

  try {
    const r = await new Anthropic().messages.create({
      model: "claude-haiku-5-5", max_tokens: 4000, system: SYSTEM, messages,
      output_config: { effort: "low", format: FORMAT },
    });
    if (r.stop_reason !== "end_turn") return say(200, { reply: "I can't help with that one. Tell me which signs, patterns or numbers you'd like your method to use.", method: null, left });
    const out = JSON.parse(r.content.flatMap((b) => b.type === "text" ? [b.text] : []).join(""));
    let method = out.method && { name: String(out.method.name).slice(0, 40), rules: toRules(out.method) };
    if (method) {
      const { data: ok } = await db.rpc("rules_ok", { r: method.rules });
      if (!ok) method = null;
    }
    return say(200, { reply: String(out.reply).slice(0, 3000), method, left });
  } catch (e) {
    console.error(e instanceof Error ? e.name : "error"); // never the member's words
    return say(502, { error: "The agent can't answer right now. You can still build a method with the form." });
  }
}

if (import.meta.main) Deno.serve(handle);
