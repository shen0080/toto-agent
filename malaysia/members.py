"""Scores members' methods on the Malaysian games and saves their numbers before each draw. Runs after agent/members.py and fourd/members.py.

A member's TOTO methods play Star, Power and Supreme, and their 4D methods play Magnum, Sports Toto and Da Ma Cai, with the same settings and bet type.
Each game keeps its own score, in RM. Needs SUPABASE_URL and SUPABASE_SECRET_KEY; does nothing without them. Only method settings and numbers are
read here, and the 八字 of members whose methods use it, never names or email addresses. Nothing about members is written to the repository.
"""
import datetime as dt, itertools, os, sys
import build_results as B, four, lotto                            # lotto puts agent/ on the path
from bets import cost as cost_4d, hits, prize as prize_4d, terms
from checks import CHECKS, redraw
from games import FOUR, GAMES, PRIZES_4D, TOTO, toto_prize
from member_methods import draw_element, member_number
from four import with_extra
from run import HERE, SGT, closes, load
import streams
import database as DB


# ---------- a TOTO method's numbers from 50 to 58 balls: the same rule as site/pick.js; test_members.py compares the two ----------
def ranked(rules, tickets, parts, date, birth=None):
    """12 numbers, best first, or None if nothing the method relies on has numbers for this draw. birth is (pillars, luck), for my_bazi only."""
    n = streams.BALLS = len(parts['ties']); votes = [0]*(n+1)                 # wrap() in the redraw goes by BALLS
    for k, w in rules['weights'].items():
        for x in tickets.get(k, []) if k != 'my_bazi' else parts['elements'][draw_element(*birth, date)] if birth else []: votes[x] += w
    for x in rules['own']: votes[x] += 5
    if not any(votes): return None
    order = sorted((x for x in parts['ties'] if x not in rules['avoid']), key=lambda x: -votes[x])
    side = dict(odd_even=lambda x: x % 2 == 1, low_high=lambda x: x <= n//2).get(rules['mix']); half = lambda t: sum(map(side, t))
    pick = order[:6] if side is None else sorted([x for x in order if side(x)][:3]+[x for x in order if not side(x)][:3], key=order.index)
    if rules['check'] != 'none':
        pick = redraw(pick, date, lambda t, d: CHECKS[rules['check']](t, d) and not set(t) & set(rules['avoid']) and (side is None or half(t) == 3))[0]
    while len(pick) < 12:                                                    # a System bet adds the next best numbers
        even = side is None or 2*half(pick) == len(pick)
        pick = pick+[next(x for x in order if x not in pick and (even or side(x) == (2*half(pick) < len(pick))))]
    return pick


def ticket(rules, *a):
    t = ranked(rules, *a)
    return t and sorted(t[:rules['bet']])


# ---------- the job ----------
def row(game, m, x, day, parts, birth):
    """One method's numbers for one draw, ready to save, or None."""
    key = x['draw']; bet = m['rules']['bet']; base = dict(method_id=m['id'], game=game, draw=key, date=str(day), closes_at=closes(day).isoformat())
    if game in FOUR:
        t = member_number(m['rules'], x['tickets'], key, day, birth)
        return t and dict(base, number=t, bet=bet, cost=cost_4d(t, bet))
    t = ticket(m['rules'], x['tickets'], parts, day, birth)
    return t and dict(base, numbers=t, cost=TOTO[game]['cost']*sum(1 for _ in itertools.combinations(t, 6)))


def scored(game, t, r):
    if game in FOUR: return dict(method_id=t['method_id'], hits=sum(hits(terms(t['number'], t['bet'])[1], r)), prize=prize_4d(t['number'], t['bet'], r, PRIZES_4D))
    return dict(method_id=t['method_id'], matches=len(set(t['numbers']) & set(r['win'])), prize=sum(toto_prize(game, c, r) for c in itertools.combinations(t['numbers'], 6)))


def sync_game(game, methods, born, now):
    side = '_4d' if game in FOUR else ''; table = f'tickets{side}_abroad'; results = B.read(game); last = max(results)
    for d in sorted(results)[-12:]:                                          # safe to repeat: scored tickets stay as they are
        waiting = DB.every(f"{table}?select=method_id,{'number,bet' if side else 'numbers'}&game=eq.{game}&draw=eq.{d}&prize=is.null&order=method_id")
        if waiting: print(f"{game} {d}: scored {DB.api(f'rpc/score_draw{side}_abroad', dict(p_game=game, p_draw=d, p_results=[scored(game, t, results[d]) for t in waiting]))} member tickets")
    folder = os.path.join(HERE, 'picks', game); keys = sorted(int(f[:-5]) for f in os.listdir(folder) if f.endswith('.json')) if os.path.isdir(folder) else []
    if not keys or keys[-1] <= last: return
    x = load(os.path.join(folder, f'{keys[-1]}.json')); day = dt.date.fromisoformat(x['date'])
    if game in FOUR: x = with_extra(folder, x)
    if now >= closes(day): return
    have = {t['method_id'] for t in DB.every(f'{table}?select=method_id&game=eq.{game}&draw=eq.{keys[-1]}&order=method_id')}
    parts = None if side else lotto.Game.extra(game, keys[-1])['parts']
    new = [r for m in methods if m['id'] not in have for r in [row(game, m, x, day, parts, born.get(m['user_id']))] if r]
    for i in range(0, len(new), DB.PAGE): DB.api(table, new[i:i+DB.PAGE], prefer='resolution=ignore-duplicates')
    print(f'{game} {keys[-1]}: saved {len(new)} member tickets')


def sync(now):
    methods = {t: DB.every(f'{t}?select=id,user_id,rules&retired_at=is.null&order=id') for t in ('methods', 'methods_4d')}; born, failed = {}, []
    if any('my_bazi' in m['rules']['weights'] for ms in methods.values() for m in ms):
        born = {p['id']: (tuple(p['bazi']), p['luck'] and tuple(p['luck'])) for p in DB.every('profiles?select=id,bazi,luck&bazi=not.is.null&order=id')}
    for g in GAMES:                                                          # one game that fails doesn't stop the others
        try: sync_game(g, methods['methods_4d' if g in FOUR else 'methods'], born, now)
        except Exception as e: print(f'{g} FAILED: {e!r}'); failed.append(g)
    if failed: sys.exit('failed: '+', '.join(failed))


if __name__ == '__main__':
    if not os.environ.get('SUPABASE_URL') or not os.environ.get('SUPABASE_SECRET_KEY'): sys.exit(print('member accounts are not set up yet'))
    sync(dt.datetime.now(SGT))
