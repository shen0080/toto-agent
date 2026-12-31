"""python malaysia/test_members.py - members' methods on the Malaysian games: the browser's version of them, and the after-draw job against a stand-in database. Needs node."""
import contextlib, datetime as dt, io, json, os, random, re, subprocess, tempfile
import members as M, lotto, streams
from bazi import WAYS
from bets import orders
from games import FOUR, GAMES, TOTO
from run import ROOT, S, SGT

# the numbers the browser shows are the ones that get saved
rnd = random.Random(3); names = lotto.METHODS; nexts, cases = [], []
for g in TOTO:
    n = TOTO[g]['balls']
    for _ in range(12):
        day = dt.date(2027, 1, 1)+dt.timedelta(days=rnd.randrange(700)); key = S.key(str(day))
        nexts.append(dict(draw=key, date=str(day), tickets={m: sorted(rnd.sample(range(1, n+1), 6)) for m in names}, **lotto.Game.extra(g, key)))
for _ in range(3000):
    i = rnd.randrange(len(nexts)); n = len(nexts[i]['parts']['ties']); own = rnd.sample(range(1, 50), rnd.choice([0, 0, 1, 3, 6])); rest = [x for x in range(1, 50) if x not in own]
    rules = dict(weights={m: rnd.randint(1, 5) for m in rnd.sample(names+[*WAYS]*3, rnd.choice([1, 1, 2, 4, 9]))}, own=own, avoid=rnd.sample(rest, rnd.choice([0, 0, 2, 9, 18])),
                 bet=rnd.choice([6, 6, 7, 9, 12]), mix=rnd.choice(['any', 'odd_even', 'low_high']), check=rnd.choice(['none', 'plum_blossom', 'bazi_element']))
    cases.append([rules, i, [[rnd.randrange(60) for _ in range(rnd.choice([3, 4]))], rnd.choice([None, [rnd.choice([1, -1]), rnd.randint(1950, 2020)*100+rnd.randint(1, 12)]])]])
js = 'globalThis.window = globalThis;'+''.join(open(os.path.join(ROOT, 'site', f)).read()+'\n;' for f in ('bazi.js', 'pick.js'))+'''
const {cases, nexts} = JSON.parse(require('fs').readFileSync(0));
console.log(JSON.stringify(cases.map(([r, i, [bazi, luck]]) => [Pick.ranked(r, nexts[i], {bazi, luck}), Pick.ticket(r, nexts[i], {bazi, luck})])));'''
got = json.loads(subprocess.run(['node', '-e', js], input=json.dumps(dict(cases=cases, nexts=nexts)), capture_output=True, text=True, check=True).stdout)
for (r, i, (p, l)), (full, t) in zip(cases, got):
    x = nexts[i]; a = (r, x['tickets'], x['parts'], dt.date.fromisoformat(x['date']), (tuple(p), l and tuple(l))); mine = M.ranked(*a)
    assert mine == full and M.ticket(*a) == t, (r, x['draw'], mine, full); assert len(set(mine)) == 12 and not set(mine) & set(r['avoid']) and max(mine) <= len(x['parts']['ties'])
assert any(max(f) > 49 for f, _ in got)

# prizes of System bets: every combination is paid
r = dict(win=[1, 2, 3, 4, 5, 6], bonus=7, jackpot=None, jackpot2=None)
assert M.scored('star', dict(method_id=1, numbers=[1, 2, 3, 7, 20, 21, 22]), r) == dict(method_id=1, matches=3, prize=3*18+8) and M.scored('supreme', dict(method_id=1, numbers=[1, 2, 3, 20, 21, 22]), r)['prize'] == 8

# the job: score, save before the draw closes only, never twice, each game apart
BASE4, BASE = dict(weights={}, own='____', avoid='', bet='big'), dict(weights={}, own=[], avoid=[], bet=6, mix='any', check='none'); tables = {}
db = dict(methods=[dict(id=1, user_id='u', rules=dict(BASE, weights={'moon_phase': 2})), dict(id=2, user_id='u', rules=dict(BASE, weights={'my_bazi': 1}, bet=8))],
          methods_4d=[dict(id=1, user_id='u', rules=dict(BASE4, weights={'moon_phase': 2}, bet='system')), dict(id=2, user_id='u', rules=dict(BASE4, own='1234', bet='ibet'))], tickets_abroad=[], tickets_4d_abroad=[])


