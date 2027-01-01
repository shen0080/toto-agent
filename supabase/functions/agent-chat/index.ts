// The agent that helps a signed-in member write a method. It can only answer with text and a set of method settings.
// It can't save anything, see other members, or change the site: the member presses Save, and the database checks the settings again.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { type Turn, answer } from "./answer.ts";
import { writeFormula } from "./formula.ts";
import { CARE, GAME, type Game, HELP } from "./prompt.ts";

const EACH = Number(Deno.env.get("CHAT_PER_MEMBER") ?? 10); // messages a day for one member
const ALL = Number(Deno.env.get("CHAT_PER_DAY") ?? 100); // for everyone together, so the microphone keeps most of Cloudflare's free allowance
const EACH_FORMULA = Number(Deno.env.get("FORMULAS_PER_MEMBER") ?? 10), ALL_FORMULAS = Number(Deno.env.get("FORMULAS_PER_DAY") ?? 30); // a formula takes up to about 230 of Cloudflare's 10,000 free units a day
const ORIGINS = ["https://tiobehpio.com", "https://www.tiobehpio.com"];
const env = (k: string) => Deno.env.get(k) ?? "";
const secret = () => env("SUPABASE_SERVICE_ROLE_KEY") || Object.values<string>(JSON.parse(env("SUPABASE_SECRET_KEYS")))[0];

/** The last few turns, starting and ending with the member; null if the request isn't what the page sends. */
export function turns(x: unknown, longest = 3000): Turn[] | null {
  if (!Array.isArray(x) || !x.length || x.length > 200) return null;
  const t = x.slice(-9).map((m) => ({ role: m?.role, content: m?.content }));
  while (t.length && t[0].role !== "user") t.shift();
  const ok = t.every((m, i) => m.role === (i % 2 ? "assistant" : "user") && typeof m.content === "string" && m.content.trim() && m.content.length <= (i % 2 ? longest : 1000));
  return ok && t.length % 2 ? t as Turn[] : null;
}

/** A connected AI agent's token carries a client_id. It must not use up its member's messages. getUser has already checked the signature. */
export function fromAgent(req: Request): boolean {
  try { return "client_id" in JSON.parse(atob(req.headers.get("authorization")!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { return true; }
}

export async function handle(req: Request): Promise<Response> {
  const origin = req.headers.get("origin") ?? "";
  const headers = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Vary": "Origin" };
  const say = (status: number, body: unknown) => Response.json(body, { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return say(405, { error: "Not allowed." });

  const db = createClient(env("SUPABASE_URL"), secret(), { auth: { persistSession: false } });
  const { data: { user } } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /, ""));
  if (!user || fromAgent(req)) return say(401, { error: "Please sign in." });
  const text = await req.text();
  let messages: Turn[] | null = null, game: Game = "toto", formula = false;
  try { if (text.length < 40000) { const x = JSON.parse(text); formula = x.want === "formula"; messages = turns(x.messages, formula ? 9000 : 3000); if (x.game === "4d") game = "4d"; } } catch { /* answered below */ }
  if (!messages) return say(400, { error: "Please keep each message under 1,000 characters." });

  if (CARE.test(messages.at(-1)!.content)) return say(200, { reply: HELP, method: null, code: null, left: EACH }); // never left to the model

  if (formula) { // the page checks that it runs, and the database checks the rest when the member saves it
    const { data: left, error } = await db.rpc("use_formula", { p_user: user.id, p_each: EACH_FORMULA, p_all: ALL_FORMULAS });
    if (error) { console.error(error.message); return say(500, { error: "The AI can't answer right now. Please try again in a minute." }); }
    if (left === -2) return say(403, { error: "Please choose a display name first." });
    if (left < 0) return say(429, { error: "That's all the AI can write today. You can still mix the ingredients yourself." });
    try { return say(200, { ...await writeFormula(messages), left }); } catch (e) {
      console.error("formula", (e as { status?: number }).status ?? (e instanceof Error ? e.name : "error")); // never the member's words
      return say(502, { error: "The AI can't answer right now. Please try again in a minute." });
    }
  }

  const { data: left, error } = await db.rpc("use_chat", { p_user: user.id, p_each: EACH, p_all: ALL });
  if (error) { console.error(error.message); return say(500, { error: "The agent can't answer right now." }); }
  if (left === -2) return say(403, { error: "Please choose a display name first." });
  if (left < 0) return say(429, { error: "That's all the messages for today. You can still build a method with the form." });

  try {
    const out = await answer(messages, game);
    if (!out) return say(200, { reply: "I can't help with that one. Tell me which signs, patterns or numbers you'd like your method to use.", method: null, left });
    let method = out.method;
    if (method) {
      const { data: ok } = await db.rpc(GAME[game].ok, { r: method.rules });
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
