"""Test the sky factors: (1) is any linked to which balls come up, (2) do its tickets win?
Usage: python3 score_streams.py ../toto_results_clean.csv astrophysics_scores.json
The newest 104 draws are never used."""
import csv, datetime as dt, json, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from toto_agent import HOLDOUT, P_WIN, WARMUP, load, score
from factors import table
from streams import all_tickets

path, out = sys.argv[1:3]
ids, M = load(path); ids, M = ids[:-HOLDOUT], M[:-HOLDOUT]
date = {int(r['draw_number']): r['date'] for r in csv.DictReader(open(path))}
F = table([dt.date.fromisoformat(date[i]) for i in ids]); N = len(ids)
rng = np.random.default_rng(7)

# 1. Link between each factor and the 49 balls, against 5,000 reshuffles of the draws.
Y = (M-M.mean(0))/M.std(0)
Q = {k: np.linalg.qr(X-X.mean(0))[0] for k, X in F.items()}
link = lambda y: np.array([((q.T @ y)**2).sum()/q.shape[1] for q in Q.values()])
real = link(Y); fake = np.array([link(Y[rng.permutation(N)]) for _ in range(5000)])
p = ((fake >= real).sum(0)+1)/5001
z, zf = (real-fake.mean(0))/fake.std(0), (fake-fake.mean(0))/fake.std(0)
adj = ((zf.max(1)[:, None] >= z).sum(0)+1)/5001                       # allows for testing several factors
links = {k: dict(p=float(a), p_allowing_for_all_factors=float(b)) for k, a, b in zip(F, p, adj)}
for k, v in links.items(): print(f'{k:24s}', v)

# 2. Tickets, each made from earlier draws only.
picks = [all_tickets(F, i, M) for i in range(WARMUP, N)]
win = [set(np.flatnonzero(r)+1) for r in M[WARMUP:]]; n = len(win)
rw = rng.binomial(n, P_WIN, 200000); res = {}
for k in picks[0]:
    s = [score(t[k], w) for t, w in zip(picks, win)]; w = s.count(1)
    res[k] = dict(wins=w, score=sum(s), random_pickers_at_least_as_good=float((rw >= w).mean()),
                  avg_matches=float(np.mean([len(set(t[k]) & b) for t, b in zip(picks, win)])))
    print(f'{k:24s}', res[k])
top = max(v['wins'] for v in res.values())
best = float((rng.choice(rw, (50000, len(res))).max(1) >= top).mean())
print(n, 'draws', ids[WARMUP], ids[-1], 'expected wins', n*P_WIN, 'best', top, 'random best as good', best)
json.dump(dict(link_test_draws=N, links=links, draws=n, first=ids[WARMUP], last=ids[-1], expected_wins=n*P_WIN,
               random_best_as_good=best, streams=res), open(out, 'w'), indent=1)
