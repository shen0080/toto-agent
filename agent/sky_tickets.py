"""Tickets that need the sky and solar modules (kept apart: two method folders both have a streams.py).

python3 agent/sky_tickets.py history OUT.json          every past draw used for learning
python3 agent/sky_tickets.py solar YYYY-MM-DD OUT.json  solar tickets for the next draw
python3 agent/sky_tickets.py lists YYYY-MM-DD OUT.json  every sky and solar method's 12 numbers for the next draw, best first
python3 agent/sky_tickets.py past OUT.json              the same for every past draw used in the test
"""
import csv, datetime as dt, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(ROOT, 'toto', 'astrophysics'), os.path.join(ROOT, 'toto')]
from factors import table
from solar import readings, solar_table
from streams import all_ranked, ranked, ticket
from toto_agent import WARMUP, load

CSV = os.path.join(ROOT, 'toto', 'toto_results_clean.csv')
SOLAR = os.path.join(ROOT, 'solar_activity.txt')


def setup():
    ids, M = load(CSV)
    date = {int(r['draw_number']): r['date'] for r in csv.DictReader(open(CSV))}
    return ids, M, [dt.date.fromisoformat(date[i]) for i in ids]


if sys.argv[1] in ('history', 'past'):
    last = 4142                                             # draws 4143-4246 stay reserved for the final check
    ids, M, days = setup(); n = ids.index(last)+1
    ids, M, days = ids[:n], M[:n], days[:n]
    sky, sun = table(days), solar_table(readings(SOLAR), days); F = {**sky, **sun}
    if sys.argv[1] == 'past': out = {ids[i]: {**all_ranked(sky, i, M), **{k: ranked(X[:i], X[i], M[:i]) for k, X in sun.items()}} for i in range(WARMUP, n)}
    else: out = {ids[i]: {k: ticket(X[:i], X[i], M[:i]) for k, X in F.items()} for i in range(WARMUP, n)}
    json.dump(out, open(sys.argv[2], 'w'))
elif sys.argv[1] == 'lists':
    ids, M, days = setup(); day = dt.date.fromisoformat(sys.argv[2]); out = all_ranked(table(days+[day]), len(ids), M)
    try: out.update({k: ranked(X[:-1], X[-1], M) for k, X in solar_table(readings(SOLAR), days+[day]).items()})
    except (OSError, ValueError) as e: print(f'no solar lists: {e!r}', file=sys.stderr)      # the sky methods go on
    json.dump(out, open(sys.argv[3], 'w'))
else:
    # Uses the newest reading at least two days before the draw. Straight after a draw that
    # is a day or two older than in the replay, because later readings do not exist yet.
    ids, M, days = setup(); day = dt.date.fromisoformat(sys.argv[2])
    F = solar_table(readings(SOLAR), days+[day])
    json.dump({k: ticket(X[:-1], X[-1], M) for k, X in F.items()}, open(sys.argv[3], 'w'))
