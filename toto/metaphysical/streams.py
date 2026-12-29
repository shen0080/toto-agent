"""Metaphysical TOTO streams: six methods from four traditions plus a vote.

Every rule was fixed before any scoring and depends only on the draw date and
time (18:30 Singapore), so past results cannot leak in and nothing is tuned.
None of these traditions defines a way to pick 6 balls from 49. The calendar and
sky values are computed the traditional way; turning them into balls is our choice.

METHODS[name](draw_date, history=None) -> six sorted numbers from 1 to 49.
METHODS[name].ranked(draw_date) -> 12 numbers, best first; the first six are the ticket, the rest are for System bets.
Needs: pip install ephem==4.2.1 lunar_python==1.5.0
"""
import datetime as dt
import functools
import math
from collections import Counter
import ephem
from lunar_python import Solar

HOUR, MINUTE, UTC_OFFSET = 18, 30, 8
BALLS = 49                                        # malaysia/lotto.py sets 50, 55 or 58; each of those is a new method with its own record
wrap = lambda n: (int(n)-1) % BALLS+1
root = lambda n: (int(n)-1) % 9+1                 # digital root
near = lambda n, anchor: min((n-anchor) % BALLS, (anchor-n) % BALLS)


def in_order(candidates):
    """The candidates as written, then again until there are 12; a repeat moves up to the next free number."""
    out = []
    while len(out) < 12:
        c = wrap(candidates[len(out) % len(candidates)])
        while c in out: c = wrap(c+1)
        out.append(c)
    return out


def by_value(value, anchor):
    """The 12 highest values; ties go to the number nearest the anchor."""
    return sorted(range(1, BALLS+1), key=lambda n: (-value(n), near(n, anchor), n))[:12]


def top_six(value, anchor): return sorted(by_value(value, anchor)[:6])


def method(ranked):
    """A method is written as its ranked list; calling it gives the ticket, which is the first six."""
    @functools.wraps(ranked)
    def ticket(d, history=None): return sorted(ranked(d)[:6])
    ticket.ranked = ranked
    return ticket


