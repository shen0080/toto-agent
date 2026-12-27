"""Run every stream at once and lock the tickets for one draw.
Usage: python3 run_all.py DRAW_NUMBER YYYY-MM-DD STATISTICAL_PICKS.json OUT.json
Refuses to overwrite a locked file."""
import datetime as dt, json, os, sys
from streams import METHODS, SINGLE, vote, wrap

draw, day, stat_path, out = int(sys.argv[1]), dt.date.fromisoformat(sys.argv[2]), sys.argv[3], sys.argv[4]
if os.path.exists(out): sys.exit(f'{out} is already locked')
stat = json.load(open(stat_path))['picks']
meta = {k: f(day) for k, f in METHODS.items()}
single = [t for k, t in stat.items() if k != 'combined_vote']+[meta[k] for k in SINGLE]
grand = vote(single, wrap(day.timetuple().tm_yday))
json.dump(dict(draw_number=draw, draw_date=str(day), locked_at=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
               picks={**meta, 'all_streams_vote': grand}, statistical_picks=stat), open(out, 'w'), indent=1)
print(open(out).read())
