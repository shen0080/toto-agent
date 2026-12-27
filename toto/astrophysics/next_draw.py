"""Lock the sky-factor tickets for the next draw. Refuses to overwrite a locked file.
Usage: python3 next_draw.py ../toto_results_clean.csv YYYY-MM-DD predictions"""
import csv, datetime as dt, json, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from toto_agent import load
from factors import table
from streams import all_tickets

path, day, folder = sys.argv[1], dt.date.fromisoformat(sys.argv[2]), sys.argv[3]
ids, M = load(path); out = f'{folder}/picks_draw_{ids[-1]+1}.json'
if os.path.exists(out): sys.exit(f'{out} is already locked')
date = {int(r['draw_number']): r['date'] for r in csv.DictReader(open(path))}
F = table([dt.date.fromisoformat(date[i]) for i in ids]+[day])
json.dump(dict(draw_number=ids[-1]+1, draw_date=str(day), history_up_to=ids[-1],
               locked_at=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
               sky={k: X[-1].tolist() for k, X in F.items()}, picks=all_tickets(F, len(ids), M)), open(out, 'w'), indent=1)
print(json.dumps(json.load(open(out))))
