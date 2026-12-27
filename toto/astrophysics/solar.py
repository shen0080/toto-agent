"""Solar activity streams: sunspots, solar radio flux and magnetic storms.

Usage: python3 solar.py ../toto_results_clean.csv solar_activity.txt score solar_scores.json
       python3 solar.py ../toto_results_clean.csv solar_activity.txt YYYY-MM-DD predictions
solar_activity.txt: https://kp.gfz.de/app/files/Kp_ap_Ap_SN_F107_since_1932.txt (GFZ Potsdam, CC BY 4.0;
sunspot numbers WDC-SILSO, CC BY-NC 4.0). Download it again before locking new tickets.

Tickets use readings from two days before the draw, so they can be made the day before.
The rule for turning a reading into a ticket is the one in streams.py, unchanged.
The newest 104 draws are never scored.
"""
import csv, datetime as dt, json, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from toto_agent import HOLDOUT, P_WIN, WARMUP, load, score
from factors import table
from streams import ticket


def readings(path):
    """date -> [sunspots, radio flux, day's storm level, storm level at draw time]; None if missing."""
    out = {}
    for line in open(path):
        if line.startswith('#'): continue
        c = line.split(); v = [float(c[24]), float(c[25]), float(c[23]), float(c[7+3])]    # c[10]: 09-12 UTC
        out[dt.date(*map(int, c[:3]))] = [np.log1p(x) if x >= 0 else None for x in v]
    return out


def column(R, days, k, lag):
    """Reading k, lag days before each draw; a missing one falls back to the last before it."""
    col = []
    for d in days:
        x = d-dt.timedelta(days=lag)
        for _ in range(8):
            if R.get(x) and R[x][k] is not None: break
            x -= dt.timedelta(days=1)
        else: raise ValueError(f'no reading near {d}: download solar_activity.txt again')
        col.append([R[x][k]])
    return np.array(col)


def solar_table(R, days):
    return dict(sunspots=column(R, days, 0, 2), solar_radio_flux=column(R, days, 1, 2), magnetic_storms=column(R, days, 2, 2))


def tickets(F, i, M): return {k: ticket(X[:i], X[i], M[:i]) for k, X in F.items()}


def main():
    path, solar, mode, out = sys.argv[1:5]
    ids, M = load(path); R = readings(solar)
    date = {int(r['draw_number']): dt.date.fromisoformat(r['date']) for r in csv.DictReader(open(path)) if r['date']}
    if mode != 'score':
        day, name = dt.date.fromisoformat(mode), f'{out}/solar_picks_draw_{ids[-1]+1}.json'
        if os.path.exists(name): sys.exit(f'{name} is already locked')
        if day-dt.timedelta(days=2) not in R: sys.exit('download solar_activity.txt again first')
        F = solar_table(R, [date[i] for i in ids]+[day])
        json.dump(dict(draw_number=ids[-1]+1, draw_date=str(day), history_up_to=ids[-1],
                       locked_at=dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'), picks=tickets(F, len(ids), M)), open(name, 'w'), indent=1)
        return print(json.dumps(json.load(open(name))))
    ids, M = ids[:-HOLDOUT], M[:-HOLDOUT]; days = [date[i] for i in ids]; N = len(ids)
    F = solar_table(R, days); rng = np.random.default_rng(7)
    # Links: two days before and at the draw itself, corrected together with the sky factors.
    L = {**{k+'_2_days_before': X for k, X in F.items()}, 'sunspots_draw_day': column(R, days, 0, 0),
         'solar_radio_flux_draw_day': column(R, days, 1, 0), 'magnetic_storms_draw_time': column(R, days, 3, 0), **table(days)}
    Y = (M-M.mean(0))/M.std(0); Q = [np.linalg.qr(X-X.mean(0))[0] for X in L.values()]
    link = lambda y: np.array([((q.T @ y)**2).sum()/q.shape[1] for q in Q])
    real = link(Y); fake = np.array([link(Y[rng.permutation(N)]) for _ in range(5000)])
    p = ((fake >= real).sum(0)+1)/5001
    z, zf = (real-fake.mean(0))/fake.std(0), (fake-fake.mean(0))/fake.std(0)
    adj = ((zf.max(1)[:, None] >= z).sum(0)+1)/5001
    links = {k: dict(p=float(a), p_allowing_for_all_factors=float(b)) for k, a, b in zip(L, p, adj)}
    for k, v in links.items(): print(f'{k:32s}', v)
    picks = [tickets(F, i, M) for i in range(WARMUP, N)]; win = [set(np.flatnonzero(r)+1) for r in M[WARMUP:]]; n = len(win)
    rw = rng.binomial(n, P_WIN, 200000); res = {}
    for k in F:
        w = sum(score(t[k], x) == 1 for t, x in zip(picks, win))
        res[k] = dict(wins=w, score=2*w-n, random_pickers_at_least_as_good=float((rw >= w).mean()))
        print(f'{k:32s}', res[k])
    top = max(v['wins'] for v in res.values()); best = float((rng.choice(rw, (50000, len(res))).max(1) >= top).mean())
    print(n, 'draws; expected wins', n*P_WIN, 'random best as good', best)
    json.dump(dict(link_test_draws=N, links=links, draws=n, first=ids[WARMUP], last=ids[-1], expected_wins=n*P_WIN,
                   random_best_as_good=best, streams=res), open(out, 'w'), indent=1)


if __name__ == '__main__': main()
