"""Save each statistical predictor's ticket for the next draw, before it happens.
Usage: python3 next_draw.py toto_results_clean.csv OUTDIR   (refuses to overwrite saved picks)"""
import datetime as dt, json, os, sys
import numpy as np
from toto_agent import load, predictors, ranked_all

path, out = sys.argv[1:3]
ids, M = load(path)
rng = np.random.default_rng(ids[-1]+1)
picks = {k: sorted(t[:6]) for k, t in ranked_all(predictors(), M, rng).items()}
name = f'{out}/picks_draw_{ids[-1]+1}.json'
if os.path.exists(name): sys.exit(name+' already saved')
json.dump(dict(draw=ids[-1]+1, history_up_to=ids[-1], saved_at=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), picks=picks), open(name, 'w'), indent=1)
print(open(name).read())