def api(path, body=None, method=None, prefer=None):
    if path.startswith('rpc/'):
        t = 'tickets_4d_abroad' if '4d' in path else 'tickets_abroad'
        for x in body['p_results']: next(y for y in db[t] if (y['method_id'], y['game'], y['draw']) == (x['method_id'], body['p_game'], body['p_draw'])).update(x)
        return len(body['p_results'])
    if body is not None: assert prefer == 'resolution=ignore-duplicates'; return db[path].extend(dict(t, prize=None) for t in body)
    if path.startswith('profiles'): return [dict(id='u', bazi=[21, 19, 50, 12], luck=[-1, 198803])]
    t = path.split('?')[0]
    if t in ('methods', 'methods_4d'): return db[t]
    g, d = re.search(r'game=eq\.(\w+)&draw=eq\.(\d+)', path).groups(); return [x for x in db[t] if x['game'] == g and x['draw'] == int(d) and ('is.null' not in path or x['prize'] is None)]


M.DB.api = api; day, key = dt.date(2026, 12, 30), 20261230; at = lambda d, h, m=0: dt.datetime(2026, 12, d, h, m, tzinfo=SGT); real = M.B.read; saved = {}; extra = {}
with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
    M.HERE = tmp
    for g in GAMES:
        os.makedirs(os.path.join(tmp, 'picks', g)); n = TOTO[g]['balls'] if g in TOTO else 0
        T = {m: sorted(rnd.sample(range(1, n+1), 6)) if n else f'{rnd.randrange(10000):04}' for m in names}
        with open(os.path.join(tmp, 'picks', g, f'{key}.json'), 'w') as f: json.dump(dict(draw=key, date=str(day), tickets=T), f)
        saved[g] = T; past = {k: v for k, v in real(g).items() if k < key}; extra[g] = past
    M.B.read = lambda g: extra[g]
    M.sync(at(30, 18, 30)); assert not db['tickets_abroad'] and not db['tickets_4d_abroad']                              # too late
    M.sync(at(30, 17)); M.sync(at(30, 17, 5)); assert len(db['tickets_abroad']) == 6 and len(db['tickets_4d_abroad']) == 6                      # once for each game
    a = next(t for t in db['tickets_abroad'] if (t['game'], t['method_id']) == ('supreme', 1)); assert a['numbers'] == saved['supreme']['moon_phase'] and a['cost'] == 2 and a['closes_at'] == '2026-12-30T18:30:00+08:00'
    assert next(t for t in db['tickets_abroad'] if (t['game'], t['method_id']) == ('supreme', 2))['cost'] == 56
    for t in db['tickets_4d_abroad']:                                       # a win in another order for the first, an exact one for the second
        n = saved['magnum']['moon_phase']
        if (t['game'], t['method_id']) == ('magnum', 1): assert t['number'] == n and t['cost'] == len(orders(n))
    ten = [f'{i:04}' for i in range(10)]; extra['magnum'] = {**extra['magnum'], key: dict(date=str(day), first='4321', second='0011', third='0012', starter=ten, consolation=ten)}
    extra['supreme'] = {**extra['supreme'], key: dict(date=str(day), win=a['numbers'][:5]+[next(x for x in range(1, 59) if x not in a['numbers'])], bonus=None, jackpot=None, jackpot2=None)}
    M.sync(at(30, 23)); assert a['matches'] == 5 and a['prize'] == 6888 and next(t for t in db['tickets_4d_abroad'] if (t['game'], t['method_id']) == ('magnum', 2))['prize'] == 105
    assert all(t['prize'] is None for t in db['tickets_abroad']+db['tickets_4d_abroad'] if t['game'] not in ('magnum', 'supreme'))
print('malaysia members: all passed')
