"""More 4D methods, added on 30 December 2026 to match the TOTO side: twelve inventions of the agent, three from the Sun, one more vote,
and six picks checked with Chinese divination. The agent's own pick uses none of them, so its record and revisions stay as they were.

    python fourd/extra.py    plays them on the past draws of the four 4D games; adds them to the scores and to history_extra.csv.
                             Needs solar_activity.txt (see agent/update.py). A few minutes.

Every rule was fixed before the first scoring.
  Inventions   the ideas of toto/rsi/invented.py, fed with each draw's first prize: 40 cells, one for each digit in each place. Eight are
               used as they are there, as in formula4d.py. Four needed rules of their own for digits, below.
  The Sun      the 100 past draws whose reading, two days before the draw, was nearest to now; their most drawn digit in each place.
  Checked      a method's number if the reading favours it, otherwise the favoured number that keeps the most of its digits.
BEST are the ten furthest above luck on Singapore's past draws: wins in any order minus the wins luck gives, because a method that repeats a
digit, as chord does, has fewer orders to win with. (Plain wins were the first plan; the first run showed they aren't comparable.) Members can use
those ten. The slime mould plays a refined rule since January 2027 (REFINED in invented.py); the first one gave the last first prize again every
time. Frozen magnet then left the ten; no member's method used it. site/4d-names.js shows how often each won, and test_members.py checks both against scores.json.
"""
import csv, datetime as dt, json, os, sys
import numpy as np
from methods import LIKE, META, METHODS, ROOT, STAT, best, digits_of, text, vote
sys.path.append(os.path.join(ROOT, 'toto', 'rsi'))
import invented as I

SOLAR_FILE = os.path.join(ROOT, 'solar_activity.txt')
SOLAR = ['sunspots', 'solar_radio_flux', 'magnetic_storms']
BEST = ['slime_mould', 'ball_diary', 'parallel_worlds', 'magic_deck', 'wind', 'riemann', 'children', 'chord', 'sandpile', 'quantum_walk']
REST = ['frozen_magnet', 'time_mirror']                                     # tested too, so the luck check counts every one
CHECKED = [(m, c) for m in ('chinese_bazi', 'chinese_iching', 'combined_vote') for c in ('plum_blossom', 'bazi_element')]      # as on the TOTO side
START = 100                                                          # draws before the first pick, as in replay.py


class chord(I.Base):
    """Digits as the ten notes of a major scale. Each place takes the note that sounds best with the last first prize."""
    def setup(s):
        f = 110*2**(np.array([0, 2, 4, 5, 7, 9, 11, 12, 14, 16])/12); s.R = np.zeros((10, 10))
        for h in range(1, 5):
            for k in range(1, 5): a, b = f[:, None]*h, f[None]*k; w = np.abs(a-b)/(.021*np.minimum(a, b)+19); s.R += (np.exp(-3.5*w)-np.exp(-5.75*w))/(h*k)
    def score(s):
        d = s.hist[-1] % 10; every = -s.R[:, d].sum(1)
        return np.concatenate([every-s.R[:, x] for x in d])            # the note in the same place counts twice


