// Starts three workflows on GitHub, because GitHub's own timer runs hours late: clock.yml, which starts the site update if
// one is owed (agent/clock.py), train.yml, the hourly training, and test-methods.yml, which tests members' new methods on past
// draws. The database calls this every 10 minutes, every 5 from 6pm to midnight, and as soon as a member saves a method (migration past_ranking).
// It takes no input, leaves the first two alone until their gap has passed, and starts the third only while a method waits
// for its test and no run is waiting to start, so anyone may call it.
// GITHUB_UPDATE_KEY may only start this repository's workflows.
const WORKFLOWS = "https://api.github.com/repos/shen0080/toto-agent/actions/workflows/";
const GAPS: Record<string, number> = { "clock.yml": 4, "train.yml": 55 }; // minutes since the workflow's latest run
const env = (k: string) => Deno.env.get(k) ?? "";
let testing = 0; // when this copy last started a test, so that repeated calls can't start many
let asked = 0; // when this copy last asked GitHub, so repeated calls don't use up the key's hourly limit

export async function handle(req: Request): Promise<Response> {
  if (req.method !== "POST") return Response.json({ error: "Not allowed." }, { status: 405 });
  const key = Deno.env.get("GITHUB_UPDATE_KEY");
  if (!key) return Response.json({ error: "Not set up yet." }, { status: 503 });
  const github = (path: string, body?: unknown) => fetch(WORKFLOWS + path, {
    method: body ? "POST" : "GET", body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${key.trim()}`, Accept: "application/vnd.github+json", "User-Agent": "update-timer", "X-GitHub-Api-Version": "2022-11-28" },
  });
  const start = async (name: string) => {
    const seen = await github(`${name}/runs?per_page=1`);
    if (!seen.ok) throw new Error(`reading ${name} runs: ${seen.status}`);
    const last = (await seen.json()).workflow_runs[0];
    if (last && Date.now() - Date.parse(last.created_at) < GAPS[name] * 60_000) return "";
    const go = await github(`${name}/dispatches`, { ref: "main" });
    if (!go.ok) throw new Error(`starting ${name}: ${go.status}`);
    return name;
  };
  const test = async () => {
    if (Date.now() - testing < 5_000) return "";
    const secret = env("SUPABASE_SERVICE_ROLE_KEY") || Object.values<string>(JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}"))[0];
    if (!secret) return "";
    const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/untested`, { method: "POST", body: "{}", signal: AbortSignal.timeout(10_000),
      headers: { apikey: secret, "Content-Type": "application/json", ...(secret.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${secret}` }) } });
    if (!r.ok) throw new Error(`asking for untested methods: ${r.status}`);
    if (await r.json() !== true) return "";
    testing = Date.now();
    const seen = await github("test-methods.yml/runs?per_page=5");
    if (!seen.ok) throw new Error(`reading test-methods.yml runs: ${seen.status}`);
    // One that hasn't started yet will find this method. One that is under way may have looked already, so another waits behind it.
    if ((await seen.json()).workflow_runs.some((w: { status: string }) => ["queued", "pending", "waiting", "requested"].includes(w.status))) return "";
    const go = await github("test-methods.yml/dispatches", { ref: "main" });
    if (!go.ok) throw new Error(`starting test-methods.yml: ${go.status}`);
    return "test-methods.yml";
  };
  const timers = Date.now() - asked < 60_000 ? [] : Object.keys(GAPS);
  if (timers.length) asked = Date.now();
  const done = await Promise.allSettled([test(), ...timers.map(start)]); // one failing doesn't stop the others
  const failed = done.filter((d) => d.status === "rejected");
  for (const f of failed) console.error(String(f.reason)); // the status only: the key is never logged
  const started = done.flatMap((d) => d.status === "fulfilled" && d.value ? [d.value] : []);
  return Response.json({ started, failed: failed.length }, { status: failed.length ? 502 : 200 });
}

if (import.meta.main) Deno.serve(handle);
