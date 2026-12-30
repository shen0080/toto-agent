"""The agent's search for formulas of its own (recursive self-improvement). Runs as a separate process, because
the sky modules it needs share file names with other methods. Building blocks and the search are in toto/rsi/.

    python3 agent/formulas.py search DRAW memory.json out.json    after a scored draw: test BUDGET new formulas on past draws
    python3 agent/formulas.py ticket DRAW DATE formula.json out.json    12 numbers for the next draw, best first
    python3 agent/formulas.py ticket DRAW DATE GAME formula.json out.json    the same for a Malaysian game: star, power or supreme
                                                                  or for 4D, a 4-digit number: 4d-singapore, 4d-magnum, 4d-sportstoto or 4d-damacai

A formula is a list such as ["add", "gap", ["mirror", "hot_20"]], never code. The memory it keeps between draws is
its 60 best formulas, how much it favours each block, and which kinds of change have worked. Draws 4143 to 4246 are
set aside for the final check: they count as history for later draws, but no formula is ever scored on them. Each
Malaysian game has its own such draws (malaysia/games.py), its own results and its own formulas.
"""
import datetime as dt, json, os, sys
from types import SimpleNamespace
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'toto', 'rsi')); sys.path.append(os.path.join(ROOT, 'malaysia'))
import data, features, invented, rsi
from games import FIRST_LIVE, TOTO
sys.path.append(os.path.join(ROOT, 'fourd'))
import formula4d

BUDGET, SEALED = 5000, range(4143, 4247)
np.seterr(all='ignore')                                       # some made-up formulas overflow; their tickets are still valid
AVERAGE = 36/49


def named(f, names): return names[f] if isinstance(f, int) else [f[0], *(named(x, names) for x in f[1:])]
def coded(f, names): return names.index(f) if isinstance(f, str) else (f[0], *(coded(x, names) for x in f[1:]))
def ties(ids, n=49): return np.array([np.random.default_rng([i, 6] if n == 49 else [i, 6, n]).random(n) for i in ids], np.float32)*1e-3



def debated(kind, names):
    """The formulas a replay starts with, from the debate between AI models. A game without a bonus ball leaves out those that need it."""
    with open(os.path.join(ROOT, 'agent', 'debate.json')) as f: d = json.load(f)[kind]
    known = lambda f: f in names if isinstance(f, str) else all(map(known, f[1:]))
    return [(0., coded(x['formula'], names)) for x in d if known(x['formula'])]


def lottery(game='singapore'):
    """One game's results, oldest first. ids number the draws: Singapore's own numbers, or for a Malaysian game the day it
    was drawn, counted in days. keys are how the site names a draw. X is None for a game without a bonus ball."""
    if game == 'singapore':
        ids, days, M, X = data.load(0); keys, sealed = ids, np.array([i in SEALED for i in ids])
    else:
        from build_results import read
        r = read(game); keys = sorted(r); days = [dt.date.fromisoformat(r[k]['date']) for k in keys]; ids = [d.toordinal() for d in days]
        M = np.zeros((len(keys), TOTO[game]['balls']), np.int64); X = M.copy() if TOTO[game]['bonus'] else None
        for i, k in enumerate(keys):
            M[i, np.array(r[k]['win'])-1] = 1
            if X is not None: X[i, r[k]['bonus']-1] = 1
        sealed = np.array([TOTO[game]['tested_to'] < k < FIRST_LIVE for k in keys])
    return SimpleNamespace(game=game, n=M.shape[1], ids=ids, days=days, keys=keys, M=M, X=X, sealed=sealed)


def blocks_of(g):
    """How many building blocks the formulas of a game have."""
    return len(features.FAMILY)-(len(features.BONUS) if g.X is None else 0)+len(features.calendar(g.days[:3], g.ids[:3], g.n))+len(invented.ALL)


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


def ticket(draw, day, formula, game='singapore'):
    if game in formula4d.GAMES: return formula4d.ticket(draw, day, formula, game, coded)
    g = lottery(game); z = np.zeros((1, g.n), np.int64)
    if game == 'singapore': assert draw == g.ids[-1]+1, 'an earlier result is missing'; new = draw
    else: assert draw > g.keys[-1], 'this draw has a result already'; new = day.toordinal()
    names, _, F = features.build(np.r_[g.M, z], None if g.X is None else np.r_[g.X, z], g.days+[day], g.ids+[new], extra=True)
    v = rsi.values(coded(formula, names), F[-1:])[0]+ties([new], g.n)[0]
    return [int(i)+1 for i in np.argsort(-v)[:12]]


if __name__ == '__main__':
    read = lambda p: json.load(open(p))
    if sys.argv[1] == 'search': m, b = search(int(sys.argv[2]), read(sys.argv[3])); out = dict(memory=m, found=b)
    else: out = ticket(int(sys.argv[2]), dt.date.fromisoformat(sys.argv[3]), read(sys.argv[-2]), *sys.argv[4:-2])
    with open(sys.argv[-1], 'w') as f: json.dump(out, f)
