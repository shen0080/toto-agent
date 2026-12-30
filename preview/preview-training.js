/* PREVIEW ONLY. The preview can't reach GitHub, so it reads a saved copy of the training files, with each game's hourly runs in one file (runs-<game>.json).
   The countdown is moved to the current hour to show how it looks. */
{ const real = window.fetch, BASE = 'https://raw.githubusercontent.com/shen0080/toto-agent/';
  window.fetch = async (url, o) => { url = String(url); if (!url.startsWith(BASE)) return real(url, o);
    if (url.endsWith('/debate.json')) return real('training/debate.json', o);
    const file = url.slice((BASE + 'training/').length), run = file.match(/^runs\/(.+)\/(.+)\.json$/);
    const r = await real('training/' + (run ? `runs-${run[1]}.json` : file), o); if (!r.ok) return r; let d = await r.json(); const H = 36e5;
    if (run) { d = d[run[2]]; if (!d) return new Response('', {status: 404}); }
    else if (d.last) { let s = +new Date(d.last.started); while (Date.now() - s > 50 * 6e4) s += H; d.last.started = new Date(s).toISOString(); }
    return new Response(JSON.stringify(d), {headers: {'content-type': 'application/json'}}); }; }
