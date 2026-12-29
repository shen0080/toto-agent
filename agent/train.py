"""Hourly sandbox training: the agent lives through past draws as if they were live.

    python3 agent/train.py training.json [seconds]              Singapore 6/49
    python3 agent/train.py training-star.json [seconds] star    a Malaysian game: star, power or supreme
    python3 agent/train.py training-4d-magnum.json [seconds] 4d-magnum      4D: also 4d-singapore, 4d-sportstoto, 4d-damacai

Each game trains on its own draws and keeps its own file, so nothing learned in one game reaches another.

Each replay starts with an empty memory, writes formulas using only the draws before a block, locks its best one, plays
the block without its results, is then shown them, and goes on to the next block. So every score is from draws that the
replay had not seen. Beside each replay of the real draws, the same search plays fake random draws. If the real draws hold
a pattern the agent can use, its replays should score higher than the fake ones: that comparison is the luck check, and it
gets as many tries as the real search does.

From hour to hour the agent learns how to search: which settings gave better blind scores. Those settings and the best
formulas were picked because of past draws, so they prove nothing. Only new draws can make a new revision (update.py).
Draws 4143 to 4246 stay sealed: no formula is trained or scored on them. The other games have sealed draws too. 4D replays are in fourd/formula4d.py. This never touches saved picks or state.json.

The site's Hourly training page (site/training.js) reads the saved file: "last" is the newest run with its 3 best replays
on real and on fake draws, and "runs" has one line for each run.
"""
import datetime as dt, json, os, sys, time
import formulas                       # sets one thread for each process before numpy loads
from multiprocessing import Pool
import numpy as np
import data, features, formula4d, invented, rsi          # data and invented: for tests/test_train.py
from games import TOTO, toto_prize
from money_score import score

SETTINGS = dict(block=[25, 50, 100], memory=[300, 600, 10000], size=[6, 12, 18], price=[.0005, .001, .003])
TESTS, KEEP, WORKERS = 1000, 20, 4    # formulas for each block, best replays kept, replays at once
RUNS, TOP = 72, 3                     # runs kept for the page's chart, best replays shown for the last run
SHARES = {int(k): v for k, v in json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'toto', 'money_scores.json')))['typical_share'].items()}


def choose(learned, rng, average=formulas.AVERAGE, settings=SETTINGS, spread=.03):
    """Settings for the next replay: each is drawn by how well it has done, with more chance for ones tried less."""
    out = {}
    for k, options in settings.items():
        def guess(o):
            n, total = learned.get(k, {}).get(str(o), [0, 0.])
            return rng.normal((total+average)/(n+1), spread/(n+1)**.5)
        out[k] = max(options, key=guess)
    return out


def fake(shape, rng):
    o = rng.random(shape).argsort(1); M, X = np.zeros(shape, np.int64), np.zeros(shape, np.int64)
    np.put_along_axis(M, o[:, :6], 1, 1); np.put_along_axis(X, o[:, 6:7], 1, 1)
    return M, X


def worth(game, ticket, win, extra):
    """Prize minus cost of one ticket. A Malaysian jackpot counts as the least it can be."""
    if game == 'singapore': return score(ticket, win, extra, SHARES)
    return toto_prize(game, ticket, dict(win=win, bonus=extra))-TOTO[game]['cost']


def replay(job):
    """One life in the sandbox. job: (seed, settings, real, game), Singapore without a game."""
    if job[3:] and job[3] in formula4d.GAMES: return formula4d.replay(job, TESTS, formulas.named)
    seed, s, real, *game = job; g = formulas.lottery(*game); M, X = g.M, g.X
    if not real: M, X = fake(M.shape, np.random.default_rng([seed, 1])); X = X if g.X is not None else None
    names, _, F = features.build(M, X, g.days, g.ids, extra=True); tie = formulas.ties(g.ids, g.n); balls = lambda row: [int(x)+1 for x in np.flatnonzero(row)]
    use = np.array([k for k in range(rsi.WARMUP, len(M)) if not g.sealed[k]]); start = rsi.FIRST-rsi.WARMUP
    rsi.BUDGET, rsi.MAXSIZE, rsi.PRICE = TESTS, s['size'], s['price']; a = rsi.Agent(len(names), seed, g.n); hits, picked, money, n = [], [], 0, 0
    for e in range(start, len(use), s['block']):
        past, block = use[max(0, e-s['memory']):e], use[e:e+s['block']]
        f, _, k = a.revise(F[past], M[past], tie[past]); n += k                      # only finished draws go in
        t = rsi.tickets(f, F[block], tie[block])                                     # locked
        got = rsi.matches(t, M[block]); hits += got.tolist(); picked += t.tolist()                         # results opened
        money += sum(worth(g.game, [int(x)+1 for x in q], balls(M[d]), None if X is None else int(X[d].argmax())+1) for q, d in zip(t, block))
        a.learn([(g, float(rsi.matches(rsi.tickets(g, F[block], tie[block]), M[block]).mean())) for _, g in a.pop[:20]])
    past = use[-s['memory']:]; f, _, k = a.revise(F[past], M[past], tie[past])         # the formula it would play next
    k = max(range(len(hits)), key=lambda i: (hits[i], i)); d = use[start+k]              # its best draw, the latest if several tie
    moment = dict(draw=int(g.keys[d]) if real else None, ticket=sorted(int(x)+1 for x in picked[k]), win=balls(M[d]))
    return dict(real=real, hits=''.join(map(str, hits)), moment=moment, seed=seed, settings=s, formula=formulas.named(f, names), average=float(np.mean(hits)), blocks=len(names), wins=sum(h >= 3 for h in hits), draws=len(hits), money=money, tested=n+k)


