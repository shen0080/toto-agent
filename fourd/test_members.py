"""python fourd/test_members.py - members' 4D methods, the browser's version of them, and the after-draw job against a stand-in database. Needs node."""
import contextlib, datetime as dt, io, json, os, random, re, subprocess
import members as M, replay as R
from bets import BETS, orders
from extra import BEST, SOLAR
from member_methods import ALL, CHECKS, HE_TU, MIXES, ROOT, cast, draw_element, history, member_number, past_test, reading, signs, ties
from methods import METHODS

H, RES = history(), R.read(); draws = sorted(H); day_of = lambda d: dt.date.fromisoformat(RES[d]['date'])
BORN = ((21, 19, 50, 12), (-1, 198803)); BASE = dict(weights={}, own='____', avoid='', bet='big')
assert draws == R.tested(draws) and len(draws) == 4818                              # none of the sealed draws

# any allowed settings give a full, repeatable number that keeps every rule, and the browser gives the same one
rnd = random.Random(1); some = rnd.sample(draws, 40); cases = []
for _ in range(3000):
    avoid = ''.join(sorted(rnd.sample('0123456789', rnd.choice([0, 0, 1, 3, 5])))); free = [c for c in '0123456789' if c not in avoid]
    own = ''.join(rnd.choice(free) if rnd.random() < .25 else '_' for _ in range(4))
    w = {m: rnd.randint(1, 5) for m in rnd.sample(METHODS+BEST+SOLAR+['my_bazi']*6, rnd.choice([1, 1, 2, 4, 9]))}
    birth = ([rnd.randrange(60) for _ in range(rnd.choice([3, 4]))], rnd.choice([None, [rnd.choice([1, -1]), rnd.randint(1950, 2020)*100+rnd.randint(1, 12)]]))
    cases.append((dict(weights=w, own=own, avoid=avoid, bet=rnd.choice(BETS), **({'mix': rnd.choice(list(MIXES))} if rnd.random() < .3 else {}), **({'check': rnd.choice(list(CHECKS))} if rnd.random() < .3 else {})), rnd.choice(some), birth))
mine = [member_number(r, H[d], d, day_of(d), (tuple(p), l and tuple(l))) for r, d, (p, l) in cases]
for (r, d, _), n in zip(cases, mine): assert len(n) == 4 and not set(n) & set(r['avoid']) and all(o in ('_', c) for o, c in zip(r['own'], n)), (r, n)
js = 'globalThis.window = globalThis;'+''.join(open(os.path.join(ROOT, 'site', f)).read()+'\n;' for f in ('bazi.js', 'pick4d.js'))+'''
const {cases, nexts} = JSON.parse(require('fs').readFileSync(0));
console.log(JSON.stringify(cases.map(([r, d, [bazi, luck]]) => Pick4D.ticket(r, nexts[d], {bazi, luck}))));'''
nexts = {d: dict(draw=d, date=RES[d]['date'], tickets=H[d], ties=ties(d), signs=signs(day_of(d))) for d in some}
assert mine == json.loads(subprocess.run(['node', '-e', js], input=json.dumps(dict(cases=cases, nexts=nexts)), capture_output=True, text=True, check=True).stdout)

# a number passes its mix and check whenever any allowed number can, and a method without them is as before
dig = lambda n: ALL[int(n)]
free = [(r, d, n) for (r, d, _), n in zip(cases, mine) if r['own'] == '____' and not r['avoid']]; assert sum('check' in r for r, *_ in free) > 100
for r, d, n in free:
    if 'mix' in r: assert MIXES[r['mix']][int(n)], (r, n)
    if 'check' in r: assert CHECKS[r['check']](dig(n), signs(day_of(d))), (r, n)
x = reading('0361', dt.date(2026, 12, 27)); up, low, move = cast(dig('0361'), signs(dt.date(2026, 12, 27))['count']); assert (up, low) == (2, 6) and x['moving_line'] == move+1 and len(x['lines']) == 6

