"""python3 structure.py - ten 'is there any pattern at all' tests on real draws, fake random draws and planted patterns."""
import os
os.environ['OMP_NUM_THREADS'] = os.environ['OPENBLAS_NUM_THREADS'] = '1'
import csv, json, lzma, math, sys
from multiprocessing import Pool
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SIMS = 1000
TESTS = ['hidden_states', 'change_point', 'any_lag', 'any_rhythm', 'compression', 'near_twins', 'shape', 'spread', 'extra_ball', 'learned_judge']
TWO_SIDED = {'spread', 'extra_ball'}


def load():
    r = [x for x in csv.DictReader(open(HERE+'/../toto_results_clean.csv')) if int(x['draw_number']) <= 4142]
    B = np.array([[int(x[f'n{k}']) for k in range(1, 7)]+[int(x['additional'])] for x in r])
    new = np.array([x['current_6_from_49_format'] == 'yes' for x in r]); old = B[~new]; first45 = int(np.argmax(old[:, :6].max(1) > 42))
    return {'6/49': (B[new], 49), '6/45': (old[first45:], 45)}


def fake(rng, n, pool, w=None):
    """n random draws; w (n x pool) makes some balls easier to draw."""
    k = np.log(rng.random((n, pool)))
    if w is not None: k = k/w
    s = np.argsort(-k, 1)[:, :7]+1
    return np.column_stack([np.sort(s[:, :6], 1), s[:, 6]])


def shape_features(B):
    S = B[:, :6]; prev = np.vstack([S[:1], S[:-1]])
    return np.column_stack([S, np.diff(S, axis=1), S.sum(1), (S % 2).sum(1), S.std(1), np.abs(S-B[:, 6:]).min(1), B[:, 6], (S[:, :, None] == prev[:, None]).sum((1, 2)), S.sum(1)-prev.sum(1)])


def judge(B, pool, rng):
    from sklearn.ensemble import HistGradientBoostingClassifier as G
    from sklearn.metrics import roc_auc_score
    A, C = shape_features(B)[1:], shape_features(fake(rng, 2*len(B), pool))[1:]
    X = np.vstack([A, C]); y = np.r_[np.ones(len(A)), np.zeros(len(C))]; f = rng.integers(0, 4, len(y)); s = np.empty(len(y))
    for k in range(4):
        s[f == k] = G(max_iter=30, max_leaf_nodes=8, learning_rate=.1, early_stopping=False).fit(X[f != k], y[f != k]).predict_proba(X[f == k])[:, 1]
    return np.mean([roc_auc_score(y[f == k], s[f == k]) for k in range(4)])


def stats(B, pool, rng, with_judge=True):
    n = len(B); S = B[:, :6]; M = np.zeros((n, pool)); np.put_along_axis(M, S-1, 1, 1); Z = M-6/pool; o = {}
    o['hidden_states'] = np.linalg.eigvalsh(np.cov(Z.T))[-1]
    c = Z.cumsum(0)[29:-30]; t = np.arange(30, n-29)[:, None]; e = c-t/n*Z.sum(0); o['change_point'] = ((e**2).sum(1)/(t[:, 0]*(n-t[:, 0])/n)).max()
    G = M@M.T; sd = math.sqrt(36/pool*(1-6/pool)*(pool-6)/(pool-1)); o['any_lag'] = max(abs(np.trace(G, k)-(n-k)*36/pool)/sd/math.sqrt(n-k) for k in range(1, 201))
    o['any_rhythm'] = (np.abs(np.fft.rfft(Z, axis=0)[1:])**2).max()
    o['compression'] = -len(lzma.compress(np.packbits(M.astype(np.uint8), axis=1).tobytes(), preset=9))
    o['near_twins'] = int((np.triu(G, 1) >= 5).sum())
    g = np.bincount(np.diff(S, axis=1).ravel(), minlength=pool)[1:pool-4]; ex = 5*n*np.array([math.comb(pool-k, 5) for k in range(1, pool-4)])/math.comb(pool, 6)
    big = ex >= 5; o['shape'] = ((g-ex)[big]**2/ex[big]).sum()+(g[~big].sum()-ex[~big].sum())**2/ex[~big].sum()
    o['spread'] = S.sum(1).var(); o['extra_ball'] = np.abs(S-B[:, 6:]).min(1).mean()
    if with_judge: o['learned_judge'] = judge(B, pool, rng)
    return o


def one(a):
    kind, n, pool, seed, sigma = a; rng = np.random.default_rng([seed, n, int(sigma*100), 7 if kind else 3]); w = None
    if kind == 'sets':                                    # four secret ball sets, one picked at random for each draw
        w = np.exp(sigma*rng.normal(size=(4, pool)))[rng.integers(0, 4, n)]
    if kind == 'swap': w = np.exp(sigma*rng.normal(size=(4, pool)))[np.arange(n)*4//n]        # equipment replaced three times
    return stats(fake(rng, n, pool, w), pool, rng, with_judge=not kind)


if __name__ == '__main__':
    res = {}
    with Pool(4) as p:
        for name, (B, pool) in load().items():
            n = len(B); real = stats(B, pool, np.random.default_rng(1)); null = p.map(one, [('', n, pool, i, 0) for i in range(SIMS)], chunksize=10); r = {}
            for t in TESTS:
                a = np.array([x[t] for x in null]); hi = (1+(a >= real[t]-1e-9).sum())/(SIMS+1); lo = (1+(a <= real[t]+1e-9).sum())/(SIMS+1)
                r[t] = dict(real=float(real[t]), fake_average=float(a.mean()), p=float(min(1, 2*min(hi, lo)) if t in TWO_SIDED else hi)); print(name, n, t, r[t], flush=True)
            res[name] = dict(draws=n, tests=r); res[name]['power'] = {}
            for kind in ('sets', 'swap'):
                for s in (.1, .2, .3, .5):
                    runs = p.map(one, [(kind, n, pool, i, s) for i in range(100)]); key = 'hidden_states' if kind == 'sets' else 'change_point'
                    cut = np.quantile([x[key] for x in null], 1-.0025); res[name]['power'][f'{kind} {s}'] = float(np.mean([x[key] > cut for x in runs]))
            print(name, res[name]['power'], flush=True)
    json.dump(res, open(HERE+'/structure_results.json', 'w'), indent=1)
