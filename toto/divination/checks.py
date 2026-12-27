"""Chinese divination checks: accept a TOTO combination for a draw, or redraw it.

Rules were fixed before scoring (see rules_fixed.json) and use only the draw date
and the combination, never past results. How a combination is turned into a
hexagram or elements is our choice; the verdict rules are the traditional ones.

CHECKS[name](ticket, draw_date) -> True (favourable) or False
checked(ticket, draw_date, check) -> (ticket, redraws, accepted)
Needs: pip install ephem==4.2.1 lunar_python==1.5.0
"""
import functools, hashlib, os, sys
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), p) for p in ('../metaphysical', '..')]
from streams import BRANCHES, CYCLE, HE_TU, TRIGRAMS, bazi_parts, lunar, wrap

TRIGRAM_EL = ['metal', 'metal', 'fire', 'wood', 'wood', 'water', 'earth', 'earth']   # Plum Blossom order 1-8
MAX_REDRAWS = 200


@functools.lru_cache(None)
def day_values(d):
    l = lunar(d)
    date_count = BRANCHES.index(l.getYearZhi())+1+abs(l.getMonth())+l.getDay()
    return date_count+BRANCHES.index(l.getTimeZhi())+1, bazi_parts(d)[1]


def cast(t, d):
    """Three lowest numbers -> upper trigram, three highest -> lower; everything plus date and hour -> moving line."""
    t = sorted(t)
    return (sum(t[:3])-1) % 8, (sum(t[3:])-1) % 8, (sum(t)+day_values(d)[0]-1) % 6


def plum_blossom(t, d):
    """Ti-yong reading. The trigram holding the moving line is yong (the matter), the other is ti (the asker).
    Favourable: same element, yong produces ti, or ti overcomes yong."""
    up, low, move = cast(t, d)
    ti, yong = (up, low) if move < 3 else (low, up)
    step = (CYCLE.index(TRIGRAM_EL[yong])-CYCLE.index(TRIGRAM_EL[ti])) % 5
    return step in (0, 4, 2)


def bazi_element(t, d):
    """At least two balls of the draw day's lucky element, and no fewer than balls of the element that overcomes it."""
    lucky = day_values(d)[1]
    foe = CYCLE[(CYCLE.index(lucky)-2) % 5]
    count = lambda e: sum(n % 10 in HE_TU[e] for n in t)
    return count(lucky) >= 2 and count(lucky) >= count(foe)


def moon_blocks(t, d):
    """Jiaobei: one flat and one round side is a yes. A repeatable coin toss, so it doubles as the control."""
    return hashlib.sha256(f'{d} {sorted(t)}'.encode()).digest()[0] % 2 == 0


CHECKS = {f.__name__: f for f in (plum_blossom, bazi_element, moon_blocks)}


def redraw(t, d, check):
    """Until the check accepts, the moving line picks which ball changes; it moves up to the next free number.
    t keeps its order, and a new ball takes the place of the one it replaced."""
    first = t = list(t)
    for k in range(MAX_REDRAWS+1):
        if check(sorted(t), d): return t, k, True
        old = sorted(t)[cast(t, d)[2]]; c = wrap(old+1)
        while c in t: c = wrap(c+1)
        t = [c if n == old else n for n in t]
    return first, k, False


def checked(t, d, check):
    t, k, ok = redraw(t, d, check)
    return sorted(t), k, ok


def checked_ranked(ranked, d, check):
    """A ranked list of 12 whose first six have been checked; the rest are the next best of the unchecked list."""
    t = redraw(ranked[:6], d, check)[0]
    return (t+[n for n in ranked if n not in t])[:12]