d = draws[0]
for m in METHODS+BEST+SOLAR: assert member_number(dict(BASE, weights={m: 2}), H[d], d, day_of(d)) == H[d][m]                      # one method alone repeats its own pick
assert member_number(dict(BASE, own='0880'), H[d], d, day_of(d)) == '0880' and member_number(dict(BASE, weights={'my_bazi': 3}), H[d], d, day_of(d)) is None
assert set(member_number(dict(BASE, weights={'my_bazi': 3}), H[d], d, day_of(d), BORN)) <= set(map(str, HE_TU[draw_element(*BORN, day_of(d))]))
with open(os.path.join(R.HERE, 'scores.json')) as f: S = json.load(f)['bets']                                         # the past test agrees with the published one
for m in ('hot_digits', 'moon_phase', 'chord', 'sunspots'):
    for b in BETS: x = past_test(dict(BASE, weights={m: 1}, bet=b), RES); assert (x['replay_wins'], x['replay_luck']) == (S[b][m]['wins'], S[b][m]['expected']), (m, b, x)

inv = {m: S['ibet'][m] for m in history()[draws[0]] if m not in METHODS+SOLAR}                                          # the ten furthest above luck, best first, and the figures the site shows
assert sorted(inv, key=lambda m: inv[m]['expected']-inv[m]['wins'])[:10] == BEST and len(inv) == 12
with open(os.path.join(ROOT, 'site', '4d-names.js')) as f: shown = re.search(r'INVENTED = \{(.*?)\};', f.read())[1]
assert {k: [int(a), float(b)] for k, a, b in re.findall(r'(\w+): \[(\d+), ([\d.]+)\]', shown)} == {m: [inv[m]['wins'], inv[m]['expected']] for m in BEST}

# the job: score every bet, save new numbers before the draw only, never twice
last = max(RES); nxt = last+1; r = RES[last]
with open(os.path.join(R.HERE, 'picks', f'{nxt}.json')) as f: x = json.load(f)
day = dt.date.fromisoformat(x['date']); turned = next(o for o in sorted(orders(r['first'])) if o != r['first'])
db = dict(methods=[dict(id=i+1, user_id='u', rules=dict(BASE, weights={w: 1}, bet=b), replay_wins=None) for i, (w, b) in enumerate((('hot_digits', 'big'), ('moon_phase', 'system'), ('my_bazi', 'ibet')))],
          tickets=[dict(method_id=i+1, draw=last, number=n, bet=b, prize=None) for i, (n, b) in enumerate(((r['first'], 'small'), (turned, 'system'), (turned, 'big')))])


def api(path, body=None, method=None, prefer=None):
    if path == 'rpc/score_draw_4d':
        for t in body['p_results']: next(y for y in db['tickets'] if y['method_id'] == t['method_id'] and y['draw'] == body['p_draw']).update(t)
        return len(body['p_results'])
    if method == 'PATCH': return db['methods'][int(re.search(r'eq\.(\d+)', path)[1])-1].update(body)
    if path == 'tickets_4d': return db['tickets'].extend(dict(t, prize=None) for t in body)
    if path.startswith('profiles'): return [dict(id='u', bazi=list(BORN[0]), luck=list(BORN[1]))]
    if path.startswith('methods_4d'): return db['methods']
    n = int(re.search(r'draw=eq\.(\d+)', path)[1]); return [t for t in db['tickets'] if t['draw'] == n and ('is.null' not in path or t['prize'] is None)]


M.DB.api = api; at = lambda h, m: dt.datetime(day.year, day.month, day.day, h, m, tzinfo=M.SGT)
with contextlib.redirect_stdout(io.StringIO()):
    M.sync(at(18, 30)); assert len(db['tickets']) == 3                                  # too late for this draw
    M.sync(at(17, 7)); M.sync(at(17, 8))
a, b, c = db['tickets'][:3]; assert a['prize'] >= 3000 and b['prize'] >= 2000 and b['hits'] >= 1 and c['prize'] == M.scored(c, r)['prize']
new = [t for t in db['tickets'] if t['draw'] == nxt]; assert len(new) == 3 and new[0]['number'] == x['tickets']['hot_digits'] and new[1]['cost'] == len(orders(new[1]['number']))
assert all(m['replay_wins'] is not None for m in db['methods'])

# the gut feeling test: a draw with a result is scored, the next one opens until half an hour before it is drawn
calls = []
M.DB.api = lambda path, body=None, method=None, prefer=None: [dict(draw=last), dict(draw=nxt)] if path.startswith('gut_draws_4d') else calls.append((path, body)) or 1
with contextlib.redirect_stdout(io.StringIO()): M.sync_gut(at(17, 59)); M.sync_gut(at(18, 0))
score = ('rpc/settle_gut_4d', dict(p_draw=last, p_win=r['first']))
assert calls == [score, ('rpc/open_gut_4d', dict(p_draw=nxt, p_date=str(day))), score], calls
print('4D members: all passed')
