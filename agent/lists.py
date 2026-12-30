"""Each method's 12 numbers for the next draw, best first, for every bet type.

Ordinary uses the first 6, System 7 to 12 the first 7 to 12, and System Roll the first 5 plus a rolling number.
The first 6 are always the method's ticket. A list that doesn't start with the saved ticket is left out.
"""
import json, os, subprocess, sys, tempfile
import numpy as np
import recipes as R
import streams
from checks import CHECKS, checked_ranked
from invented_picks import next_lists
from toto_agent import load, predictors, ranked_all

CSV = os.path.join(R.ROOT, 'toto', 'toto_results_clean.csv')
BETS = {'6': 6, 'roll': 5, '7': 7, '8': 8, '9': 9, '10': 10, '11': 11, '12': 12}          # bet type -> numbers taken from the list


def rival(draw):
    """The random rival's 6 numbers in the order they were drawn, then 6 more from a seed of their own."""
    six = [int(x)+1 for x in np.random.default_rng([draw, 49]).choice(49, 6, replace=False)]
    rest = [n for n in range(1, 50) if n not in six]
    return six+[int(x) for x in np.random.default_rng([draw, 49, 12]).choice(rest, 6, replace=False)]


def with_votes(stat, day):
    """The statistical lists, the metaphysical ones, their vote, and the checked ones."""
    meta = {k: f.ranked(day) for k, f in streams.METHODS.items()}
    single = [t[:6] for k, t in stat.items() if k != 'combined_vote']+[meta[k][:6] for k in streams.SINGLE]
    grand = streams.ranked_vote(single, streams.wrap(day.timetuple().tm_yday))
    base = dict(chinese_iching=meta['chinese_iching'], chinese_bazi=meta['chinese_bazi'], combined_vote=stat['combined_vote'])
    done = {f'{k}+{c}': checked_ranked(t, day, CHECKS[c]) for k, t in base.items() for c in ('plum_blossom', 'bazi_element')}
    return {**stat, **meta, 'all_streams_vote': grand, **done}


def ranked_lists(draw, day, recipes, rec, tickets):
    """recipes: {'agent': recipe, 'challenger_1': ...}. tickets: every method's ticket for this draw."""
    ids, M = load(CSV); out = {**with_votes(ranked_all(predictors(), M, np.random.default_rng(ids[-1]+1)), day), **next_lists(M)}
    with tempfile.TemporaryDirectory() as t:                                       # the sky methods need modules of their own
        f = os.path.join(t, 'x.json')
        r = subprocess.run([sys.executable, os.path.join(R.ROOT, 'agent', 'sky_tickets.py'), 'lists', str(day), f], capture_output=True, text=True)
        if r.returncode: print(f'no sky lists for draw {draw}:\n{r.stderr}')
        else:
            with open(f) as g: out.update(json.load(g))
    for k, recipe in recipes.items(): out[k] = R.next_ranked(recipe, rec, tickets, draw, day)
    out['random_rival'] = rival(draw)
    for k in tickets:
        if k in out and sorted(out[k][:6]) != tickets[k]: print(f'draw {draw}, {k}: the list {out[k]} does not start with the ticket {tickets[k]}')
    return {k: out[k] for k in tickets if k in out and sorted(out[k][:6]) == tickets[k]}
