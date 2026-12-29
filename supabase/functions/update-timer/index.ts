// Starts two workflows on GitHub, because GitHub's own timer runs hours late: clock.yml, which starts the site update if
// one is owed (agent/clock.py), and train.yml, the hourly training. The database calls this every 10 minutes.
// It takes no input and leaves a workflow alone until its gap has passed, so anyone may call it.
// GITHUB_UPDATE_KEY may only start this repository's workflows.
const WORKFLOWS = "https://api.github.com/repos/shen0080/toto-agent/actions/workflows/";
const GAPS: Record<string, number> = { "clock.yml": 9, "train.yml": 55 }; // minutes since the workflow's latest run
let asked = 0; // when this copy last asked GitHub, so repeated calls don't use up the key's hourly limit

export async function handle(req: Request): Promise<Response> {
  if (req.method !== "POST") return Response.json({ error: "Not allowed." }, { status: 405 });
  const key = Deno.env.get("GITHUB_UPDATE_KEY");
  if (!key) return Response.json({ error: "Not set up yet." }, { status: 503 });
  if (Date.now() - asked < 60_000) return Response.json({ started: [] });
  asked = Date.now();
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
  const done = await Promise.allSettled(Object.keys(GAPS).map(start)); // one failing doesn't stop the other
  const failed = done.filter((d) => d.status === "rejected");
  for (const f of failed) console.error(String(f.reason)); // the status only: the key is never logged
  const started = done.flatMap((d) => d.status === "fulfilled" && d.value ? [d.value] : []);
  return Response.json({ started, failed: failed.length }, { status: failed.length ? 502 : 200 });
}

if (import.meta.main) Deno.serve(handle);
