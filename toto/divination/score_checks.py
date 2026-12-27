"""Do the divination checks help? Same draws as toto_agent.py's replay; the newest 104 are not used.
Usage: python3 score_checks.py ../toto_results_clean.csv divination_scores.json
A: every generator with and without each check. B: 500 random combinations per draw, accepted against rejected.
Chance levels come from replaying the same tickets against random draws."""
import csv, datetime as dt, json, sys
import numpy as np
from checks import CHECKS, checked
from streams import METHODS
from toto_agent import HOLDOUT, P_WIN, WARMUP, load, replay

rows = [r for r in csv.DictReader(open(sys.argv[1])) if r['current_6_from_49_format'] == 'yes'][:-HOLDOUT][WARMUP:]
days = [dt.date.fromisoformat(r['date']) for r in rows]; n = len(rows)
M = load(sys.argv[1])[1][:-HOLDOUT]; W = M[WARMUP:].astype(np.float32)
base = {**replay(M), **{k: [f(d) for d in days] for k, f in METHODS.items()}}
G = list(base)
names, T, ok, redraws, stuck = [], [], {}, {}, {}
def add(name, ts):
    x = np.zeros((n, 49), np.float32); x[np.arange(n)[:, None], np.array(ts)-1] = 1
    assert (x.sum(1) == 6).all(); names.append(name); T.append(x)
for g in G: add((g, 'none'), base[g])
for c, f in CHECKS.items():
    out = {g: [checked(t, d, f) for t, d in zip(base[g], days)] for g in G}
    ok[c] = np.array([[r[1] == 0 and r[2] for r in out[g]] for g in G])
    redraws[c] = float(np.mean([r[1] for g in G for r in out[g]])); stuck[c] = sum(not r[2] for g in G for r in out[g])
    for g in G: add((g, c), [r[0] for r in out[g]])
T = np.stack(T); g_n = len(G); C = list(CHECKS)

SIMS = 4000; rng = np.random.default_rng(11)
sim = np.zeros((len(names), SIMS), np.int32); acc = np.zeros((len(C), SIMS)); 
real = (np.einsum('sdk,dk->sd', T, W) >= 3)
A = np.array([ok[c].sum() for c in C])
for i in range(n):
    draw = np.zeros((SIMS, 49), np.float32)
    np.put_along_axis(draw, np.argpartition(rng.random((SIMS, 49)), 6, 1)[:, :6], 1, 1)
    w = (T[:, i] @ draw.T) >= 3; sim += w
    for j, c in enumerate(C): acc[j] += w[:g_n][ok[c][:, i]].sum(0)
wins = real.sum(1); res = dict(draws=n, first=int(rows[0]['draw_number']), last=int(rows[-1]['draw_number']), generators=g_n,
    expected_wins_per_ticket=n*P_WIN, with_and_without={}, checks={})
for i, k in enumerate(names): res['with_and_without'].setdefault(k[0], {})[k[1]] = int(wins[i])
tot, stot = wins[:g_n].sum(), sim[:g_n].sum(0)
for j, c in enumerate(C):
    s = slice(g_n*(j+1), g_n*(j+2)); d, sd = wins[s].sum()-tot, sim[s].sum(0)-stot
    a = real[:g_n][ok[c]].sum(); N = g_n*n
    diff = a/A[j]-(tot-a)/(N-A[j]); sdiff = acc[j]/A[j]-(stot-acc[j])/(N-A[j])
    res['checks'][c] = dict(accepted_first_time=float(A[j]/N), avg_redraws=redraws[c], never_accepted=stuck[c],
        wins_without=int(tot), wins_with=int(wins[s].sum()), chance_wins=N*P_WIN, gain=int(d), chance_of_gain_this_big=float((sd >= d).mean()),
        accepted_win_rate=float(a/A[j]), rejected_win_rate=float((tot-a)/(N-A[j])), chance_of_gap_this_big=float((sdiff >= diff).mean()))
new = wins[g_n:]; b = int(new.argmax())
res['best_checked'] = dict(stream=names[g_n+b], wins=int(new[b]), methods=len(new), chance_best_is_this_good=float((sim[g_n:].max(0) >= new[b]).mean()))

# B: large test on random combinations, compared within each draw
K = 500; per = {c: [] for c in C}; cnt = {c: np.zeros(4) for c in C}
for i, d in enumerate(days):
    t = np.argpartition(rng.random((K, 49)), 6, 1)[:, :6]; w = W[i][t].sum(1) >= 3
    for c, f in CHECKS.items():
        o = np.array([f([int(v)+1 for v in x], d) for x in t]); cnt[c] += [o.sum(), w[o].sum(), (~o).sum(), w[~o].sum()]
        if 0 < o.sum() < K: per[c].append(w[o].mean()-w[~o].mean())
res['random_combinations'] = {c: dict(combinations=K*n, accepted=int(v[0]), accepted_win_rate=v[1]/v[0], rejected_win_rate=v[3]/v[2],
    avg_gap=float(np.mean(per[c])), standard_error=float(np.std(per[c])/len(per[c])**.5)) for c, v in cnt.items()}
json.dump(res, open(sys.argv[2], 'w'), indent=1); print(json.dumps(res, indent=1))
