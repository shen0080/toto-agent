"""Members' methods. A method is a small set of settings, so nothing a member types is ever run.

rules = {"weights": {"moon_phase": 3, ...},   strength 1-5 for any of the agent's 24 methods, for one of the
                                             ten it invented itself (invented_picks.BEST), or for my_bazi, the member's own BaZi set against the draw's (bazi.py)
         "own":     [8, 18],                  up to 6 numbers of their own, each worth strength 5
         "avoid":   [4, 14],                  up to 18 numbers never to pick
         "bet":     6,                        6 is an ordinary bet, 7 to 12 a System bet
         "mix":     "any" | "odd_even" | "low_high",     half of each kind (low is 1 to 24)
         "check":   "none" | "plum_blossom" | "bazi_element"}
"""
import numpy as np
from bazi import bazi_ticket, element_ticket
from checks import day_values, redraw
from recipes import CHECKS, marks
from streams import CYCLE

SIDE = dict(odd_even=lambda n: n % 2 == 1, low_high=lambda n: n <= 24)


def method_ranked(rules, tickets, draw, date, birth=None):
    """The method's 12 numbers, best first, or None if none of the methods it relies on has a pick for this draw.
    A bet on n numbers uses the first n. birth is (pillars, luck), for my_bazi only."""
    votes = np.zeros(49)
    for k, w in rules['weights'].items():
        if k in tickets: votes += w*marks(tickets[k])
    if 'my_bazi' in rules['weights'] and birth: votes[np.array(bazi_ticket(*birth, date), int)-1] += rules['weights']['my_bazi']
    votes[np.array(rules['own'], int)-1] += 5
    if not votes.any(): return None
    v = votes/votes.max()+np.random.default_rng(draw).random(49)*1e-6            # same fixed tie-break as the agent
    order = [int(i)+1 for i in np.argsort(-v) if int(i)+1 not in rules['avoid']]
    side = SIDE.get(rules['mix'])
    half = lambda t: sum(map(side, t))
    pick = order[:6] if side is None else [n for n in order if side(n)][:3]+[n for n in order if not side(n)][:3]
    if rules['check'] != 'none':                                                  # the reading is always cast on six numbers
        ok = lambda t, d: CHECKS[rules['check']](t, d) and not set(t) & set(rules['avoid']) and (side is None or half(t) == 3)
        pick = redraw(sorted(pick, key=order.index), date, ok)[0]
    else: pick = sorted(pick, key=order.index)
    while len(pick) < 12:                                                         # a System bet adds the next best numbers
        even = side is None or 2*half(pick) == len(pick)
        pick = pick+[next(n for n in order if n not in pick and (even or side(n) == (2*half(pick) < len(pick))))]
    return pick


def method_ticket(rules, tickets, draw, date, birth=None):
    t = method_ranked(rules, tickets, draw, date, birth)
    return t and sorted(t[:rules['bet']])


def browser_parts(draw, date):
    """What site/pick.js needs, besides the draw's tickets, to give the same numbers as method_ticket in a member's browser."""
    count, lucky = day_values(date)
    return dict(ties=[int(i)+1 for i in np.argsort(-np.random.default_rng(draw).random(49))], count=int(count), lucky=lucky,
                elements={e: element_ticket(e, date) for e in CYCLE})


def replay_wins(rules, history, results, birth=None):
    """Past test draws with 3 or more matches. Shown to the member, never used for the ranking."""
    wins = 0
    for d, tickets in history.items():
        t = method_ticket(rules, tickets, d, results[d]['date'], birth)
        wins += t is not None and len(set(t) & set(results[d]['win'])) >= 3
    return wins
