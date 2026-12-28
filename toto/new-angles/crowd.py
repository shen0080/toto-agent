"""python3 crowd.py draws-all.json - learns which numbers the crowd plays from winner counts, then forecasts unseen draws.
Money in groups 3 and 4 is 5.5% and 3% of a pool that is 54% of stakes after GST, so it tells us how many $1 lines were played."""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ALL = math.comb(49, 6)
P = {4: 15*42/ALL, 5: 15*math.comb(42, 2)/ALL, 6: 20*math.comb(42, 2)/ALL, 7: 20*math.comb(42, 3)/ALL, 3: 6*42/ALL}
D = sorted((d for d in json.load(open(sys.argv[1]))['draws'] if 3832 <= d['drawNumber'] <= 4142), key=lambda d: d['drawNumber'])
rows = []
for d in D:
    p = {x['group']: x for x in d['prizes']}; w = {g: p[g]['numberOfWinners'] for g in p}; a = {g: p[g]['shareAmount'] for g in p}
    if not all(w.get(g) for g in (3, 4, 5, 6, 7)) or not a[3] or not a[4]: print('skipped', d['drawNumber']); continue
    lines = [a[g]*w[g]/(.54*s) for g, s in ((3, .055), (4, .03))]
    if abs(lines[0]/lines[1]-1) > .05: print('pools disagree (cascade or carry-over), skipped', d['drawNumber'], lines); continue
    rows.append((d['drawNumber'], d['winningNumbers'], d['additionalNumber'], np.mean(lines), w, a, p[1]['prizeAmount'] if w[1] else d['jackpotAmount']))    # jackpotAmount is per winner when won
ids = np.array([r[0] for r in rows]); L = np.array([r[3] for r in rows]); X = np.zeros((len(rows), 49)); A = np.zeros((len(rows), 49))
for i, r in enumerate(rows): X[i, np.array(r[1])-1] = 1; A[i, r[2]-1] = 1
R = {g: np.array([r[4][g] for r in rows])/(L*P[g]) for g in (3, 4, 5, 6, 7)}
print(len(rows), 'draws; $1 lines per draw: median', round(np.median(L)), 'range', round(L.min()), round(L.max()))
print('winners against an evenly spread crowd:', {g: [round(float(q), 2) for q in np.quantile(R[g], [0, .1, .5, .9, 1])] for g in R})
y = np.log(R[7]); tr = ids <= 4038; te = ~tr


def fit(X, y, lam):
    m, b = y.mean(), X.mean(0); C = X-b; return m, b, np.linalg.solve(C.T@C+lam*np.eye(X.shape[1]), C.T@(y-m))


def pred(f, X): return f[0]+(X-f[1])@f[2]


rng = np.random.default_rng(0); fold = rng.integers(0, 5, tr.sum()); lams = [.1, .3, 1, 3, 10, 30]
cv = [np.mean([((pred(fit(X[tr][fold != k], y[tr][fold != k], l), X[tr][fold == k])-y[tr][fold == k])**2).mean() for k in range(5)]) for l in lams]; lam = lams[int(np.argmin(cv))]
f = fit(X[tr], y[tr], lam); q = pred(f, X[te]); out = dict(train=int(tr.sum()), test=int(te.sum()), lam=lam)
perm = np.array([np.corrcoef(q, rng.permutation(y[te]))[0, 1] for _ in range(20000)])
out['forecast'] = {}
for g in (7, 6, 5, 4, 3):
    v = np.log(R[g][te]); out['forecast'][g] = dict(corr=float(np.corrcoef(q, v)[0, 1]), slope=float(np.polyfit(q, v, 1)[0]))
out['p'] = float((1+(perm >= out['forecast'][7]['corr']).sum())/20001)
half = q > np.median(q)
g4 = np.array([r[5][4] for r in rows])[te]
out['group4_share_on_popular_vs_unpopular_draws'] = [float(np.median(g4[half])), float(np.median(g4[~half]))]
f2 = fit(X, y, lam); b = f2[2]; o = np.argsort(-b)+1
sl3 = float(np.polyfit(pred(f2, X), np.log(R[3]), 1)[0]); out['group3_slope'] = sl3
out['popularity'] = {int(n): float(b[n-1]) for n in range(1, 50)}; out['most'] = o[:10].tolist(); out['least'] = o[::-1][:10].tolist()
print(json.dumps({k: v for k, v in out.items() if k != 'popularity'}, indent=1)); json.dump(out, open(HERE+'/crowd_results.json', 'w'), indent=1)

