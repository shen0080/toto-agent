"""Score the metaphysical streams on the same draws as toto_agent.py's replay.
Usage: python3 score_streams.py toto_results_clean.csv metaphysical_scores.json"""
import csv, datetime as dt, json, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from toto_agent import HOLDOUT, P_WIN, WARMUP, score
from streams import METHODS

rows = [r for r in csv.DictReader(open(sys.argv[1])) if r['current_6_from_49_format'] == 'yes'][:-HOLDOUT][WARMUP:]
win = [{int(r[f'n{k}']) for k in range(1, 7)} for r in rows]; n = len(rows)
rng = np.random.default_rng(7)
rw = rng.binomial(n, P_WIN, 200000)
res = {}
for k, f in METHODS.items():
    t = [f(dt.date.fromisoformat(r['date'])) for r in rows]
    assert all(len(set(x)) == 6 and 1 <= min(x) and max(x) <= 49 for x in t)
    s = [score(a, b) for a, b in zip(t, win)]; w = s.count(1)
    res[k] = dict(wins=w, score=sum(s), random_pickers_at_least_as_good=float((rw >= w).mean()),
                  avg_matches=float(np.mean([len(set(a) & b) for a, b in zip(t, win)])), different_tickets=len(set(map(tuple, t))))
    print(f'{k:20s}', res[k])
top = max(v['wins'] for v in res.values())
best = float((rng.choice(rw, (50000, len(res))).max(1) >= top).mean())
print(n, 'draws', rows[0]['draw_number'], rows[-1]['draw_number'], 'expected wins', n*P_WIN, 'best', top, 'random best as good', best, '95% range', np.percentile(rw, [2.5, 97.5]))
json.dump(dict(draws=n, first=int(rows[0]['draw_number']), last=int(rows[-1]['draw_number']), expected_wins=n*P_WIN, random_best_as_good=best, streams=res), open(sys.argv[2], 'w'), indent=1)
