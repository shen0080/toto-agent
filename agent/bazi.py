"""A member's own BaZi set against a draw: which element to favour, and its six numbers.

pillars  year, month, day and maybe hour, each a number from 0 (甲子) to 59 (癸亥)
luck     (1 or -1, first month as YYYYMM) for the ten-year pillars (大运), or None

site/bazi.js works out the pillars in the member's browser and runs the same rule; it is explained there.
tests/test_bazi.py compares the two. A changed rule would be a new ingredient, not an edit to this one.
"""
import re
from functools import lru_cache
from recipes import METHODS  # noqa: F401  (puts streams on the path)
from streams import BRANCHES, BRANCH_EL, CYCLE, HE_TU, STEMS, bazi_parts, root, top_six

EL = [CYCLE.index(e) for e in BRANCH_EL]
HE = [2, 2, 0, 1, 3, 4, 2, 2, 4, 3, 1, 0]                       # the element each branch makes with its 六合 partner


def number(p): return next(i for i in range(60) if STEMS[i % 10] == p[0] and BRANCHES[i % 12] == p[1])


def months(ym): return ym//100*12+ym % 100


@lru_cache(None)
def draw_parts(date):
    pillars, _, stars, day60 = bazi_parts(date)
    return [number(p) for p in pillars], stars, day60


def running_luck(pillars, luck, date):
    """The 大运 pillar in the draw's month, or None before the first one."""
    n = (date.year*12+date.month-months(luck[1]))//120 if luck else -1
    return (pillars[1]+luck[0]*(n+1)) % 60 if n >= 0 else None


def favour(pillars, others=()):
    count, me = [0]*5, pillars[2] % 10//2
    for i, p in enumerate(pillars):
        s, b = p % 10, p % 12
        pair = i != 2 and any(abs(o % 10-s) == 5 for o in others)
        count[(s % 5+2) % 5 if pair else s//2] += 1
        if any((o-b) % 12 == 6 for o in others): continue
        count[HE[b] if any((o+b) % 12 == 1 for o in others) else EL[b]] += 1
    for o in others: count[o % 10//2] += 1; count[EL[o % 12]] += 1
    strong = 2*(count[me]+count[me-1]) >= sum(count)
    return CYCLE[min(((me+k) % 5 for k in ((1, 2, 3) if strong else (4, 0))), key=count.__getitem__)]


def draw_element(pillars, luck, date):
    now = running_luck(pillars, luck, date)
    return favour(pillars, ([] if now is None else [now])+draw_parts(date)[0])


@lru_cache(None)
def element_ticket(element, date):
    """The element's He Tu digits, ranked by the draw's Flying Stars as in the agent's own BaZi method."""
    _, stars, day60 = draw_parts(date)
    return top_six(lambda n: 100*(n % 10 in HE_TU[element])+sum(w*(root(n) == s) for w, s in zip((4, 3, 2, 1), stars)), day60)




# ---------- the other ways to choose the helpful element (用神); site/bazi.js explains them and runs the same rules ----------
NOBLE = [(1, 7), (0, 8), (11, 9), (11, 9), (1, 7), (0, 8), (1, 7), (6, 2), (5, 3), (5, 3)]       # 天乙贵人, by day stem from 甲


def tally(pillars, others=()):
    """The five elements counted as in favour(), and whether the day master is strong."""
    count, me = [0]*5, pillars[2] % 10//2
    for i, p in enumerate(pillars):
        s, b = p % 10, p % 12
        count[(s % 5+2) % 5 if i != 2 and any(abs(o % 10-s) == 5 for o in others) else s//2] += 1
        if any((o-b) % 12 == 6 for o in others): continue
        count[HE[b] if any((o+b) % 12 == 1 for o in others) else EL[b]] += 1
    for o in others: count[o % 10//2] += 1; count[EL[o % 12]] += 1
    return count, 2*(count[me]+count[me-1]) >= sum(count)


def luck_index(pillars, theirs):
    """The luck index of the gut feeling pages, out of 100: the member's pillars against a draw's."""
    strong = tally(pillars)[1]; me, stem, day = pillars[2] % 10//2, pillars[2] % 10, theirs[2]
    good = {(me+k) % 5 for k in ((1, 2, 3) if strong else (4, 0))}; up, down = (2, -3) if strong else (3, -2)
    total = sum(w*(up if e in good else down) for w, p in zip((1, 1, 3, 1), theirs) for e in (p % 10//2, EL[p % 12]))
    score = 50+(total*8*2+12)//24                                                    # rounds halves up, as Math.round does
    gap = (day-stem) % 10; score += 8*(gap == 5)-8*(gap == 6)+8*(day % 12 in NOBLE[stem])
    for i, p in enumerate(pillars):
        a, b = p % 12, day % 12
        x = (-12, -18) if (a-b) % 12 == 6 else (8, 12) if (a+b) % 12 == 1 else (4, 6) if (a-b) % 4 == 0 and a != b else (-6, -10) if (a+b) % 12 == 7 else (0, 0)
        score += x[i == 2]
    return max(0, min(100, score))


def around(pillars, luck, date):
    now = running_luck(pillars, luck, date); return ([] if now is None else [now])+draw_parts(date)[0]


def bridge(pillars, luck, date):
    if luck_index(pillars, draw_parts(date)[0]) >= 60: return draw_element(pillars, luck, date)
    count = tally(pillars, around(pillars, luck, date))[0]
    k = max(range(5), key=lambda k: (min(count[k], count[(k+2) % 5]), count[k]+count[(k+2) % 5]))      # each element overcomes the one two steps on
    return CYCLE[(k+1) % 5] if min(count[k], count[(k+2) % 5]) else draw_element(pillars, luck, date)


def season(pillars, luck, date):
    born = pillars[1] % 12
    if born in (11, 0, 1): return 'fire'
    if born in (5, 6, 7): return 'water'
    count = tally(pillars, around(pillars, luck, date))[0]
    return 'water' if count[4] < count[1] else 'fire'


def most(pillars, count): return max(((pillars[2] % 10//2+k) % 5 for k in range(5)), key=count.__getitem__)      # a tie goes to the day master's side


def medicine(pillars, luck, date):
    return CYCLE[(most(pillars, tally(pillars, around(pillars, luck, date))[0])+3) % 5]


def follow(pillars, luck, date):
    count = tally(pillars, around(pillars, luck, date))[0]; k = most(pillars, count)
    return CYCLE[k] if 5*count[k] >= 2*sum(count) else draw_element(pillars, luck, date)


WAYS = dict(my_bazi=draw_element, bazi_bridge=bridge, bazi_season=season, bazi_medicine=medicine, bazi_follow=follow)


def uses_bazi(rules): return any(k in WAYS for k in rules['weights']) or bool(re.search(r'''['"](my_bazi|bazi_\w+)['"]''', rules.get('code') or ''))
