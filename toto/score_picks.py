"""Score any prediction method: one six-number combination per draw.

Usage: python3 score_picks.py picks.csv        (columns: draw_number,n1,n2,n3,n4,n5,n6)
   or: from score_picks import score_picks; score_picks({3095: [1, 2, 3, 4, 5, 6], ...})

+1 for 3 or more winning numbers, otherwise -1 (2 plus the additional number is -1).
Every draw that is picked counts, and results are compared with 10,000 random pickers.
Draws in the holdout (the newest 104 up to draw 4246) are refused unless final_check=True.
"""
import csv, os, sys
import numpy as np
from toto_agent import score, P_WIN

RESULTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'toto_results_clean.csv')
HOLDOUT_DRAWS = range(4143, 4247)


def score_picks(picks, final_check=False, results=RESULTS):
    wins = {int(r['draw_number']): [int(r[f'n{k}']) for k in range(1, 7)]
            for r in csv.DictReader(open(results)) if r['current_6_from_49_format'] == 'yes'}
    if not picks: raise ValueError('no picks')
    for d, t in picks.items():
        if d not in wins: raise ValueError(f'draw {d}: no 6-from-49 result')
        if d in HOLDOUT_DRAWS and not final_check: raise ValueError(f'draw {d} is reserved for the final check')
        if len(t) != 6 or len(set(t)) != 6 or not all(1 <= x <= 49 for x in t):
            raise ValueError(f'draw {d}: need six different numbers from 1 to 49')
    s = [score(t, wins[d]) for d, t in picks.items()]
    n, w = len(s), s.count(1)
    rand = np.random.default_rng(7).binomial(n, P_WIN, 10000)
    return dict(draws=n, wins=w, score=sum(s), average=round(sum(s)/n, 4), expected_wins_by_chance=round(n*P_WIN, 1),
                random_pickers_at_least_as_good=float((rand >= w).mean()))


if __name__ == '__main__':
    rows = list(csv.DictReader(open(sys.argv[1])))
    picks = {int(r['draw_number']): [int(r[f'n{k}']) for k in range(1, 7)] for r in rows}
    if len(picks) != len(rows): sys.exit('only one combination per draw is allowed')
    print(score_picks(picks))
