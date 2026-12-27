// Reads forum posts nobody has judged yet and hides the ones that break the rules. The database bans their authors.
// The database wakes it after every post and every 5 minutes. It takes no input and returns only a count, so anyone may call it.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { judge, type Post } from "./judge.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const secret = () => env("SUPABASE_SERVICE_ROLE_KEY") || Object.values<string>(JSON.parse(env("SUPABASE_SECRET_KEYS")))[0];
const ALL = Number(Deno.env.get("FORUM_BOT_PER_DAY") ?? 300); // posts a day, so the chat and the microphone keep most of the free allowance

export async function handle(req: Request): Promise<Response> {
  if (req.method !== "POST") return Response.json({ error: "Not allowed." }, { status: 405 });
  const db = createClient(env("SUPABASE_URL"), secret(), { auth: { persistSession: false } });
  let checked = 0;
  for (let round = 0; round < 4; round++) {
    const { data, error } = await db.rpc("forum_bot_next", { p_all: ALL });
    if (error) { console.error(error.code); return Response.json({ error: "Not ready." }, { status: 503 }); }
    if (!data.length) break;
    await Promise.all((data as Post[]).map(async (p) => {
      try {
        const { error } = await db.rpc("forum_bot_says", { p_id: p.id, p_verdict: await judge(p) });
        if (error) console.error(error.code); else checked++;
      } catch { /* stays waiting, and is tried again later */ }
    }));
  }
  return Response.json({ checked });
}

if (import.meta.main) Deno.serve(handle);
