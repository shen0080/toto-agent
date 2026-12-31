"""The sandbox must hide each result until the pick is locked, and must never use the sealed draws.
Usage: python3 tests/test_train.py"""
import datetime as dt, json, os, re, sys, tempfile, types
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'agent'))
import formulas, train
import numpy as np
import data, features, invented, rsi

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


# No block may see a later result, and that includes the twelve invented ones.
names, _, F1 = features.build(M, X, days, ids, extra=True); assert set(c.__name__ for c in invented.ALL) <= set(names) and len(names) == 63 and np.isfinite(F1).all()
shown = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'site', 'training-names.js')).read()      # the page explains every one
shelf, steps = shown.split('/* The 57')[0], shown.split('const STEPS')[1]; assert all(f'{x}: [' in shelf for x in names) and shelf.count(': [') == len(names) and all(f'{x}: [' in steps for x in (*rsi.ONE, *rsi.TWO))
for t in (150, 700, len(M)-1):
    a, b = M.copy(), X.copy(); a[t:], b[t:] = train.fake((len(M)-t, 49), np.random.default_rng(t)); F2 = features.build(a, b, days, ids, extra=True)[2]
    assert (F1[:t+1] == F2[:t+1]).all(), 'a block sees a later result'
assert all((F1[701:, names.index(c.__name__)] != features.build(np.r_[M[:700], M[700:][::-1]], X, days, ids, extra=True)[2][701:, names.index(c.__name__)]).any() for c in invented.ALL)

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

# Practice drills: a hidden pattern that is there but faint, and played blind like everything else.
import drills
cal = [v for _, v in features.calendar(days, ids).values()]
for k in range(12):
    m, x, most = drills.toto(M.shape, cal, True, np.random.default_rng(k)); assert (m.sum(1) == 6).all() and (x.sum(1) == 1).all() and not (m & x).any() and 0 < most < .3
kinds, drills.KINDS = drills.KINDS, ['worn']; m, _, most = drills.toto((20000, 49), cal, True, np.random.default_rng(4)); drills.KINDS = kinds
assert abs(np.sort(m.mean(0))[-6:].sum()-36/49-most) < .02, 'a perfect formula does not score what the drill says'
d = train.replay((5, {**S, 'debate': 1}, 'drill', 'singapore')); assert set(d) == {'real', 'share', 'settings', 'blocks'} and -3 < d['share'] < 3
with open(os.path.join(os.path.dirname(formulas.__file__), 'debate.json')) as f: talk = json.load(f)
assert len(formulas.debated('toto', names)) == len(talk['toto']) and len(formulas.debated('toto', ['hot_all', 'momentum'])) == 1
assert all(rsi.size(f) <= min(train.SETTINGS['size']) for _, f in formulas.debated('toto', names))
a, b, c = (train.replay((n, {**S, 'debate': 1}, False)) for n in (3, 3+train.TWINS, 4)); assert a['moment']['win'] is not None and a['hits'] != b['hits'] != c['hits']      # the same made-up history, searched anew

