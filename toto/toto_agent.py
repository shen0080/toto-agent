"""TOTO predictors, scorer and replay.

Each predictor sees only the draws before the one it predicts, and picks one
six-number ticket. Score: +1 for 3 or more winning numbers, otherwise -1
(2 plus the additional number is -1).

Usage: python3 toto_agent.py toto_results_clean.csv results.json
The newest HOLDOUT draws are never loaded by the replay.
"""
import csv, json, sys
from math import comb
import numpy as np

HOLDOUT, WARMUP = 104, 100
P_WIN = sum(comb(6, k)*comb(43, 6-k) for k in range(3, 7))/comb(49, 6)


def load(path):
    rows = [r for r in csv.DictReader(open(path)) if r['current_6_from_49_format'] == 'yes']
    main = np.zeros((len(rows), 49), np.int64)
    for i, r in enumerate(rows):
        main[i, [int(r[f'n{k}'])-1 for k in range(1, 7)]] = 1
    return [int(r['draw_number']) for r in rows], main


def score(ticket, winning):
    """ticket: six numbers 1-49; winning: the six main numbers."""
    return 1 if len(set(ticket) & set(winning)) >= 3 else -1


def gaps(M):
    """Draws since each number last appeared."""
    seen = M[::-1].argmax(0)
    return np.where(M.any(0), seen, len(M))


def hot_all(M): return M.sum(0)
def hot_50(M): return M[-50:].sum(0)
def cold_50(M): return -M[-50:].sum(0)
def overdue(M): return gaps(M)
def fading(M): return 0.98**np.arange(len(M)-1, -1, -1) @ M
def follows_last(M):
    """How often each number came right after a draw sharing numbers with the last one."""
    return (M[:-1] @ M[-1]) @ M[1:] / (M[:-1].sum(0) @ M[-1]) - M.mean(0)


def pair_order(M, n=12):
    """Greedy list: start with the commonest pair, add the best-connected number."""
    C = (M.T @ M).astype(float); np.fill_diagonal(C, -1)
    t = [int(i) for i in np.unravel_index(C.argmax(), C.shape)]
    while len(t) < n:
        s = C[t].sum(0); s[t] = -1; t.append(int(s.argmax()))
    return [i+1 for i in t]


def pairs(M):
    out = np.zeros(M.shape[1]); out[np.array(pair_order(M, 6))-1] = 1
    return out


def features(M):
    return np.column_stack([M.mean(0), M[-20:].mean(0), M[-50:].mean(0),
                            np.minimum(gaps(M), 40)/40, M[-1], follows_last(M)])


class Learned:
    """Logistic regression on the features above, refitted every 25 draws."""
    def __init__(self): self.X, self.y, self.w, self.n = [], [], None, 30
    def __call__(self, M):
        while self.n < len(M):
            self.X.append(features(M[:self.n])); self.y.append(M[self.n]); self.n += 1
        if self.w is None or len(M) % 25 == 0:
            X = np.concatenate(self.X); y = np.concatenate(self.y)
            self.mu, self.sd = X.mean(0), X.std(0)+1e-9
            Z = np.column_stack([np.ones(len(X)), (X-self.mu)/self.sd]); w = np.zeros(Z.shape[1])
            for _ in range(8):
                p = 1/(1+np.exp(-Z@w)); H = (Z*(p*(1-p))[:, None]).T@Z + np.eye(len(w))
                w += np.linalg.solve(H, Z.T@(y-p)-w)
            self.w = w
        return (features(M)-self.mu)/self.sd @ self.w[1:]


def predictors():
    return dict(hot_all=hot_all, hot_last_50=hot_50, cold_last_50=cold_50, overdue=overdue,
                recent_weighted=fading, follows_last_draw=follows_last, common_pairs=pairs, learned_model=Learned())


def ranked(values, rng):
    """Top 12 numbers, best first; ties are broken at random. The first six are the ticket, the rest are for System bets."""
    return [int(i)+1 for i in np.lexsort((rng.random(len(values)), -np.asarray(values, float)))[:12]]


def ticket(values, rng): return sorted(ranked(values, rng)[:6])


def ranked_all(fns, M, rng):
    """Every predictor's 12 numbers for the draw after M, best first, and the vote between their tickets."""
    out, votes = {}, np.zeros(M.shape[1])
    for k, f in fns.items():
        out[k] = ranked(f(M), rng); votes[np.array(out[k][:6])-1] += 1
    if 'common_pairs' in out: out['common_pairs'] = pair_order(M)
    return {**out, 'combined_vote': ranked(votes, rng)}


def replay_ranked(M, start=WARMUP):
    fns, rng = predictors(), np.random.default_rng(49)
    return [ranked_all(fns, M[:t], rng) for t in range(start, len(M))]


def replay(M, start=WARMUP):
    rows = replay_ranked(M, start)
    return {k: [sorted(r[k][:6]) for r in rows] for k in [*predictors(), 'combined_vote']}


def main(path, out):
    ids, M = load(path)
    ids, M = ids[:-HOLDOUT], M[:-HOLDOUT]
    picks = replay(M); win = [set(np.flatnonzero(r)+1) for r in M[WARMUP:]]; n = len(win)
    rng = np.random.default_rng(7)
    # 10,000 random pickers playing the same draws
    rw = np.zeros(10000, int)
    for r in M[WARMUP:]: rw += rng.hypergeometric(6, 43, 6, 10000) >= 3
    best = rng.choice(rw, (20000, len(picks))).max(1)
    print(f'{n} draws, {ids[WARMUP]} to {ids[-1]}; chance {P_WIN:.5f}; expected wins {n*P_WIN:.1f}, score {n*(2*P_WIN-1):.1f}')
    print('random pickers: mean wins', rw.mean(), 'middle 95%', np.percentile(rw, [2.5, 97.5]))
    res = {}
    for k, ts in picks.items():
        s = [score(a, b) for a, b in zip(ts, win)]; w = s.count(1); h = n//2
        res[k] = dict(wins=w, score=sum(s), average=sum(s)/n, wins_first_half=s[:h].count(1), wins_second_half=s[h:].count(1),
                      random_pickers_at_least_as_good=float((rw >= w).mean()), avg_matches=float(np.mean([len(set(a) & b) for a, b in zip(ts, win)])))
        print(f'{k:18s}', {a: round(b, 3) for a, b in res[k].items()})
    top = max(v['wins'] for v in res.values())
    print('best', top, 'chance that the best of', len(picks), 'random pickers does as well', (best >= top).mean())
    json.dump(dict(draws=n, first=ids[WARMUP], last=ids[-1], expected_wins=n*P_WIN, expected_score=n*(2*P_WIN-1),
                   random_best_as_good=float((best >= top).mean()), predictors=res), open(out, 'w'), indent=1)


if __name__ == '__main__': main(*sys.argv[1:3])
