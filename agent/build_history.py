"""Rebuild history_tickets.json: every method's ticket for draws 3095-4142, each made from earlier draws only.
Only needed if the file is lost. Then run invented_picks.py too, for the invented methods. Needs solar_activity.txt (see toto/astrophysics/solar.py)."""
import json, os, subprocess, sys, tempfile
from recipes import META, ROOT, STAT, rows
from toto_agent import WARMUP, load, replay
import streams

rs = [r for r in rows() if r['draw'] <= 4142]
M = load(os.path.join(ROOT, 'toto', 'toto_results_clean.csv'))[1][:len(rs)]
stat = replay(M)
with tempfile.TemporaryDirectory() as tmp:
    f = os.path.join(tmp, 'sky.json')
    subprocess.run([sys.executable, os.path.join(ROOT, 'agent', 'sky_tickets.py'), 'history', f], check=True)
    sky = json.load(open(f))
out = {}
for i, r in enumerate(rs[WARMUP:]):
    out[r['draw']] = {**{k: stat[k][i] for k in STAT}, **{k: streams.METHODS[k](r['date']) for k in META}, **sky[str(r['draw'])]}
json.dump(out, open(os.path.join(ROOT, 'agent', 'history_tickets.json'), 'w'), separators=(',', ':'))
print(len(out), 'draws')
import formula_draws; formula_draws.write(methods=True)                          # the same picks for members' formulas in the browser
