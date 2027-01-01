"""The numbers of a member's method that has its own formula. Node runs the site's own scripts (run_formula.js), so they equal what the member saw.
The formula is never run as code: site/formula.js reads it and works it out, with a limit on steps. The process gets no keys."""
import json, os, subprocess
from recipes import ROOT, rows


def tickets(rules, nexts, birth=None, seconds=240):
    """A sorted ticket, or None, for each draw in nexts: dict(draw, date, tickets, parts), as in site/data.json. birth is (pillars, luck), for bazi.WAYS only."""
    ask = dict(rules=rules, nexts=nexts, birth=birth and dict(bazi=birth[0], luck=birth[1]), rows=[[r['draw'], str(r['date']), r['win'], r['extra']] for r in rows()])
    try: r = subprocess.run(['node', os.path.join(ROOT, 'agent', 'run_formula.js')], input=json.dumps(ask, default=int), capture_output=True, text=True, timeout=seconds, env=dict(PATH=os.environ['PATH']))
    except subprocess.TimeoutExpired: print('a formula took too long'); return [None]*len(nexts)
    if r.returncode: raise RuntimeError('run_formula.js failed: '+r.stderr[-500:])
    return json.loads(r.stdout)
