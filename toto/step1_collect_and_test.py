"""Clean and check past TOTO results, then test the 6-from-49 era for bias.
Usage: python3 -I step1_collect_and_test.py toto_prizes.csv draws-all.json OUTDIR"""
import csv, ast, json, sys, datetime as dt
from itertools import combinations
import numpy as np
src, second, out = sys.argv[1:4]
FIRST_649 = dt.date(2014, 10, 7)
HOLDOUT = 104          # newest draws, kept unseen for the final check
SIMS = 5000
rng = np.random.default_rng(649)

rows, blank, undated, bad = [], [], [], []
for r in csv.DictReader(open(src)):
    n = int(r['draw_number'])
    if r['number'] == 'NaN': blank.append(n); continue
    b = [int(x) for x in ast.literal_eval(r['number'])]
    d = dt.date(*map(int, r['date'].split('/')))
    if d.year < 1900: d = None; undated.append(n)
    if len(b) != 7 or len(set(b)) != 7 or min(b) < 1 or max(b) > 49: bad.append((n, b))
    rows.append((n, d, b))
ids = [r[0] for r in rows]
print('rows', len(rows), 'range', ids[0], ids[-1], 'blank', blank, 'undated', len(undated), 'bad', bad)
print('duplicates', len(ids)-len(set(ids)), 'missing ids', sorted(set(range(ids[0], ids[-1]+1))-set(ids)-set(blank)))
dated = [r for r in rows if r[1]]
print('date order breaks', [(a[0], str(a[1]), b[0], str(b[1])) for a, b in zip(dated, dated[1:]) if b[1] <= a[1]])
big = [(n, str(d), b) for n, d, b in rows if max(b) > 45]
print('first draws with a number above 45', big[:3])
cur = [r for r in dated if r[1] >= FIRST_649]
print('6/49 draws', len(cur), cur[0][:2], cur[-1][:2])
print('long gaps', [(a[0], str(a[1]), str(b[1])) for a, b in zip(cur, cur[1:]) if (b[1]-a[1]).days > 5])
other = {d['drawNumber']: (d['drawDate'][:10], sorted(d['winningNumbers']), d['additionalNumber']) for d in json.load(open(second))['draws']}
diff = [(n, str(d), b, other[n]) for n, d, b in rows if n in other and (str(d), sorted(b[:6]), b[6]) != other[n]]
print('second source overlap', sum(n in other for n in ids), 'from', min(other), 'differences', diff)
with open(out+'/toto_results_clean.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['draw_number', 'date', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'additional', 'current_6_from_49_format'])
    for n, d, b in rows: w.writerow([n, d or '', *sorted(b[:6]), b[6], 'yes' if d and d >= FIRST_649 else 'no'])

train = cur[:-HOLDOUT]
B = np.array([sorted(r[2][:6])+[r[2][6]] for r in train])
N = len(B)
print('\ntesting', N, 'draws', train[0][:2], 'to', train[-1][:2], '; held out', HOLDOUT)

def stats(B):
    M = np.zeros((len(B), 50), np.int32); np.put_along_axis(M, B[:, :6], 1, 1); M = M[:, 1:]
    c = M.sum(0); e = len(B)*6/49
    co = M.T @ M; p = co[np.triu_indices(49, 1)]; ep = len(B)*15/1176
    add = np.bincount(B[:, 6], minlength=50)[1:]
    ov = (M[1:]*M[:-1]).sum(1)
    h = len(B)//2; c1, c2 = M[:h].sum(0), M[h:].sum(0)
    return dict(number_frequency=((c-e)**2).sum()/e, hottest_number=c.max(), coldest_number=-c.min(),
        pair_frequency=((p-ep)**2).sum()/ep, hottest_pair=p.max(), additional_frequency=((add-len(B)/49)**2).sum()/(len(B)/49),
        repeats_from_last_draw=abs(ov.mean()-36/49), hot_stay_hot=np.corrcoef(c1, c2)[0, 1],
        sum_of_numbers=abs(B[:, :6].sum(1).mean()-150), odd_count=abs((B[:, :6]%2).sum(1).mean()-150/49)), c, co, ov
obs, c, co, ov = stats(B)
sim = {k: np.empty(SIMS) for k in obs}
for i in range(SIMS):
    S = rng.random((N, 49)).argpartition(6, axis=1)
    # random 6, then a random 7th from the rest
    six = S[:, :6]+1; ex = S[np.arange(N), 6+rng.integers(0, 43, N)]+1
    s = stats(np.column_stack([np.sort(six, 1), ex]))[0]
    for k in s: sim[k][i] = s[k]
for k in obs: print(f'{k:24s} observed {obs[k]:8.3f}  random average {sim[k].mean():8.3f}  p={(1+(sim[k]>=obs[k]-1e-9).sum())/(SIMS+1):.3f}')
o = np.argsort(-c); print('most', [(int(i+1), int(c[i])) for i in o[:5]], 'least', [(int(i+1), int(c[i])) for i in o[-5:]], 'expected', round(N*6/49, 1))
print('mean overlap', ov.mean(), 'expected', 36/49)
json.dump({k: [float(obs[k]), float((1+(sim[k] >= obs[k]-1e-9).sum())/(SIMS+1))] for k in obs}, open(out+'/bias_tests.json', 'w'), indent=1)
