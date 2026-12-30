"""python fourd/test_formula4d.py - the 4D training must hide each result until the number is locked, never use the sealed draws, and find a pattern when there is one."""
import datetime as dt, json, os, re, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'agent'))
import formulas, train, formula4d as Q
import numpy as np
import rsi

S = dict(block=100, memory=600, size=12, price=.0001); lot = Q.lottery; calls = []; got = Q.Agent.revise
def spy(self, F, M, tie): calls.append(M.copy()); return got(self, F, M, tie)
Q.Agent.revise = spy
def life(g, tests=40):
    calls.clear(); Q.lottery = lambda name: g; Q.ready.cache_clear()
    try: return Q.replay((5, S, True, g.game), tests, formulas), [c.copy() for c in calls]
    finally: Q.lottery = lot; Q.ready.cache_clear()
def changed(g, rows, seed): h = type(g)(**vars(g)); h.D = g.D.copy(); h.D[rows] = Q.fake(len(g.D), np.random.default_rng(seed))[rows]; return h

shown = open(os.path.join(os.path.dirname(HERE), 'site', 'training-names.js')).read()
for game in Q.GAMES:
    g = lot(game); first = int(np.argmax(g.sealed)); assert g.sealed.sum() > 100 and g.D.shape[1:] == (23, 4) and g.D.min() == 0 and g.D.max() == 9 and not g.sealed[:first].any()
    c = first-900                                                # the newest ones, to be quick
    for k in ('keys', 'ids', 'days', 'D', 'sealed'): setattr(g, k, getattr(g, k)[c:])
    names, F = Q.build(g.D, g.days, g.ids); assert len(names) == Q.blocks_of(g) == 57 and np.isfinite(F).all() and all(f'{x}: [' in shown for x in (*names, *Q.Agent.ones))
    F2 = Q.build(changed(g, slice(500, None), 1).D, g.days, g.ids)[1]; assert (F[:501] == F2[:501]).all() and not (F[501:] == F2[501:]).all(), 'a block sees a later result'
    old = 900-rsi.FIRST; r, seen = life(g); assert r['draws'] == len(r['hits']) == old+int((~g.sealed[900:]).sum())
    # A live draw comes after the sealed ones, so they are part of the history it is picked from, as for every real pick. They are never picked for, scored or trained on.
    r2, seen2 = life(changed(g, np.flatnonzero(g.sealed), 2)); assert r2['draws'] == r['draws'] and r2['hits'][:old] == r['hits'][:old] and len(seen) == len(seen2) and all((a == b).all() for a, b in zip(seen, seen2)), 'a sealed draw was used'
    r3, seen3 = life(changed(g, slice(700, 900), 3)); k = 300//S['block']; assert r3['hits'][:300] == r['hits'][:300] and all((a == b).all() for a, b in zip(seen[:k+1], seen3[:k+1])) and not (seen[k+1] == seen3[k+1]).all()
    m = r['moment']; assert m['win'] in {Q.number(x) for x in g.D[g.keys.index(m['draw'])]} and re.fullmatch(r'\d{4}', m['ticket'])

# A pattern planted in random draws: one number in five follows a formula. The search has to find it, and play it on draws it hasn't seen.
g = lot('4d-magnum')
for k in ('keys', 'ids', 'days', 'sealed'): setattr(g, k, getattr(g, k)[:1200])
g.D = Q.fake(1200, np.random.default_rng(8)); plain, _ = life(g, 300); P = Q.calendar(g.days, g.ids); right = (P['moon_phase']*np.arange(10)+P['weekday_wave']).argmax(-1); g.D[:, 3:8] = right[:, None]
found, _ = life(g, 300); assert abs(plain['average']-.4) < .02 and found['average'] > .43, (plain['average'], found['average'])

D = Q.fake(4000, np.random.default_rng(1)); c = Q.counts(D); assert (c.sum(2) == 23).all() and abs(c.mean()-2.3) < 1e-9 and abs(Q.right(np.zeros((4000, 4), int), c).mean()-.4) < .01
f = ['add', 'fading', ['place_before', ['mirror', 'wind']]]; t = formulas.ticket(20270601, dt.date(2027, 6, 1), f, '4d-damacai'); assert re.fullmatch(r'\d{4}', t) and t == formulas.ticket(20270601, dt.date(2027, 6, 1), f, '4d-damacai')
train.TESTS = 30
with tempfile.TemporaryDirectory() as t:
    q = os.path.join(t, 'x.json'); train.main(q, 0, '4d-damacai'); x = json.load(open(q)); l = x['last']; assert x['blocks'] == 57 and x['real']['replays'] == x['fake']['replays'] == x['drills']['replays'] == 4 and .38 < x['real']['total']/4 < .42
    for k in ('real', 'fake'):
        for r in l[k]['top']: assert sum(h >= '3' for h in r['hits']) == r['wins'] and 0 < r['luck']/r['draws'] < .08 and (r['moment']['draw'] is None) == (k == 'fake')
print('formula4d: no result seen early, sealed draws untouched, a planted pattern found', round(found['average'], 3))
