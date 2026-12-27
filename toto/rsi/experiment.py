"""python3 experiment.py - writes rsi_results.json. About 1,000 formulas x 15 revisions for each history."""
import json, os, sys
os.environ.setdefault('OMP_NUM_THREADS', '1'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '1')
from multiprocessing import Pool
import numpy as np
import data, features, rsi
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'agent'))
import money_score
HERE = os.path.dirname(os.path.abspath(__file__))
SHARES = {int(k): v for k, v in json.load(open(HERE+'/../money_scores.json'))['typical_share'].items()}
ids, days, M, X = data.load(); CAL = features.calendar(days, ids)
nm = list(CAL); Z = {k: features.zs(CAL[k][1]) for k in nm}
LAWS = {'inside': features.zs(Z['moon_phase']*Z['digital_root']),       # can be written with the agent's blocks
        'outside': features.zs(np.cos(2*np.pi*(3*features.N[None]/49+np.array(ids)[:, None]/17)))}   # uses a rhythm it has no block for


def fake(seed, law=None, strength=0.):
    r = np.random.default_rng(seed); g = r.gumbel(size=M.shape)+(strength*LAWS[law] if law else 0)
    o = np.argsort(-g, 1); a, x = np.zeros_like(M), np.zeros_like(M)
    np.put_along_axis(a, o[:, :6], 1, 1); np.put_along_axis(x, o[:, 6:7], 1, 1); return a, x


def money(rec, A, B):
    s = []
    for r in rec:
        i0 = ids.index(r['first'])
        for j, t in enumerate(r['tickets']):
            s.append(money_score.score([int(x) for x in t], [int(x)+1 for x in np.flatnonzero(A[i0+j])], int(B[i0+j].argmax())+1, SHARES))
    return s


def job(a):
    kind, seed, law, strength = a
    A, B = (M, X) if kind == 'real' else fake(seed, law, strength)
    names, fam, F = features.build(A, B, days, ids, CAL); rec, ag, _ = rsi.run(F, A, ids, seed=1 if kind == 'real' else seed)
    got = np.concatenate([r['got'] for r in rec]); m = money(rec, A, B)
    out = dict(kind=kind, seed=seed, strength=strength, draws=len(got), tested=sum(r['tested'] for r in rec), blind=float(got.mean()), wins=int((got >= 3).sum()), net_money=sum(m),
               practice=[r['practice'] for r in rec], blind_by_version=[r['blind'] for r in rec])
    if law:
        out['law'] = law; k = rsi.FIRST; o = np.argpartition(-LAWS[law], 5, 1)[:, :6]; out['true_formula'] = float(rsi.matches(o, A)[k:].mean())
    if kind == 'real':
        nn = names+[f'[RSI v{i+1}]' for i in range(len(rec))]
        out['versions'] = [dict(version=r['version'], formula=rsi.text(r['formula'], nn), first=r['first'], last=r['last'], tested=r['tested'], practice=r['practice'], blind=r['blind'], wins=int((r['got'] >= 3).sum())) for r in rec]
        fw = {}
        for f, w in zip(fam+['own formulas']*len(rec), ag.w): fw.setdefault(f, []).append(float(w))
        out['favoured_families'] = {k: float(np.mean(v)) for k, v in fw.items()}
        base = {}
        for i, n in enumerate(names):
            base[n] = float(rsi.matches(rsi.tickets(i, F[rsi.FIRST:], np.random.default_rng(49).random((len(A), 49))[rsi.FIRST:]*1e-3), A[rsi.FIRST:]).mean())
        out['single_blocks'] = base
    return out


if __name__ == '__main__':
    jobs = [('real', 0, None, 0.)]+[('random', 1000+i, None, 0.) for i in range(100)]
    jobs += [('planted', 2000+i, 'inside', s) for s in (.2, .35, .5) for i in range(12)]+[('planted', 3000+i, 'outside', .5) for i in range(12)]
    with Pool(4) as p: res = []; [(res.append(r), print(len(res), r['kind'], r['strength'], round(r['blind'], 4), flush=True)) for r in p.imap_unordered(job, jobs)]
    json.dump(res, open(HERE+'/rsi_results.json', 'w'), indent=1)
