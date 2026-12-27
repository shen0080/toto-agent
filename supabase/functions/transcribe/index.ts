// Turns a spoken dream into text, in English or Mandarin. Whisper, run by Cloudflare Workers AI, works out the language itself.
// Nothing is saved: the recording goes to Cloudflare, the text goes back to the page, and only the kind of error is logged.
import { encodeBase64 } from "jsr:@std/encoding@1/base64";

const ORIGINS = ["https://tiobehpio.com", "https://www.tiobehpio.com"];
const MAX_BYTES = 44 + 61 * 32000; // a minute of 16 kHz, 16-bit, one-channel WAV
const EACH = 12, WINDOW = 10 * 60_000; // recordings for one visitor in ten minutes
const env = (k: string) => Deno.env.get(k) ?? "";
const seen = new Map<string, number[]>(); // kept in memory only, and forgotten when the function sleeps

export function tooMany(who: string, now = Date.now()): boolean {
  if (seen.size > 5000) seen.clear();
  const recent = (seen.get(who) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length < EACH) recent.push(now); else return true;
  seen.set(who, recent);
  return false;
}
/** The page always sends 16 kHz, 16-bit, one-channel WAV. Anything else isn't from the page. */
export function isRecording(b: Uint8Array): boolean {
  if (b.length < 44 + 8000 || b.length > MAX_BYTES) return false;
  const v = new DataView(b.buffer, b.byteOffset), tag = (i: number) => String.fromCharCode(...b.subarray(i, i + 4));
  return tag(0) === "RIFF" && tag(8) === "WAVE" && v.getUint16(22, true) === 1 && v.getUint32(24, true) === 16000 && v.getUint16(34, true) === 16;
}
async function whisper(audio: string, language?: string) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env("CLOUDFLARE_ACCOUNT_ID")}/ai/run/@cf/openai/whisper-large-v3-turbo`, {
    method: "POST", headers: { Authorization: `Bearer ${env("CLOUDFLARE_AI_TOKEN")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ audio, vad_filter: true, condition_on_previous_text: false, ...(language ? { language } : {}) }), signal: AbortSignal.timeout(40_000),
  });
  if (!r.ok) throw Object.assign(Error(`Cloudflare ${r.status}`), { status: r.status });
  const { result } = await r.json();
  return { text: String(result?.text ?? "").trim().slice(0, 3000), language: String(result?.transcription_info?.language ?? "") };
}

export async function handle(req: Request): Promise<Response> {
  const origin = req.headers.get("origin") ?? "";
  const headers = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Vary": "Origin" };
  const say = (status: number, body: unknown) => Response.json(body, { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST" || !ORIGINS.includes(origin)) return say(403, { error: "not_allowed" });
  if (!env("CLOUDFLARE_ACCOUNT_ID") || !env("CLOUDFLARE_AI_TOKEN")) return say(503, { error: "off" });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return say(413, { error: "too_long" });
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (!isRecording(bytes)) return say(400, { error: "not_a_recording" });
  if (tooMany((req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim())) return say(429, { error: "too_many" });
  try {
    const audio = encodeBase64(bytes);
    let heard = await whisper(audio);
    // A short or accented recording can be taken for a third language. Then the language of the page decides.
    if (heard.text && heard.language && !["en", "zh"].includes(heard.language)) {
      const page = new URL(req.url).searchParams.get("page") === "zh" ? "zh" : "en";
      heard = { ...await whisper(audio, page), language: page };
    }
    return say(200, heard);
  } catch (e) {
    console.error(e instanceof Error ? e.message.slice(0, 40) : "error"); // never the visitor's words
    return say((e as { status?: number }).status === 429 ? 429 : 502, { error: (e as { status?: number }).status === 429 ? "day_full" : "failed" });
  }
}

if (import.meta.main) Deno.serve(handle);
