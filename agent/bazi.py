"""A member's own BaZi set against a draw: which element to favour, and its six numbers.

pillars  year, month, day and maybe hour, each a number from 0 (甲子) to 59 (癸亥)
luck     (1 or -1, first month as YYYYMM) for the ten-year pillars (大运), or None

site/bazi.js works out the pillars in the member's browser and runs the same rule; it is explained there.
tests/test_bazi.py compares the two. A changed rule would be a new ingredient, not an edit to this one.
"""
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


def bazi_ticket(pillars, luck, date): return element_ticket(draw_element(pillars, luck, date), date)
