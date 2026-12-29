// Starts clock.yml on GitHub, which starts the site update if one is owed (agent/clock.py). The database calls this every
// 10 minutes, because GitHub's own timer runs hours late. It takes no input and looks at most once every 9 minutes,
// so anyone may call it. GITHUB_UPDATE_KEY may only start this repository's workflows.
const CLOCK = "https://api.github.com/repos/shen0080/toto-agent/actions/workflows/clock.yml/";
const GAP = 9 * 60_000;
let asked = 0; // when this copy last asked GitHub, so repeated calls don't use up the key's hourly limit

export async function handle(req: Request): Promise<Response> {
  if (req.method !== "POST") return Response.json({ error: "Not allowed." }, { status: 405 });
  const key = Deno.env.get("GITHUB_UPDATE_KEY");
  if (!key) return Response.json({ error: "Not set up yet." }, { status: 503 });
  if (Date.now() - asked < 60_000) return Response.json({ started: false });
  asked = Date.now();
  const github = (path: string, body?: unknown) => fetch(CLOCK + path, {
    method: body ? "POST" : "GET", body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${key.trim()}`, Accept: "application/vnd.github+json", "User-Agent": "update-timer", "X-GitHub-Api-Version": "2022-11-28" },
  });
  try {
    const seen = await github("runs?per_page=1");
    if (!seen.ok) throw new Error(`reading runs: ${seen.status}`);
    const last = (await seen.json()).workflow_runs[0];
    if (last && Date.now() - Date.parse(last.created_at) < GAP) return Response.json({ started: false });
    const go = await github("dispatches", { ref: "main" });
    if (!go.ok) throw new Error(`starting the clock: ${go.status}`);
    return Response.json({ started: true });
  } catch (e) {
    console.error(String(e)); // the status only: the key is never logged
    return Response.json({ error: "GitHub did not accept the request." }, { status: 502 });
  }
}

if (import.meta.main) Deno.serve(handle);