F, _ = train.fake((500, 49), np.random.default_rng(1)); assert (F.sum(1) == 6).all()
assert train.choose({'size': {'6': [400, 400*.70], '12': [400, 400*.70], '18': [400, 400*.80]}}, np.random.default_rng(1))['size'] == 18
with tempfile.TemporaryDirectory() as t:
    q = os.path.join(t, 'training.json'); train.main(q, 0); train.main(q, 0); x = json.load(open(q))
    assert x['real']['replays'] == x['fake']['replays'] == 4 and x['best'][0]['average'] == x['real']['best'] and x['formulas'] == sum(b['tested'] for b in x['best'])
    assert x['drills']['replays'] == 2*train.WORKERS == sum(n for n, _ in x['learned']['debate'].values()) and len(x['last']['drills']) == train.WORKERS and x['twins']['real'][0] == 4 and sum(n for k, (n, _) in x['twins'].items() if k != 'real') == 4
    l = x['last']; assert len(x['runs']) == 2 and x['runs'][-1]['ended'] == l['ended'] == x['updated'] and l['started'] <= l['ended'] and sum(u['formulas'] for u in x['runs']) == x['formulas']
    for k in ('real', 'fake'):                                                     # what the Hourly training page shows
        assert x['runs'][-1][k][0] == len(l[k]['scores']) == 2 and len(l[k]['top']) == 2 and l[k]['top'][0]['average'] >= l[k]['top'][1]['average']
        for r in l[k]['top']:
            h = [int(c) for c in r['hits']]; m = r['moment']
            assert len(h) == r['draws'] and abs(sum(h)/len(h)-r['average']) < 1e-9 and sum(c >= 3 for c in h) == r['wins'] and max(h) == len(set(m['ticket']) & set(m['win'])) and len(m['ticket']) == len(m['win']) == 6
            assert (m['draw'] is None) == (k == 'fake') and (k == 'fake' or m['win'] == [int(i)+1 for i in np.flatnonzero(M[ids.index(m['draw'])])] and m['draw'] not in formulas.SEALED)
    assert not any('hits' in b or 'moment' in b or 'path' in b for b in x['best'])
    kept = os.path.join(t, 'runs', 'training'); files = sorted(os.listdir(kept)); assert files == [re.sub(r'\D', '', u['ended'])[:14]+'.json' for u in x['runs']] or len(files) == 1      # one file a run, unless both ended in the same second
    y = json.load(open(os.path.join(kept, files[-1]))); assert y['ended'] == l['ended'] and 'path' not in l['real']['top'][0]
    for k in ('real', 'fake'):                                                     # the stretches add up to the score, and name no sealed draw
        for r in y[k]['top']: assert abs(sum(s[1]*s[2] for s in r['path'])/r['draws']-r['average']) < 1e-4 and sum(s[1] for s in r['path']) == r['draws'] and all(len(s) == (5 if k == 'real' else 3) for s in r['path']) and not any(d in formulas.SEALED for s in r['path'] for d in s[3:])
    train.keep(q, dict(runs=[]), y); assert not os.listdir(kept)
with tempfile.TemporaryDirectory() as t:                                           # a new set of blocks starts the scores again
    q = os.path.join(t, 'training.json'); json.dump(dict(formulas=7, updated='x', learned={'size': {'6': [1, .7]}}, best=[1], real=dict(replays=2, total=1., best=.8), fake=dict(replays=2, total=1., best=.8)), open(q, 'w'))
    x = train.start(q); assert x['blocks'] == 63 and x['formulas'] == x['real']['replays'] == 0 and x['earlier'][0]['blocks'] == 51 and not x['best'] and not x['learned']

