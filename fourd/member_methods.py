"""Members' 4D methods. A method is a small set of settings, so nothing a member types is ever run.

rules = {"weights": {"moon_phase": 3, ...},   strength 1-5 for any of the 35 methods, or for my_bazi, the member's own 八字 against the draw's
         "own":     "8__8",                   their own digit in any of the four places, _ where the ingredients decide
         "avoid":   "4",                      up to 5 digits never to pick, lowest first
         "bet":     "big" | "small" | "ibet" | "system",
         "mix":     "odd_even" | "low_high",         optional: two odd digits and two even, or two from 0 to 4 and two from 5 to 9
         "check":   "plum_blossom" | "bazi_element"} optional: a Chinese reading that can turn a number down

Each ingredient votes with its strength for its digit in each place, as in agent.py. my_bazi votes in every place for the two He Tu digits
of the element the member's 八字 favours for the draw. The digit with the most votes wins; equal votes are settled by a shuffle fixed for the draw.
With a mix or a check, the number is the one with the most votes among those that pass. If none can pass, the check is dropped, then the mix.
site/pick4d.js runs the same rule in the browser; test_members.py compares the two.
"""
import csv, datetime as dt, os, sys
from functools import lru_cache
import numpy as np
from bets import chance, prize
from methods import METHODS, ROOT
sys.path += [os.path.join(ROOT, 'agent'), os.path.join(ROOT, 'toto', 'divination')]                      # after this folder, so its own modules come first
from bazi import HE_TU, draw_element
from streams import CYCLE, TRIGRAMS, hexagram

HISTORY = os.path.join(ROOT, 'fourd', 'history_picks.csv')


@lru_cache(None)
def ties(draw):
    """The order that settles equal votes: ten digits for each place."""
    return [[int(x) for x in p] for p in np.random.default_rng(60000000+draw).random((4, 10)).argsort(1)]


# ---------- mixes and checks, for all 10,000 numbers at once ----------
ALL = np.arange(10000)[:, None]//np.array([1000, 100, 10, 1]) % 10
SIDE = dict(odd_even=ALL % 2 == 1, low_high=ALL <= 4)
MIXES = {k: x.sum(1) == 2 for k, x in SIDE.items()}
TRIGRAM_EL = np.array([3, 3, 1, 0, 0, 4, 2, 2])                      # Plum Blossom order 1-8, as places in CYCLE; as in toto/divination/checks.py


@lru_cache(None)
def signs(date):
    """What the checks need to know about the draw's date and hour: the Plum Blossom count, and the lucky element."""
    from checks import day_values
    count, lucky = day_values(date); return dict(count=count, lucky=lucky)


def cast(n, count):
    """First two digits -> upper trigram, last two -> lower; all four plus date and hour -> moving line. n: digits, one row for each number."""
    return (n[..., :2].sum(-1)-1) % 8, (n[..., 2:].sum(-1)-1) % 8, (n.sum(-1)+count-1) % 6


def plum_blossom(n, s):
    """The traditional verdict on the two trigrams, as on the TOTO side."""
    up, low, move = cast(n, s['count']); ti, yong = np.where(move < 3, up, low), np.where(move < 3, low, up)
    return np.isin((TRIGRAM_EL[yong]-TRIGRAM_EL[ti]) % 5, (0, 4, 2))


def bazi_element(n, s):
    """At least one digit of the draw's lucky element, and no fewer than of the element that overcomes it."""
    e = CYCLE.index(s['lucky']); count = lambda k: np.isin(n, [int(x) for x in HE_TU[CYCLE[k % 5]]]).sum(-1)
    return (count(e) >= 1) & (count(e) >= count(e-2))


CHECKS = dict(plum_blossom=plum_blossom, bazi_element=bazi_element)


@lru_cache(4096)
def passes(check, date): return CHECKS[check](ALL, signs(date))


def reading(number, date):
    """The hexagram a number casts for its draw, for the Reading page. The same shape as in agent/update.py."""
    n = np.array([int(c) for c in number]); s = signs(date); up, low, move = (int(x) for x in cast(n, s['count']))
    main = TRIGRAMS[low]+TRIGRAMS[up]; changed = tuple(x ^ (i == move) for i, x in enumerate(main))
    return dict(lines=list(main), hexagram=hexagram(main), changed=hexagram(changed), moving_line=move+1, plum_blossom=bool(plum_blossom(n, s)), bazi=bool(bazi_element(n, s)))


def member_number(rules, tickets, draw, date, birth=None):
    """The method's 4D number, or None if nothing it relies on has a pick for this draw. birth is (pillars, luck), for my_bazi only."""
    votes = [[0]*10 for _ in range(4)]
    for m, w in rules['weights'].items():
        if m in tickets:
            for i, c in enumerate(tickets[m]): votes[i][int(c)] += w
    if 'my_bazi' in rules['weights'] and birth:
        for x in HE_TU[draw_element(*birth, date)]:
            for v in votes: v[int(x)] += rules['weights']['my_bazi']
    if '_' in rules['own'] and not any(map(any, votes)): return None
    mix, check = rules.get('mix'), rules.get('check')
    if not mix and not check:
        return ''.join(o if o != '_' else str(max((d for d in order if str(d) not in rules['avoid']), key=v.__getitem__))
                       for o, v, order in zip(rules['own'], votes, ties(draw)))
    # The most votes first, then the earlier place in the shuffle, the first digit before the second: the same number as above if nothing were asked of it.
    left = [[d for d in range(10) if (str(d) == o if o != '_' else str(d) not in rules['avoid'])] for o in rules['own']]
    ok = np.zeros(10000, bool); ok[[a*1000+b*100+c*10+d for a in left[0] for b in left[1] for c in left[2] for d in left[3]]] = True
    V, rank = np.array(votes), np.array([[order.index(d) for d in range(10)] for order in ties(draw)]); place = np.arange(4)
    value = V[place, ALL].sum(1)*10000-rank[place, ALL]@np.array([1000, 100, 10, 1])
    tests = [MIXES[mix]] if mix else []
    for want in (tests+[passes(check, date)] if check else tests), tests, []:
        good = np.logical_and.reduce([ok, *want])
        if good.any(): return f'{int(np.where(good, value, -10**9).argmax()):04}'


@lru_cache(None)
def history():
    """Every method's pick for the past test, {draw: picks}. Written by build_history.py and extra.py."""
    out = {}
    for path in (HISTORY, HISTORY.replace('picks', 'extra')):
        with open(path) as f:
            for r in csv.DictReader(f): out.setdefault(int(r.pop('draw')), {}).update(r)
    return out


def past_test(rules, results, birth=None):
    """Past draws won with the method's bet type, and the number luck gives on average. Shown to the member, never used for the ranking."""
    wins, luck = 0, 0.0
    for d, tickets in history().items():
        n = member_number(rules, tickets, d, dt.date.fromisoformat(results[d]['date']), birth)
        if n: wins += prize(n, rules['bet'], results[d]) > 0; luck += chance(n, rules['bet'])
    return dict(replay_wins=wins, replay_luck=round(luck, 1))