def add(t, r):
    side = t['real' if r['real'] else 'fake']; t['formulas'] += r['tested']*r['real']
    side['replays'] += 1; side['total'] += r['average']; side['best'] = max(side['best'], r['average'])
    if not r['real']: return
    for k, v in r['settings'].items():
        x = t['learned'].setdefault(k, {}).setdefault(str(v), [0, 0.]); x[0] += 1; x[1] += r['average']
    t['best'] = sorted([b for b in t['best'] if b['formula'] != r['formula']]+[{k: v for k, v in r.items() if k not in ('real', 'hits', 'moment')}], key=lambda b: -b['average'])[:KEEP]


def summary(began, ended, results):
    """What the page shows about one run: every replay's score, and the best few in full."""
    side = lambda real: [r for r in results if r['real'] == real]
    show = lambda r: {k: r[k] for k in ('formula', 'average', 'wins', 'luck', 'draws', 'money', 'hits', 'moment') if k in r}
    return dict(started=began, ended=ended, formulas=sum(r['tested'] for r in side(True)),
                **{k: dict(scores=[round(r['average'], 4) for r in side(real)], top=[show(r) for r in sorted(side(real), key=lambda r: -r['average'])[:TOP]]) for k, real in (('real', True), ('fake', False))})


def line(run):
    return dict(ended=run['ended'], formulas=run['formulas'], **{k: [len(run[k]['scores']), round(sum(run[k]['scores'])/len(run[k]['scores']), 5)] for k in ('real', 'fake')})


def now(): return dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(timespec='seconds')


def fresh(blocks, earlier=()):
    return dict(blocks=blocks, earlier=list(earlier), formulas=0, learned={}, best=[], **{k: dict(replays=0, total=0., best=0.) for k in ('real', 'fake')})


def start(path, game='singapore'):
    """What it has learned so far. With a new set of building blocks the scores start again from zero, for real and fake
    draws alike, because scores from different sets can't be compared. The old totals are kept under "earlier"."""
    blocks = formula4d.blocks_of(formula4d.lottery(game)) if game in formula4d.GAMES else formulas.blocks_of(formulas.lottery(game))
    if not os.path.exists(path): return fresh(blocks)
    t = json.load(open(path)); had = t.get('blocks', 51)
    return t if had == blocks else fresh(blocks, t.get('earlier', [])+[dict(blocks=had, formulas=t['formulas'], updated=t['updated'], real=t['real'], fake=t['fake'])])


def main(path, seconds, game='singapore'):
    began = now(); t = start(path, game); results = []; before = sum(e['real']['replays'] for e in t['earlier'])
    stop = time.time()+seconds; least = 0 if game == 'singapore' else 2*WORKERS          # their replays are longer, and the page shows the best 3 of each side
    search = (formula4d.AVERAGE, formula4d.SETTINGS, formula4d.SPREAD) if game in formula4d.GAMES else (36/(49 if game == 'singapore' else TOTO[game]['balls']),)
    with Pool(WORKERS) as pool:
        while True:
            n = before+t['real']['replays']; round_ = time.time()
            jobs = [(n+i, choose(t['learned'], np.random.default_rng([n+i, 2]), *search), real, game) for i in range(WORKERS//2) for real in (True, False)]
            for r in pool.map(replay, jobs, 1): assert r.pop('blocks') == t['blocks']; add(t, r); results.append(r)
            if len(results) >= least and time.time()+(time.time()-round_) > stop: break
    t['updated'] = now(); t['last'] = summary(began, t['updated'], results); t['runs'] = (t.get('runs', [])+[line(t['last'])])[-RUNS:]
    with open(path+'.new', 'w') as f: json.dump(t, f, indent=1)
    os.replace(path+'.new', path)
    print(f"{t['formulas']:,} formulas so far. Real draws: {t['real']}. Fake draws: {t['fake']}")


if __name__ == '__main__': main(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 120, *sys.argv[3:4])
