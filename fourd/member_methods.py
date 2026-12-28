"""Members' 4D methods. A method is a small set of settings, so nothing a member types is ever run.

rules = {"weights": {"moon_phase": 3, ...},   strength 1-5 for any of the 22 methods, or for my_bazi, the member's own 八字 against the draw's
         "own":     "8__8",                   their own digit in any of the four places, _ where the ingredients decide
         "avoid":   "4",                      up to 5 digits never to pick, lowest first
         "bet":     "big" | "small" | "ibet" | "system"}

Each ingredient votes with its strength for its digit in each place, as in agent.py. my_bazi votes in every place for the two He Tu digits
of the element the member's 八字 favours for the draw. The digit with the most votes wins; equal votes are settled by a shuffle fixed for the draw.
site/pick4d.js runs the same rule in the browser; test_members.py compares the two.
"""
import csv, datetime as dt, os, sys
from functools import lru_cache
import numpy as np
from bets import chance, prize
from methods import METHODS, ROOT
sys.path.append(os.path.join(ROOT, 'agent'))                      # after this folder, so its own modules come first
from bazi import HE_TU, draw_element

HISTORY = os.path.join(ROOT, 'fourd', 'history_picks.csv')


@lru_cache(None)
def ties(draw):
    """The order that settles equal votes: ten digits for each place."""
    return [[int(x) for x in p] for p in np.random.default_rng(60000000+draw).random((4, 10)).argsort(1)]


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
    return ''.join(o if o != '_' else str(max((d for d in order if str(d) not in rules['avoid']), key=v.__getitem__))
                   for o, v, order in zip(rules['own'], votes, ties(draw)))


@lru_cache(None)
def history():
    """Every method's pick for the past test, {draw: picks}. Written by build_history.py."""
    with open(HISTORY) as f: return {int(r.pop('draw')): r for r in csv.DictReader(f)}


def past_test(rules, results, birth=None):
    """Past draws won with the method's bet type, and the number luck gives on average. Shown to the member, never used for the ranking."""
    wins, luck = 0, 0.0
    for d, tickets in history().items():
        n = member_number(rules, tickets, d, dt.date.fromisoformat(results[d]['date']), birth)
        if n: wins += prize(n, rules['bet'], results[d]) > 0; luck += chance(n, rules['bet'])
    return dict(replay_wins=wins, replay_luck=round(luck, 1))
