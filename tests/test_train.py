"""The sandbox must hide each result until the pick is locked, and must never use the sealed draws.
Usage: python3 tests/test_train.py"""
import json, os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'agent'))
import formulas, train
import numpy as np
import data, rsi

train.TESTS = 60; S = dict(block=50, memory=600, size=12, price=.001); load = data.load; ids, days, M, X = load(0)
calls = []; revise = rsi.Agent.revise
def spy(self, F, m, tie): calls.append(m.copy()); return revise(self, F, m, tie)
rsi.Agent.revise = spy


def life(M, X):
    calls.clear(); picked = []; tickets = rsi.tickets
    def keep(f, F, tie):
        t = tickets(f, F, tie)
        if len(F) <= S['block']: picked.append(t.copy())
        return t
    data.load = lambda sealed=0: (ids, days, M, X); rsi.tickets = keep
    try: r = train.replay((5, S, True))
    finally: data.load = load; rsi.tickets = tickets
    return r, [c.copy() for c in calls], picked


base, seen, picks = life(M, X)
cut = 700; p = np.random.default_rng(1).permutation(1148-cut)+cut; M2, X2 = M.copy(), X.copy(); M2[cut:1148], X2[cut:1148] = M[p], X[p]
other, seen2, picks2 = life(M2, X2)
k = (cut-rsi.FIRST)//S['block']                                                    # blocks played before the scrambled draws
assert all((a == b).all() for a, b in zip(seen[:k+1], seen2[:k+1])) and not (seen[k+1] == seen2[k+1]).all()
per = len(picks)//(len(seen)-1)                                                    # the locked pick, then the lesson's 20
assert all((a == b).all() for a, b in zip(picks[:k*per], picks2[:k*per])) and (picks[k*per][0] == picks2[k*per][0]).all(), 'a pick changed with a result it should not know'

# Sealed draws: change them and nothing the agent is trained or scored on may change, apart from the history of later draws.
s = [i for i, d in enumerate(ids) if d in formulas.SEALED]; assert len(s) == 104 and ids[s[0]] == 4143
M3, X3 = M.copy(), X.copy(); M3[s], X3[s] = train.fake((104, 49), np.random.default_rng(3)); r3, seen3, _ = life(M3, X3)
assert all(a.shape == b.shape and (a == b).all() for a, b in zip(seen, seen3)); assert base['draws'] == len(ids)-104-rsi.FIRST

F, _ = train.fake((500, 49), np.random.default_rng(1)); assert (F.sum(1) == 6).all()
assert train.choose({'size': {'6': [400, 400*.70], '12': [400, 400*.70], '18': [400, 400*.80]}}, np.random.default_rng(1))['size'] == 18
with tempfile.TemporaryDirectory() as t:
    q = os.path.join(t, 'training.json'); train.main(q, 0); train.main(q, 0); x = json.load(open(q))
    assert x['real']['replays'] == x['fake']['replays'] == 4 and x['best'][0]['average'] == x['real']['best'] and x['formulas'] == sum(b['tested'] for b in x['best'])
print('train: no result seen early, sealed draws untouched')