# ---------- Chinese ----------
CYCLE = ['wood', 'fire', 'earth', 'metal', 'water']               # each produces the next
HE_TU = dict(water=(1, 6), fire=(2, 7), wood=(3, 8), metal=(4, 9), earth=(5, 0))
STEMS, BRANCHES = '甲乙丙丁戊己庚辛壬癸', '子丑寅卯辰巳午未申酉戌亥'
STEM_EL = [CYCLE[i//2] for i in range(10)]
BRANCH_EL = ['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water']


def lunar(d): return Solar.fromYmdHms(d.year, d.month, d.day, HOUR, MINUTE, 0).getLunar()


def bazi_parts(d):
    l = lunar(d)
    pillars = [l.getYearInGanZhiExact(), l.getMonthInGanZhiExact(), l.getDayInGanZhi(), l.getTimeInGanZhi()]
    els = [e for p in pillars for e in (STEM_EL[STEMS.index(p[0])], BRANCH_EL[BRANCHES.index(p[1])])]
    me = CYCLE.index(STEM_EL[STEMS.index(pillars[2][0])])
    support = sum(e in (CYCLE[me], CYCLE[me-1]) for e in els)
    # weak day master: helped by the element that produces it; strong: by the one it produces
    lucky = CYCLE[me-1] if support < 4 else CYCLE[(me+1) % 5]
    stars = ['一二三四五六七八九'.index(s.toString()[0])+1 for s in
             (l.getDayNineStar(), l.getTimeNineStar(), l.getMonthNineStar(), l.getYearNineStar())]
    s, b = STEMS.index(pillars[2][0]), BRANCHES.index(pillars[2][1])
    return pillars, lucky, stars, next(i for i in range(60) if i % 10 == s and i % 12 == b)+1


@method
def chinese_bazi(d):
    """Four Pillars lucky element -> He Tu digits, ranked by the Flying Stars."""
    _, lucky, stars, day60 = bazi_parts(d)
    return by_value(lambda n: 10*(n % 10 in HE_TU[lucky])+sum(w*(root(n) == s) for w, s in zip((4, 3, 2, 1), stars)), day60)


# Trigrams in Plum Blossom order 1-8, lines from the bottom; King Wen numbers by [lower][upper].
TRIGRAMS = [(1, 1, 1), (1, 1, 0), (1, 0, 1), (1, 0, 0), (0, 1, 1), (0, 1, 0), (0, 0, 1), (0, 0, 0)]
KING_WEN = [[1, 43, 14, 34, 9, 5, 26, 11], [10, 58, 38, 54, 61, 60, 41, 19], [13, 49, 30, 55, 37, 63, 22, 36],
            [25, 17, 21, 51, 42, 3, 27, 24], [44, 28, 50, 32, 57, 48, 18, 46], [6, 47, 64, 40, 59, 29, 4, 7],
            [33, 31, 56, 62, 53, 39, 52, 15], [12, 45, 35, 16, 20, 8, 23, 2]]
def hexagram(lines): return KING_WEN[TRIGRAMS.index(tuple(lines[:3]))][TRIGRAMS.index(tuple(lines[3:]))]


def iching_parts(d):
    l = lunar(d)
    total = BRANCHES.index(l.getYearZhi())+1+abs(l.getMonth())+l.getDay()
    hour = BRANCHES.index(l.getTimeZhi())+1
    up, low, move = (total-1) % 8, (total+hour-1) % 8, (total+hour-1) % 6
    main = TRIGRAMS[low]+TRIGRAMS[up]
    changed = tuple(x ^ (i == move) for i, x in enumerate(main))
    mutual = main[1:4]+main[2:5]
    return [hexagram(h) for h in (main, changed, mutual, tuple(1-x for x in main), main[::-1])], up+1, low+1, move+1


@method
def chinese_iching(d):
    """Plum Blossom hexagrams: main, changed, mutual, opposite, reversed; then the moving line."""
    hexes, up, low, move = iching_parts(d)
    return in_order(hexes+[move])


# ---------- Sky positions ----------
def longitudes(d):
    t = dt.datetime(d.year, d.month, d.day, HOUR, MINUTE)-dt.timedelta(hours=UTC_OFFSET)
    out = {}
    for name in ('Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'):
        b = getattr(ephem, name)(t, epoch=t)
        out[name] = math.degrees(ephem.Ecliptic(b, epoch=t).lon) % 360
    return out


# ---------- Western ----------
@method
def western_astrology(d):
    """Sun to Jupiter, then Saturn: the zodiac circle is cut into 49 equal parts, one per ball."""
    lon = longitudes(d)
    return in_order([int(lon[p]/360*BALLS)+1 for p in ('Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn')])


@method
def western_numerology(d):
    """Pythagorean: ranks balls by digital root against the date's life path, day, month and year."""
    path = root(sum(map(int, d.strftime('%Y%m%d'))))
    keys = ((path, 4), (root(d.day), 3), (root(d.month), 2), (root(d.year), 1))
    return by_value(lambda n: sum(w for k, w in keys if root(n) == k), wrap(d.day+d.month))


# ---------- Indian ----------
GRAHA = dict(Sun=1, Moon=2, Jupiter=3, Rahu=4, Mercury=5, Venus=6, Ketu=7, Saturn=8, Mars=9)
DASHA = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']
SIGN_LORD = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter']
DAY_LORD = ['Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Sun']


def vedic_parts(d):
    lon = longitudes(d)
    ayanamsa = 23.853+(d.year+d.timetuple().tm_yday/365.25-2000)*50.29/3600       # Lahiri
    moon = (lon['Moon']-ayanamsa) % 360
    nak = int(moon/(360/27)); tithi = int(((lon['Moon']-lon['Sun']) % 360)/12)+1
    return nak+1, tithi, DASHA[nak % 9], SIGN_LORD[int(moon/30)], DAY_LORD[d.weekday()]


@method
def indian_vedic(d):
    """Nakshatra and tithi numbers, then balls ruled by the nakshatra, Moon-sign and weekday lords."""
    nak, tithi, nl, sl, dl = vedic_parts(d)
    return by_value(lambda n: 10*(n in (nak, tithi))+3*(root(n) == GRAHA[nl])+2*(root(n) == GRAHA[sl])+2*(root(n) == GRAHA[dl]), nak+tithi)


# ---------- Egyptian ----------
def egyptian_parts(d):
    """365-day civil calendar, counted from 1 Thoth of Nabonassar year 1 (Julian day 1448638)."""
    day = (d.toordinal()+1721425-1448638) % 365
    return day//30+1, day % 30+1, day//10+1             # month (13 = the five extra days), day, decan


@method
def egyptian_decans(d):
    """Decan, day and month, then steps of 7, 9 (the Ennead) and 42 (judges of Ma'at) from the decan."""
    month, day, decan = egyptian_parts(d)
    return in_order([decan, day, month, decan+day+7, decan+month+9, day+month+42])


SINGLE = {f.__name__: f for f in (chinese_bazi, chinese_iching, western_astrology, western_numerology, indian_vedic, egyptian_decans)}


def ranked_vote(tickets, anchor):
    c = Counter(n for t in tickets for n in t)
    return by_value(lambda n: c[n], anchor)


def vote(tickets, anchor): return sorted(ranked_vote(tickets, anchor)[:6])


@method
def metaphysical_vote(d):
    """Numbers most of the six streams agree on; ties go to those nearest the day of the year."""
    return ranked_vote([f(d) for f in SINGLE.values()], wrap(d.timetuple().tm_yday))


METHODS = {**SINGLE, 'metaphysical_vote': metaphysical_vote}
