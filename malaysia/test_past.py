"""python malaysia/test_past.py - the test of members' methods on past draws: the same wins and money as the published scores, and the job against a stand-in database."""
import contextlib, io, re
import past_test as P
from games import FOUR, TOTO

T, F = dict(weights={}, own=[], avoid=[], bet=6, mix='any', check='none'), dict(weights={}, own='____', avoid='', bet='big')
amounts = {int(d): {int(g): x for g, x in s.items()} for d, s in P.load('toto', 'past_amounts.json').items()}; data = {g: P.past(g) for side in P.SIDES.values() for g in side}
for g, (h, r) in data.items():                                               # a method of one ingredient does exactly what the ingredient did
    s = P.load('toto', 'bet_scores.json')['bets']['6'] if g == 'toto' else P.load('malaysia', 'scores', g+'.json')['methods'] if g in TOTO else P.load('fourd' if g == '4d' else 'malaysia', *([] if g == '4d' else ['scores']), 'scores.json' if g == '4d' else g+'.json')['bets']
    for m in ('moon_phase', 'chord', 'chinese_iching', 'sunspots'):
        for b in ((6,) if g in ('toto', *TOTO) else ('big', 'small', 'ibet', 'system')):
            x = P.test(g, dict(T if b == 6 else F, weights={m: 2}, bet=b), None, data[g], amounts); y = s[m] if b == 6 else s[b][m]
            assert x['draws'] == len(h) and (x['wins'], x['won']) == (y['wins'], y['prizes']) and x['spent'] == y.get('spent', x['draws']), (g, m, b, x, y)
            assert b == 6 or x['luck'] == y['expected']

bars = {(b['game'], b['bet']): b for b in P.bars()}
assert len(bars) == 7+16+3 and bars['toto', '6']['method'] == 'chinese_iching' and bars['toto', '6']['wins'] == 28 and all(b['beats'] > 90 for b in bars.values())
one = P.test('toto', dict(T, weights={'chinese_iching': 5}), None, data['toto'], amounts); assert one['beats'] == bars['toto', '6']['beats']      # as good as the best isn't better
assert P.beats(1048, 19.5, 28) > P.beats(1048, 19.5, 27) and abs(P.beats(1048, 524, 524)-50) < .1 and P.beats(1048, 19.5, 0) >= 0
own = P.test('toto', dict(T, own=[1, 2, 3, 4, 5, 6], bet=12, check='plum_blossom', mix='odd_even'), None, data['toto'], amounts); assert own['spent'] == 1048*924 and len(own['best']) == 3
assert P.test('toto', dict(T, weights={'my_bazi': 1}), None, data['toto']) is None                   # its 八字 is gone

# what each of the biggest wins matched, so its card can mark the numbers
for g, (h, r) in data.items():
    for b in ((6, 7) if g in ('toto', *TOTO) else ('big', 'small', 'ibet', 'system')):
        x = P.test(g, dict(T if g in ('toto', *TOTO) else F, weights={'chinese_iching': 1}, bet=b), None, data[g], amounts); assert len(x['best']) == min(P.BEST, x['wins'])
        for d, date, t, p, m in x['best']:
            w = r[d]
            if g in ('toto', *TOTO): e = w['extra'] if g == 'toto' else w['bonus']; assert set(m[0]) == set(t) & set(w['win']) and len(m[0]) >= 3 and m[1] == (e if e in t else None), (g, b, t, m)
            else: assert m and all(y in ([w[k]] if isinstance(w[k], str) else w[k]) and (y == t if b in ('big', 'small') else sorted(y) == sorted(t)) for k, y in m) and (b != 'small' or all(k in ('first', 'second', 'third') for k, _ in m)), (g, b, t, m)

# the job: every method without a result, once, a new one that comes meanwhile too; a game that fails doesn't stop the others
db = dict(methods=[dict(id=1, user_id='u', rules=dict(T, weights={'chord': 1}), past=None), dict(id=2, user_id='u', rules=dict(T, weights={'my_bazi': 1}), past=None), dict(id=3, user_id='u', rules=T, past={})], methods_4d=[dict(id=1, user_id='u', rules=dict(F, own='1234'), past=None)]); saved = []


def api(path, body=None, method=None, prefer=None):
    if path.startswith('past_bars'): return saved.extend(body)
    if path.startswith('profiles'): return [dict(id='u', bazi=[6, 17, 59, 0], luck=None)]
    t = path.split('?')[0]
    if method == 'PATCH':
        if t == 'methods_4d' and len(db[t]) == 1: db[t].append(dict(id=2, user_id='u', rules=dict(F, own='8888'), past=None))
        m = next(m for m in db[t] if m['id'] == int(re.search(r'eq\.(\d+)', path)[1])); assert m['past'] is None; return m.update(body)
    return [m for m in db[t] if m['past'] is None]


P.DB.api = api; real = P.past
with contextlib.redirect_stdout(io.StringIO()): P.sync()
assert len(saved) == 26 and all(set(m['past']) == {'toto', *TOTO} for m in db['methods'][:2]) and all(set(m['past']) == {'4d', *FOUR} for m in db['methods_4d']) and len(db['methods_4d']) == 2 and db['methods'][2]['past'] == {}
db['methods'][0]['past'] = None
def broken(g):
    if g == 'power': raise OSError('no file')
    return real(g)
P.past = broken
with contextlib.redirect_stdout(io.StringIO()):
    try: P.sync(); assert False
    except SystemExit as e: assert 'power' in str(e)
assert set(db['methods'][0]['past']) == {'toto', 'star', 'supreme'}
print('past test: all passed')
