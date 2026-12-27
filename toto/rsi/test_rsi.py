"""python3 test_rsi.py - the sandbox must not leak a result before its ticket is locked."""
import numpy as np, data, features, rsi
ids, days, M, X = data.load(); cal = features.calendar(days, ids)
names, fam, F = features.build(M, X, days, ids, cal); t = 700
M2, X2 = M.copy(), X.copy(); p = np.random.default_rng(0).permutation(len(M)-t)+t; M2[t:], X2[t:] = M[p], X[p]
F2 = features.build(M2, X2, days, ids, cal)[2]
assert (F[:t+1] == F2[:t+1]).all() and not (F[t+1:] == F2[t+1:]).all(), 'a block sees later results'
rsi.BUDGET = 150
a, b = rsi.run(F, M, ids)[0], rsi.run(F2, M2, ids)[0]
k = (t-rsi.FIRST)//rsi.BLOCK
assert all(x['formula'] == y['formula'] and (x['tickets'] == y['tickets']).all() for x, y in zip(a[:k], b[:k])), 'an early revision changed'
assert a[k]['formula'] == b[k]['formula'] and (a[k]['tickets'][0] == b[k]['tickets'][0]).all(), 'the locked revision saw its blind draws'
assert max(ids) == 4142 and np.isfinite(F).all()
print('ok: scrambling results from draw', ids[t], 'on changes no ticket up to and including that draw;', F.shape[1], 'blocks in', len(set(fam)), 'families')