# Angle 3: what a $1 line is worth. Ticket popularity comes from the number model; how strongly it acts on each group is fitted.
yy = {g: np.log(R[g]) for g in R}; ex = lambda idx: {g: np.polyfit(pred(f2, X[idx]), yy[g][idx], 1) for g in (3, 4)}
J = np.array([r[6] for r in rows], float); real = rng.permuted(np.tile(np.arange(49), (40000, 1)), axis=1)[:, :6]; pop = b[real].sum(1); o6 = np.argsort(pop)
print('mean winners ratio', {g: round(float(R[g].mean()), 3) for g in R})


def value(t, J, L, sl, n=4000, last=False):
    """Average prize money per $1 line, for ticket t (0-48), jackpot J and L lines played. last: fourth draw of a
    rollover, when a jackpot nobody wins is paid to group 2 instead."""
    r = np.random.default_rng(5); others = np.setdiff1d(np.arange(49), t); parts = {}; mid = f2[0]-f2[1]@f2[2]
    def q(k):                                              # crowd score of winning sets that share k numbers with t
        a = r.permuted(np.tile(t, (n, 1)), axis=1)[:, :k]; c = r.permuted(np.tile(others, (n, 1)), axis=1)[:, :6-k]
        return mid+b[a].sum(1)+b[c].sum(1)
    share = lambda pool, lam: np.mean(pool*(1-np.exp(-lam))/lam)          # split with a Poisson number of other winners
    r1 = lambda x, g: np.exp(np.polyval(sl[g], x))
    parts[1] = share(J, L/ALL*r1(q(6), 3))/ALL
    parts[2] = share(.54*.08*L+(J*math.exp(-L/ALL) if last else 0), L*6/ALL*r1(q(5), 3))*6/ALL
    parts[3] = share(.54*.055*L, L*P[3]*42/43*r1(q(5), 3))*6*42/ALL
    parts[4] = share(.54*.03*L, L*P[4]*r1(q(4), 4))*P[4]
    parts['fixed'] = 50*P[5]+25*P[6]+10*P[7]
    return sum(parts.values()), parts


sl = ex(np.arange(len(rows))); val = {}
pick = {'crowd favourite (top 1%)': o6[-200], 'typical': o6[len(o6)//2], 'unpopular (bottom 1%)': o6[200]}
won = np.array([r[4][1] > 0 for r in rows]); last = np.array([i >= 3 and not won[i-3:i].any() for i in range(len(rows))])
cases = {'smallest jackpot': J.argmin(), 'median jackpot': np.argsort(J)[len(J)//2], 'largest jackpot': J.argmax()}
for c, i in cases.items():
    for nme, t in pick.items(): v, parts = value(real[t], J[i], L[i], sl, last=last[i]); val[f'{c} ${J[i]:,.0f}, {L[i]/1e6:.0f}m lines | {nme}'] = round(float(v), 3)
best = [value(real[pick['unpopular (bottom 1%)']], J[i], L[i], sl, 500, last[i])[0] for i in range(len(J))]; k = int(np.argmax(best)); val['best real draw for the unpopular ticket'] = [int(ids[k]), float(J[k]), round(best[k], 3)]
avg = lambda t: np.mean([value(real[t], J[i], L[i], sl, 300, last[i])[0] for i in range(0, len(J), 5)])
val['average over draws'] = {k: round(float(avg(t)), 3) for k, t in pick.items()}
val['tickets'] = {k: sorted((real[t]+1).tolist()) for k, t in pick.items()}
print('score range: tickets', np.quantile(pop, [.005, .995]), 'real draws', (X@b).min(), (X@b).max())
out['value_per_dollar'] = val; print(json.dumps(val, indent=1)); json.dump(out, open(HERE+'/crowd_results.json', 'w'), indent=1)
