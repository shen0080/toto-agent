"""Tickets that need the sky and solar modules (kept apart: two method folders both have a streams.py).

python3 agent/sky_tickets.py history OUT.json          every past draw used for learning
python3 agent/sky_tickets.py solar YYYY-MM-DD OUT.json  solar tickets for the next draw
"""
import csv, datetime as dt, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(ROOT, 'toto', 'astrophysics'), os.path.join(ROOT, 'toto')]
from factors import table
from solar import readings, solar_table
from streams import ticket
from toto_agent import WARMUP, load

CSV = os.path.join(ROOT, 'toto', 'toto_results_clean.csv')
SOLAR = os.path.join(ROOT, 'solar_activity.txt')


def setup():
    ids, M = load(CSV)
    date = {int(r['draw_number']): r['date'] for r in csv.DictReader(open(CSV))}
    return ids, M, [dt.date.fromisoformat(date[i]) for i in ids]


if sys.argv[1] == 'history':
    last = 4142                                             # draws 4143-4246 stay reserved for the final check
    ids, M, days = setup(); n = ids.index(last)+1
    ids, M, days = ids[:n], M[:n], days[:n]
    F = {**table(days), **solar_table(readings(SOLAR), days)}
    out = {ids[i]: {k: ticket(X[:i], X[i], M[:i]) for k, X in F.items()} for i in range(WARMUP, n)}
    json.dump(out, open(sys.argv[2], 'w'))
else:
    # Uses the newest reading at least two days before the draw. Straight after a draw that
    # is a day or two older than in the replay, because later readings do not exist yet.
    ids, M, days = setup(); day = dt.date.fromisoformat(sys.argv[2])
    F = solar_table(readings(SOLAR), days+[day])
    json.dump({k: ticket(X[:-1], X[-1], M) for k, X in F.items()}, open(sys.argv[3], 'w'))
