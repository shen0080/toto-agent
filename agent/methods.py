"""Members' methods. A method is a small set of settings, so nothing a member types is ever run.

rules = {"weights": {"moon_phase": 3, ...},   strength 1-5 for any of the agent's 24 methods, or for one of
                                             my_wood ... my_water, the lucky element of the member's own BaZi
         "own":     [8, 18],                  up to 6 numbers of their own, each worth strength 5
         "avoid":   [4, 14],                  up to 18 numbers never to pick
         "bet":     6,                        6 is an ordinary bet, 7 to 12 a System bet
         "mix":     "any" | "odd_even" | "low_high",     half of each kind (low is 1 to 24)
         "check":   "none" | "plum_blossom" | "bazi_element"}
"""
from functools import lru_cache
import numpy as np
from recipes import CHECKS, METHODS, checked, onehot
from streams import BRANCHES, BRANCH_EL, CYCLE, HE_TU, STEMS, STEM_EL, bazi_parts, root, top_six

PERSONAL = {f'my_{e}': e for e in CYCLE}

SIDE = dict(odd_even=lambda n: n % 2 == 1, low_high=lambda n: n <= 24)


def lucky_element(pillars):
    """The agent's own BaZi rule on a member's pillars, with or without the hour. The same rule runs in site/bazi.js."""
    els = [e for p in pillars for e in (STEM_EL[STEMS.index(p[0])], BRANCH_EL[BRANCHES.index(p[1])])]
    me = CYCLE.index(STEM_EL[STEMS.index(pillars[2][0])])
    return CYCLE[me-1] if sum(e in (CYCLE[me], CYCLE[me-1]) for e in els) < len(els)/2 else CYCLE[(me+1) % 5]


@lru_cache(None)
def element_ticket(element, date):
    """The BaZi method with the member's lucky element in place of the draw's: its He Tu digits, ranked by the draw's Flying Stars."""
    _, _, stars, day60 = bazi_parts(date)
    return top_six(lambda n: 10*(n % 10 in HE_TU[element])+sum(w*(root(n) == s) for w, s in zip((4, 3, 2, 1), stars)), day60)


def method_ticket(rules, tickets, draw, date):
    """The method's numbers, or None if none of the methods it relies on has a pick for this draw."""
    votes = np.array([rules['weights'].get(m, 0) for m in METHODS], float) @ onehot(tickets)
    for m, e in PERSONAL.items():
        if m in rules['weights']: votes[np.array(element_ticket(e, date), int)-1] += rules['weights'][m]
    votes[np.array(rules['own'], int)-1] += 5
    if not votes.any(): return None
    v = votes/votes.max()+np.random.default_rng(draw).random(49)*1e-6            # same fixed tie-break as the agent
    order = [int(i)+1 for i in np.argsort(-v) if int(i)+1 not in rules['avoid']]
    side = SIDE.get(rules['mix'])
    half = lambda t: sum(map(side, t))
    pick = order[:6] if side is None else [n for n in order if side(n)][:3]+[n for n in order if not side(n)][:3]
    if rules['check'] != 'none':                                                  # the reading is always cast on six numbers
        ok = lambda t, d: CHECKS[rules['check']](t, d) and not set(t) & set(rules['avoid']) and (side is None or half(t) == 3)
        pick = checked(pick, date, ok)[0]
    while len(pick) < rules['bet']:                                               # a System bet adds the next best numbers
        even = side is None or 2*half(pick) == len(pick)
        pick = pick+[next(n for n in order if n not in pick and (even or side(n) == (2*half(pick) < len(pick))))]
    return sorted(pick)


def replay_wins(rules, history, results):
    """Past test draws with 3 or more matches. Shown to the member, never used for the ranking."""
    wins = 0
    for d, tickets in history.items():
        t = method_ticket(rules, tickets, d, results[d]['date'])
        wins += t is not None and len(set(t) & set(results[d]['win'])) >= 3
    return wins