class sandpile(I.Base):
    """The same pile on a table of 4 places by 10 digits."""
    def setup(s): s.g = np.full((4, 10), 2)
    def step(s, d, x):
        for b in d: s.g[b//10, b % 10] += 1
        while (s.g >= 4).any():
            f = s.g >= 4; s.g = s.g-4*f; f = np.pad(f, 1).astype(int); s.g += f[:-2, 1:-1]+f[2:, 1:-1]+f[1:-1, :-2]+f[1:-1, 2:]
    def score(s): return s.g.ravel().astype(float)


class children(I.Base):
    """The average, in each place, of two past first prizes: four pairs, the newest first."""
    def score(s):
        v = np.zeros(40); h = s.hist[-4:][::-1]; w = 100
        for a, b in ((h[0], h[1]), (h[0], h[2]), (h[1], h[2]), (h[1], h[3])): v[(a % 10+b % 10)//2+np.arange(4)*10] += w; w /= 10
        return v


class parallel_worlds(I.Base):
    """3,000 worlds with random draws of their own. The 30 closest to our last 40 first prizes vote."""
    U = 3000
    def setup(s): s.r = np.random.default_rng(3040); s.q = []; s.deal()
    def deal(s): s.nxt = s.r.integers(0, 10, (s.U, 4))
    def step(s, d, x): s.q.append((s.nxt == d % 10).sum(1)); s.q = s.q[-40:]; s.deal()
    def score(s): f = np.sum(s.q, 0); v = np.zeros(40); np.add.at(v, s.nxt[np.argsort(-f, kind='stable')[:30]]+np.arange(4)*10, 1); return v


RULES = {k: globals().get(k) or I.REFINED.get(k) or getattr(I, k) for k in BEST+REST}


def inventions(firsts, start):
    """{t: {method: number}} for t from start to len(firsts), which is the next draw. Pick t uses only draws before it. firsts: draws x 4 digits."""
    out = {t: {} for t in range(start, len(firsts)+1)}; cells = firsts+np.arange(4)*10
    for k in sorted(RULES):                                            # in a fixed order, so equal scores are always settled the same way
        m = RULES[k](40); tie = np.random.default_rng([4, *k.encode()])
        for t in range(len(firsts)+1):
            shuffle = tie.random((4, 10))*1e-9
            if t >= start: out[t][k] = best(np.asarray(m.score(), float).reshape(4, 10)+shuffle)
            if t < len(firsts): m.learn(cells[t], 0)
    return out


def sun(days, C, start):
    """The same for the three solar methods. days has one more date than C, the draws' digit counts. Fails if the readings are missing or too old."""
    kept = sys.modules.pop('streams', None), list(sys.path)            # two method folders both have a streams.py, and solar.py needs the other one
    try:
        sys.path[:0] = [os.path.join(ROOT, 'toto', 'astrophysics'), os.path.join(ROOT, 'toto')]
        from solar import readings, solar_table
    finally: sys.path[:] = kept[1]; sys.modules.pop('streams', None); sys.modules.update({'streams': kept[0]} if kept[0] else {})
    F = solar_table(readings(SOLAR_FILE), days); out = {}
    for t in range(start, len(days)):
        out[t] = {}
        for k in SOLAR:
            near = np.argsort(((F[k][:t]-F[k][t])**2).sum(1), kind='stable')[:LIKE]
            out[t][k] = best(C[near].sum(0)+np.tensordot(np.linspace(1, 0, len(near)), C[near], 1)*1e-3)
    return out


def rest(T, key, day):
    """The vote and the checked picks, from the methods' picks T."""
    from member_methods import member_number
    one = lambda m, c: member_number(dict(weights={m: 1}, own='____', avoid='', check=c), T, key, day)
    return {'all_streams_vote': vote([T[m] for m in STAT+META]), **{f'{m}+{c}': one(m, c) for m, c in CHECKED}}


def extras(results, methods, key, day):
    """The new methods' numbers for one coming draw. results: {draw: result}, all before it; methods: the other methods' picks for it."""
    from agent import flat, table
    keys = sorted(results); D = digits_of([results[k]['first'] for k in keys]); out = inventions(D, len(D))[len(D)]
    try: out.update(sun([dt.date.fromisoformat(results[k]['date']) for k in keys]+[day], np.array([table(results[k]) for k in keys], float), len(D))[len(D)])
    except (OSError, ValueError) as e: print(f'no solar 4D numbers: {e!r}')                       # the other methods go on
    return {**out, **rest(methods, key, day)}


def played(results, picks, draws):
    """{draw: the new methods' numbers} for past draws. results holds nothing newer than the last of them."""
    from agent import table
    keys = sorted(results); at = {k: i for i, k in enumerate(keys)}; start = at[min(draws)]; days = [dt.date.fromisoformat(results[k]['date']) for k in keys]
    a = inventions(digits_of([results[k]['first'] for k in keys]), start); b = sun(days, np.array([table(results[k]) for k in keys], float), start)
    return {d: {**a[at[d]], **b[at[d]], **rest(picks[d], d, days[at[d]])} for d in draws}


def past_test(results, picks, draws, prizes):
    """(scores by bet type, scores of the checks, the picks). The same scoring as replay.py."""
    import replay as R
    from bets import BETS, chance, prize
    T = played({k: r for k, r in results.items() if k <= max(draws)}, picks, draws); names = list(T[draws[0]]); res = [results[d] for d in draws]; r = np.random.default_rng(5)
    bets = {b: {m: R.score([T[d][m] for d in draws], res, b, r, prizes=prizes) for m in names if '+' not in m} for b in BETS}
    won = lambda pick: [sum(prize(pick(d), 'ibet', results[d]) > 0 for d in draws), round(sum(chance(pick(d), 'ibet') for d in draws), 1)]
    bases = list(dict.fromkeys(m for m, _ in CHECKED)); add = lambda x: [sum(v) for v in zip(*x)]
    checks = {c: dict(zip(('after', 'luck'), add([won(lambda d: T[d][f'{m}+{c}']) for m in bases]))) for c in ('plum_blossom', 'bazi_element')}
    return bets, dict(methods=len(bases), before=dict(zip(('wins', 'luck'), add([won(lambda d: picks[d][m]) for m in bases]))), after=checks), T


def main():
    sys.path.append(os.path.join(ROOT, 'malaysia'))
    import build_results as B, four, replay as R
    from bets import SINGAPORE
    from games import FOUR, PRIZES_4D
    everything = R.read(); picks, _ = R.walk(everything); draws = R.tested(picks)
    games = [('singapore', os.path.join(R.HERE, 'scores.json'), everything, picks, draws, SINGAPORE)]
    for g in FOUR: x = four.Game(g, B.read(g)); games.append((g, os.path.join(ROOT, 'malaysia', 'scores', g+'.json'), x.results, x.picks, x.tested, PRIZES_4D))
    for g, path, results, picks, draws, prizes in games:
        bets, checks, T = past_test(results, picks, draws, prizes)
        with open(path) as f: s = json.load(f)
        for b in bets: s['bets'][b].update(bets[b])
        s['checks'] = checks
        print(g, len(draws), 'draws', checks)
        for m, x in bets['ibet'].items(): print(f"  {m:20}{x['wins']:5} ({x['expected']}, {x['low']}-{x['high']})  luck {x['luck']:.3f}   Big: {bets['big'][m]['wins']} luck {bets['big'][m]['luck']:.3f} net {bets['big'][m]['prizes']-bets['big'][m]['spent']}")
        if g == 'singapore':
            order = sorted(BEST+REST, key=lambda m: bets['ibet'][m]['expected']-bets['ibet'][m]['wins']); print('best first:', order); names = [m for m in T[draws[0]] if '+' not in m and m != 'all_streams_vote']
            with open(os.path.join(R.HERE, 'history_extra.csv'), 'w', newline='') as f:
                w = csv.writer(f, lineterminator='\n'); w.writerow(['draw', *names]); w.writerows([d, *(T[d][m] for m in names)] for d in draws)
        with open(path, 'w') as f: json.dump(s, f, indent=1)


if __name__ == '__main__': main()
