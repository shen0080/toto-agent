"""python3 tests/test_members.py - members' methods, and the after-draw job against a stand-in database."""
import datetime as dt, io, json, os, random, re, sys, contextlib
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, 'agent'))
import members
from methods import SIDE, method_ticket, replay_wins
from recipes import METHODS, rows
from bazi import bazi_ticket, draw_element
from streams import HE_TU

R = {r['draw']: r for r in rows()}
with open(os.path.join(ROOT, 'agent', 'history_tickets.json')) as f: H = {int(k): v for k, v in json.load(f).items()}
BORN = ((21, 19, 50, 12), (-1, 198803))
BASE = dict(weights={}, own=[], avoid=[], bet=6, mix='any', check='none')

# any allowed settings give a full, repeatable ticket that keeps every rule
rnd = random.Random(1); draws = list(H)
for _ in range(1500):
    own = rnd.sample(range(1, 50), rnd.randint(0, 6)); avoid = rnd.sample([n for n in range(1, 50) if n not in own], rnd.randint(0, 18))
    r = dict(weights={m: rnd.randint(1, 5) for m in rnd.sample([*METHODS, 'my_bazi'], rnd.randint(1, 5))}, own=own, avoid=avoid, bet=rnd.randint(6, 12),
             mix=rnd.choice(['any', *SIDE]), check=rnd.choice(['none', 'plum_blossom', 'bazi_element']))
    d = rnd.choice(draws); t = method_ticket(r, H[d], d, R[d]['date'], BORN)
    assert len(set(t)) == r['bet'] and not set(t) & set(avoid) and t == method_ticket(r, H[d], d, R[d]['date'], BORN), r
    assert r['mix'] == 'any' or abs(2*sum(map(SIDE[r['mix']], t))-len(t)) <= 1, r
assert method_ticket(dict(BASE, own=[1, 2, 3, 4, 5, 6]), H[draws[0]], draws[0], R[draws[0]]['date']) == [1, 2, 3, 4, 5, 6]
assert method_ticket(dict(BASE, weights={'sunspots': 1}), {}, 1, dt.date(2026, 1, 1)) is None
# one method alone repeats that method's published result
for m, k in dict(chinese_iching=28, moon_phase=25, hot_all=19, chord=27, ball_diary=17).items(): assert replay_wins(dict(BASE, weights={m: 3}), H, R) == k, m

# a member's own 八字: six numbers with the He Tu digits of the element it favours for that draw, and the element does change
els = [draw_element(*BORN, R[d]['date']) for d in draws]; assert len(set(els)) > 1
for d, e in zip(draws, els): assert all(n % 10 in HE_TU[e] for n in bazi_ticket(*BORN, R[d]['date'])), d
assert method_ticket(dict(BASE, weights={'my_bazi': 3}), H[draws[0]], draws[0], R[draws[0]]['date'], BORN) == sorted(bazi_ticket(*BORN, R[draws[0]]['date']))
assert method_ticket(dict(BASE, weights={'my_bazi': 3}), H[draws[0]], draws[0], R[draws[0]]['date']) is None

# the job: score what can be scored, save new tickets before the draw only, never twice
last = max(R); nxt = last+1; win, extra = R[last]['win'], R[last]['extra']
with open(os.path.join(ROOT, 'picks', f'{nxt}.json')) as f: day = dt.date.fromisoformat(json.load(f)['date'])
miss = [n for n in range(1, 50) if n not in win and n != extra]
db = dict(methods=[dict(id=i, user_id='u', rules=dict(BASE, weights={w: 1}, bet=b), replay_wins=None) for i, b, w in ((1, 6, 'hot_all'), (2, 7, 'my_bazi'), (3, 6, 'hot_all'))],
          tickets=[dict(method_id=1, draw=last, numbers=win[:3]+miss[:3], prize=None), dict(method_id=2, draw=last, numbers=miss[:7], prize=None), dict(method_id=3, draw=last, numbers=win, prize=None)])


def api(path, body=None, method=None, prefer=None):
    if path == 'rpc/score_draw':
        for r in body['p_results']: next(t for t in db['tickets'] if t['method_id'] == r['method_id'] and t['draw'] == body['p_draw']).update(r)
        return len(body['p_results'])
    if method == 'PATCH': return db['methods'][int(re.search(r'eq\.(\d+)', path)[1])-1].update(body)
    if path == 'tickets': return db['tickets'].extend(dict(t, prize=None) for t in body)
    if path.startswith('profiles'): return [dict(id='u', bazi=list(BORN[0]), luck=list(BORN[1]))]
    if path.startswith('methods'): return db['methods']
    d = int(re.search(r'draw=eq\.(\d+)', path)[1]); return [t for t in db['tickets'] if t['draw'] == d and ('is.null' not in path or t['prize'] is None)]


members.DB.api = api; members.prize_shares = lambda: {}
at = lambda h, m: dt.datetime(day.year, day.month, day.day, h, m, tzinfo=members.SGT)
with contextlib.redirect_stdout(io.StringIO()):
    members.sync(at(18, 30)); assert len(db['tickets']) == 3                          # too late for this draw
    assert [t['prize'] for t in db['tickets']] == [10, 0, None]                       # first prize waits for its published amount
    members.sync(at(17, 7)); members.sync(at(17, 8))
    members.prize_shares = lambda: {last: {1: 1234567}}; members.sync(at(17, 9))
new = [t for t in db['tickets'] if t['draw'] == nxt]
assert [(len(t['numbers']), t['cost']) for t in new] == [(6, 1), (7, 7), (6, 1)] and db['tickets'][2]['prize'] == 1234567
assert all(m['replay_wins'] is not None for m in db['methods'])

# the gut feeling test: a draw with a result is scored, the next one opens until half an hour before it is drawn
calls = []
def gut_api(path, body=None, method=None, prefer=None):
    if path.startswith('gut_draws'): return [dict(draw=last), dict(draw=nxt)]
    calls.append((path, body)); return 1


members.DB.api = gut_api
with contextlib.redirect_stdout(io.StringIO()): members.sync_gut(at(17, 59)); members.sync_gut(at(18, 0))
score = ('rpc/settle_gut', dict(p_draw=last, p_win=sorted(win)))
assert calls == [score, ('rpc/open_gut', dict(p_draw=nxt, p_date=str(day))), score], calls
print('members: all passed')