# The Malaysian games: the same promises, with their own balls, sealed draws, prizes and files.
for game, bonus in (('star', True), ('power', False), ('supreme', False)):
    g = formulas.lottery(game); assert (g.X is not None) == bonus and (g.M.sum(1) == 6).all() and g.M.shape[1] == formulas.TOTO[game]['balls'] and len(g.keys) == len(set(g.ids)) and sorted(g.ids) == g.ids
    first = next(i for i, x in enumerate(g.sealed) if x); assert g.sealed.sum() > 100 and g.keys[first-1] == formulas.TOTO[game]['tested_to'] and not any(x for x, k in zip(g.sealed, g.keys) if k >= formulas.FIRST_LIVE)
    c = first-650; g.M, g.X, g.ids, g.days, g.keys, g.sealed = g.M[c:], g.X[c:] if bonus else None, g.ids[c:], g.days[c:], g.keys[c:], g.sealed[c:]          # the newest ones, to be quick
    names, _, F1 = features.build(g.M, g.X, g.days, g.ids, extra=True); assert len(names) == formulas.blocks_of(g) == 63-2*(not bonus) and set(names) <= set(re.findall(r'(\w+): \[', shelf)) and np.isfinite(F1).all()
    a, b = g.M.copy(), g.X.copy() if bonus else None; m, x = train.fake((len(a)-300, g.n), np.random.default_rng(1)); a[300:] = m
    if bonus: b[300:] = x
    F2 = features.build(a, b, g.days, g.ids, extra=True)[2]; assert (F1[:301] == F2[:301]).all() and not (F1[301:] == F2[301:]).all(), 'a block sees a later result'
    lot = formulas.lottery; s = np.flatnonzero(g.sealed)
    def with_(M): g2 = types.SimpleNamespace(**{**vars(g), 'M': M}); formulas.lottery = lambda *a: g2; calls.clear(); r = train.replay((5, S, True, game)); return r, [c.copy() for c in calls]
    M4 = g.M.copy(); M4[s] = train.fake((len(s), g.n), np.random.default_rng(3))[0]; r, seen = with_(g.M); r4, seen4 = with_(M4)
    k = len(g.M)-1; M5 = g.M.copy(); M5[s[0]-60:s[0]] = train.fake((60, g.n), np.random.default_rng(4))[0]; r5, seen5 = with_(M5); formulas.lottery = lot
    # A live draw comes after the sealed ones, so they are part of the history it is picked from, as for every real pick. They are never picked for, scored or trained on.
    old = 650-rsi.FIRST; assert r['draws'] == r4['draws'] == old+int((~g.sealed[650:]).sum()) and r['hits'][:old] == r4['hits'][:old] and len(seen) == len(seen4) and all((p == q).all() for p, q in zip(seen, seen4)), 'a sealed draw was used'
    assert r['hits'][:150] == r5['hits'][:150] and len(r['hits']) == len(r5['hits'])                                      # results changed later move no earlier pick
    assert r['moment']['win'] == [int(i)+1 for i in np.flatnonzero(g.M[g.keys.index(r['moment']['draw'])])] and all(1 <= n <= g.n for n in r['moment']['ticket'])
assert train.worth('supreme', [1, 2, 3, 4, 50, 51], [1, 2, 3, 4, 5, 6], None) == 78 and train.worth('star', [1, 2, 3, 7, 50, 49], [1, 2, 3, 4, 5, 6], 7) == 17 and train.worth('singapore', [1, 2, 3, 40, 41, 42], [1, 2, 3, 4, 5, 6], 7) == 9
t6 = formulas.ticket(formulas.lottery('power').keys[-1]+100, dt.date(2027, 3, 3), ['add', 'gap', ['mirror', 'sandpile']], 'power'); assert len(set(t6)) == 12 and max(t6) <= 55
# One line for each day: nothing is lost when the runs go, and years of them stay few.
import datetime as dt
t, t0 = dict(runs=[]), dt.datetime(2026, 12, 29, 1, 15, tzinfo=dt.timezone(dt.timedelta(hours=8))); most = 0
for h in range(24*800):
    t['runs'] = (t['runs']+[dict(ended=(t0+dt.timedelta(hours=h)).isoformat(), formulas=10, real=[2, .7+h % 2/10], fake=[3, .8])])[-train.RUNS:]
    if h == 40: t.pop('days', None)                                                # as on the day this was added
    t['days'] = train.days(t); most = max(most, len(t['days']))
d = t['days']; assert sum(x['runs'] for x in d) == 24*800 == sum(x['formulas'] for x in d)/10 and abs(sum(x['real'][0]*x['real'][1] for x in d)/sum(x['real'][0] for x in d)-.75) < 1e-5
assert most < 450 and [x['day'] for x in d] == sorted({x['day'] for x in d}) and d[0]['day'] == '2026-12' and d[-1]['day'] == '2029-03-08' and not {x['day'] for x in d if len(x['day']) == 7} & {x['day'][:7] for x in d if len(x['day']) == 10}
print('train: no result seen early, sealed draws untouched')
