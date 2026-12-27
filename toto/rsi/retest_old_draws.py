"""python3 retest_old_draws.py - plays the locked final formula on draws 1001-2994, and tries other search seeds."""
import os
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
import csv, json, math
from multiprocessing import Pool
import numpy as np
import data, features, rsi
ids, days, M, X = data.load()


def seed_run(s):
    F = features.build(M, X, days, ids)[2]; rec = rsi.run(F, M, ids, seed=s)[0]
    return s, float(np.concatenate([r['got'] for r in rec]).mean()), [r['formula'] for r in rec]


if __name__ == '__main__':
    with Pool(4) as p: runs = p.map(seed_run, range(1, 10))
    forms = runs[0][2]
    rows = [r for r in csv.DictReader(open(data.CSV)) if r['current_6_from_49_format'] != 'yes']
    nums = [[int(r[f'n{k}']) for k in range(1, 7)] for r in rows]; top = np.array([max(n) for n in nums]); num = np.array([int(r['draw_number']) for r in rows])
    first45 = int(np.argmax(top > 42)); print('older draws', len(rows), num[0], num[-1], '; first number above 42 at draw', num[first45], '; highest before/after', top[:first45].max(), top[first45:].max(),
        '; share above 42 after', np.mean([x > 42 for n in nums[first45:] for x in n]), 'expected with 45 balls', 3/45)
    cal = features.calendar(days[:3], ids[:3]); nb = len(cal); out = []; z = lambda a: (a-a.mean(-1, keepdims=True))/(a.std(-1, keepdims=True)+1e-9)
    for lo, hi, pool in ((0, first45, 42), (first45, len(rows), 45)):
        A, B = np.zeros((hi-lo, 49), np.int64), np.zeros((hi-lo, 49), np.int64)
        for i in range(lo, hi):
            A[i-lo, np.array(nums[i])-1] = 1
            if rows[i]['additional']: B[i-lo, int(rows[i]['additional'])-1] = 1
        H = features.history(A, B); F = np.zeros((hi-lo, nb, pool), np.float32)          # its formula uses no calendar block
        assert all(b >= nb for f in forms for b in rsi.blocks(f)), 'formula needs dates'
        F = np.concatenate([F]+[z(H[k][:, :pool])[:, None].astype(np.float32) for k in H], 1)
        for f in forms: F = np.concatenate([F, z(rsi.values(f, F))[:, None].astype(np.float32)], 1)
        tie = np.random.default_rng(49).random((hi-lo, pool))*1e-3
        g = rsi.matches(rsi.tickets(F.shape[1]-1, F, tie)[rsi.WARMUP:], A[rsi.WARMUP:, :pool]); n = len(g); e = 36/pool; var = e*(1-6/pool)*(pool-6)/(pool-1)
        pw = sum(math.comb(6, k)*math.comb(pool-6, 6-k) for k in range(3, 7))/math.comb(pool, 6)
        out.append(dict(balls=pool, draws=n, average=float(g.mean()), chance=e, wins=int((g >= 3).sum()), chance_wins=n*pw, gain=float((g-e).sum()), var=n*var)); print(out[-1])
    zz = sum(o['gain'] for o in out)/math.sqrt(sum(o['var'] for o in out)); p = .5*math.erfc(zz/2**.5)
    print('retest z', zz, 'p', p); print('seeds', [(s, round(b, 3)) for s, b, _ in runs], 'mean', np.mean([b for _, b, _ in runs]))
    json.dump(dict(pools=out, z=zz, p=p, seeds={s: b for s, b, _ in runs}), open('retest_old_draws.json', 'w'), indent=1)
