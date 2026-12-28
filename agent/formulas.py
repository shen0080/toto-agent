"""The agent's search for formulas of its own (recursive self-improvement). Runs as a separate process, because
the sky modules it needs share file names with other methods. Building blocks and the search are in toto/rsi/.

    python3 agent/formulas.py search DRAW memory.json out.json    after a scored draw: test BUDGET new formulas on past draws
    python3 agent/formulas.py ticket DRAW DATE formula.json out.json    12 numbers for the next draw, best first

A formula is a list such as ["add", "gap", ["mirror", "hot_20"]], never code. The memory it keeps between draws is
its 60 best formulas, how much it favours each block, and which kinds of change have worked. Draws 4143 to 4246 are
set aside for the final check: they count as history for later draws, but no formula is ever scored on them.
"""
import datetime as dt, json, os, sys
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'toto', 'rsi'))
import data, features, rsi

BUDGET, SEALED = 5000, range(4143, 4247)
np.seterr(all='ignore')                                       # some made-up formulas overflow; their tickets are still valid
AVERAGE = 36/49


def named(f, names): return names[f] if isinstance(f, int) else [f[0], *(named(x, names) for x in f[1:])]
def coded(f, names): return names.index(f) if isinstance(f, str) else (f[0], *(coded(x, names) for x in f[1:]))
def ties(ids): return np.array([np.random.default_rng([i, 6]).random(49) for i in ids], np.float32)*1e-3


def search(draw, memory):
    """Learn from the newest draw, then look for better formulas. Returns (memory, best formula or None)."""
    ids, days, M, X = data.load(0); assert ids[-1] == draw, f'the results end at draw {ids[-1]}, not {draw}'
    names, _, F = features.build(M, X, days, ids, extra=True); tie = ties(ids); use = np.array([k >= rsi.WARMUP and i not in SEALED for k, i in enumerate(ids)])
    a = rsi.Agent(len(names), draw)
    if memory:
        a.w = np.array([memory['blocks'].get(n, 1.) for n in names]); a.mv = np.array(memory['moves'])
        a.pop = [(0., coded(f, names)) for f in memory['best']]
        if use[-1]:                                          # these formulas were chosen before this draw, so it is a fair lesson, but a small one
            hits = [float(rsi.matches(rsi.tickets(f, F[-1:], tie[-1:]), M[-1:])[0]) for _, f in a.pop[:20]]
            a.learn([(f, AVERAGE+(h-AVERAGE)/50) for (_, f), h in zip(a.pop, hits)])
    rsi.BUDGET = BUDGET; f, average, n = a.revise(F[use], M[use], tie[use])
    got = rsi.matches(rsi.tickets(f, F[use], tie[use]), M[use])
    return dict(blocks=dict(zip(names, map(float, a.w))), moves=[float(x) for x in a.mv], best=[named(g, names) for _, g in a.pop], tested=(memory or {}).get('tested', 0)+n), \
        dict(formula=named(f, names), wins=int((got >= 3).sum()), draws=len(got), average=average)


def ticket(draw, day, formula):
    ids, days, M, X = data.load(0); assert draw == ids[-1]+1, 'an earlier result is missing'
    z = np.zeros((1, 49), np.int64); names, _, F = features.build(np.r_[M, z], np.r_[X, z], days+[day], ids+[draw], extra=True)
    v = rsi.values(coded(formula, names), F[-1:])[0]+ties([draw])[0]
    return [int(i)+1 for i in np.argsort(-v)[:12]]


if __name__ == '__main__':
    read = lambda p: json.load(open(p))
    if sys.argv[1] == 'search': m, b = search(int(sys.argv[2]), read(sys.argv[3])); out = dict(memory=m, found=b)
    else: out = ticket(int(sys.argv[2]), dt.date.fromisoformat(sys.argv[3]), read(sys.argv[4]))
    with open(sys.argv[-1], 'w') as f: json.dump(out, f)
