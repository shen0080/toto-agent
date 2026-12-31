"""Hourly sandbox training: the agent lives through past draws as if they were live.

    python3 agent/train.py training.json [seconds]              Singapore 6/49
    python3 agent/train.py training-star.json [seconds] star    a Malaysian game: star, power or supreme
    python3 agent/train.py training-4d-magnum.json [seconds] 4d-magnum      4D: also 4d-singapore, 4d-sportstoto, 4d-damacai

Each game trains on its own draws and keeps its own file, so nothing learned in one game reaches another.

Each replay starts with an empty memory, or with the formulas of the last debate between AI models (debate.json), writes formulas using only the draws before a block, locks its best one, plays
the block without its results, is then shown them, and goes on to the next block. So every score is from draws that the
replay had not seen. Beside each replay of the real draws, the same search plays fake random draws. If the real draws hold
a pattern the agent can use, its replays should score higher than the fake ones: that comparison is the luck check, and it
gets as many tries as the real search does. There is only one real history, and it is played again and again, so the fakes
are 20 made-up histories that are played again and again too ("twins"). The page shows the real one's place among them.

From hour to hour the agent learns how to search, from practice drills: random draws with a faint pattern hidden in them
(toto/rsi/drills.py). The best formulas were picked because of past draws, so they prove nothing. Only new draws can make a new revision (update.py).
Draws 4143 to 4246 stay sealed: no formula is trained or scored on them. The other games have sealed draws too. 4D replays are in fourd/formula4d.py. This never touches saved picks or state.json.

The site's Hourly training page (site/training.js) reads the saved file: "last" is the newest run with its 3 best replays
on real and on fake draws, "runs" has one line for each run, and "days" one for each day, for good. The page for one run (training-run.html) reads runs/, see keep().
"""
import datetime as dt, json, os, re, sys, time
import formulas                       # sets one thread for each process before numpy loads
from multiprocessing import Pool
import numpy as np
import data, drills, features, formula4d, invented, rsi          # data and invented: for tests/test_train.py
from games import TOTO, toto_prize
from money_score import score

SETTINGS = dict(block=[25, 50, 100], memory=[300, 600, 10000], size=[6, 12, 18], price=[.0005, .001, .003], debate=[0, 1])
TESTS, KEEP, WORKERS = 1000, 20, 4    # formulas for each block, best replays kept, replays at once
TWINS = 20                            # made-up histories. Each is played again and again, just like the one real history
RUNS, TOP = 72, 3                     # runs kept one by one, best replays shown for the last run
DAYS = 400                            # days kept one by one. Older ones become months, so the file stays small however many years this runs
SHARES = {int(k): v for k, v in json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'toto', 'money_scores.json')))['typical_share'].items()}


def choose(learned, rng, settings=SETTINGS, average=.3, spread=.3):
    """Settings for the next replay: each is drawn by the share of the hidden patterns it found in the drills, with more chance for ones tried less."""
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


def stretch(f, names, got, block, keys, real):
    """One block of a replay for the page: the formula that was locked, how many draws it played, its average, and on real draws the first and last of them."""
    return [formulas.named(f, names), len(got), round(float(np.mean(got)), 5), *([int(keys[block[0]]), int(keys[block[-1]])] if real is True else [])]


def replay(job):
    """One life in the sandbox. job: (seed, settings, real, game), Singapore without a game. real is True, False or 'drill'."""
    if job[3:] and job[3] in formula4d.GAMES: return formula4d.replay(job, TESTS, formulas, TWINS, stretch)
    seed, s, real, *game = job; g = formulas.lottery(*game); M, X = g.M, g.X
    if real == 'drill': M, X, most = drills.toto(M.shape, [v for _, v in features.calendar(g.days, g.ids, g.n).values()], X is not None, np.random.default_rng([seed, 7]))
    elif not real: M, X = fake(M.shape, np.random.default_rng([seed % TWINS, 1])); X = X if g.X is not None else None
    names, _, F = features.build(M, X, g.days, g.ids, extra=True); tie = formulas.ties(g.ids, g.n); balls = lambda row: [int(x)+1 for x in np.flatnonzero(row)]
    use = np.array([k for k in range(rsi.WARMUP, len(M)) if not g.sealed[k]]); start = rsi.FIRST-rsi.WARMUP
    rsi.BUDGET, rsi.MAXSIZE, rsi.PRICE = TESTS, s['size'], s['price']; a = rsi.Agent(len(names), seed, g.n); a.pop = formulas.debated('toto', names) if s.get('debate') else []; hits, picked, path, money, n = [], [], [], 0, 0
    for e in range(start, len(use), s['block']):
        past, block = use[max(0, e-s['memory']):e], use[e:e+s['block']]
        f, _, k = a.revise(F[past], M[past], tie[past]); n += k                      # only finished draws go in
        t = rsi.tickets(f, F[block], tie[block])                                     # locked
        got = rsi.matches(t, M[block]); hits += got.tolist(); path.append(stretch(f, names, got, block, g.keys, real)); picked += t.tolist()                         # results opened
        money += sum(worth(g.game, [int(x)+1 for x in q], balls(M[d]), None if X is None else int(X[d].argmax())+1) for q, d in zip(t, block))
        a.learn([(g, float(rsi.matches(rsi.tickets(g, F[block], tie[block]), M[block]).mean())) for _, g in a.pop[:20]])
    if real == 'drill': return dict(real=real, share=(float(np.mean(hits))-a.base)/most, settings=s, blocks=len(names))
    past = use[-s['memory']:]; f, _, k = a.revise(F[past], M[past], tie[past])         # the formula it would play next
    k = max(range(len(hits)), key=lambda i: (hits[i], i)); d = use[start+k]              # its best draw, the latest if several tie
    moment = dict(draw=int(g.keys[d]) if real else None, ticket=sorted(int(x)+1 for x in picked[k]), win=balls(M[d]))
    return dict(real=real, hits=''.join(map(str, hits)), moment=moment, seed=seed, settings=s, formula=formulas.named(f, names), average=float(np.mean(hits)), blocks=len(names), wins=sum(h >= 3 for h in hits), draws=len(hits), money=money, tested=n+k, path=path)


def add(t, r):
    if r['real'] == 'drill':                                                          # the only place where search settings are learned
        t['drills']['replays'] += 1; t['drills']['total'] += r['share']
        for k, v in r['settings'].items(): x = t['learned'].setdefault(k, {}).setdefault(str(v), [0, 0.]); x[0] += 1; x[1] += r['share']
        return
    side = t['real' if r['real'] else 'fake']; t['formulas'] += r['tested']*r['real']
    side['replays'] += 1; side['total'] += r['average']; side['best'] = max(side['best'], r['average'])
    x = t['twins'].setdefault('real' if r['real'] else str(r['seed'] % TWINS), [0, 0.]); x[0] += 1; x[1] += r['average']
    if not r['real']: return
    t['best'] = sorted([b for b in t['best'] if b['formula'] != r['formula']]+[{k: v for k, v in r.items() if k not in ('real', 'hits', 'moment', 'path')}], key=lambda b: -b['average'])[:KEEP]


def summary(began, ended, results):
    """What the page shows about one run: every replay's score, and the best few in full."""
    side = lambda real: [r for r in results if r['real'] is real]
    show = lambda r: {k: r[k] for k in ('formula', 'average', 'wins', 'luck', 'draws', 'money', 'hits', 'moment', 'seed', 'settings', 'path') if k in r}
    return dict(started=began, ended=ended, formulas=sum(r['tested'] for r in side(True)), drills=[round(r['share'], 3) for r in results if r['real'] == 'drill'],
                **{k: dict(scores=[round(r['average'], 4) for r in side(real)], top=[show(r) for r in sorted(side(real), key=lambda r: -r['average'])[:TOP]]) for k, real in (('real', True), ('fake', False))})


def line(run):
    return dict(ended=run['ended'], formulas=run['formulas'], **{k: [len(run[k]['scores']), round(sum(run[k]['scores'])/len(run[k]['scores']), 5)] for k in ('real', 'fake')})


def days(t):
    """One line for each day, made from its runs, so the chart can go back to the start after the runs themselves are gone."""
    if 'days' in t: old, new = [dict(d) for d in t['days']], t['runs'][-1:]
    else: old, new = [], t['runs']                                                    # from before days were kept
    def join(a, b, day): return dict(day=day, runs=a['runs']+b['runs'], formulas=a['formulas']+b['formulas'], **{k: [a[k][0]+b[k][0], round((a[k][0]*a[k][1]+b[k][0]*b[k][1])/(a[k][0]+b[k][0]), 7)] for k in ('real', 'fake')})
    def put(out, x): out[-1:] = [join(out[-1], x, x['day'])] if out and out[-1]['day'] == x['day'] else out[-1:]+[x]
    for r in new: put(old, dict(day=r['ended'][:10], runs=1, formulas=r['formulas'], real=r['real'], fake=r['fake']))
    single = [d for d in old if len(d['day']) == 10]
    if len(single) > DAYS:
        # whole months only, so no month is part days and part month
        first = single[-DAYS]['day'][:7]; out = []
        for d in old: put(out, dict(d, day=d['day'][:7]) if d['day'][:7] < first else d)
        old = out
    return old


def keep(path, t, run):
    """The run's details, for the page that opens from a point on the chart: runs/GAME'S FILE/TIME.json, one file for each run on the chart.
    The game's own file, which every visitor of the training page loads, goes without the longest parts."""
    code = lambda ended: re.sub(r'\D', '', ended)[:14]; folder = os.path.join(os.path.dirname(path), 'runs', os.path.basename(path)[:-5]); os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, code(run['ended'])+'.json'), 'w') as f: json.dump(run, f, separators=(',', ':'))
    for x in set(os.listdir(folder))-{code(r['ended'])+'.json' for r in t['runs']}: os.remove(os.path.join(folder, x))
    return {**run, **{k: {**run[k], 'top': [{a: b for a, b in r.items() if a not in ('seed', 'settings', 'path')} for r in run[k]['top']]} for k in ('real', 'fake')}}


def now(): return dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(timespec='seconds')


NEW = lambda: dict(learned={}, drills=dict(replays=0, total=0.), twins={})      # added on 30 December 2026: before that, settings were learned from the real draws


def fresh(blocks, earlier=()):
    return dict(blocks=blocks, earlier=list(earlier), formulas=0, **NEW(), best=[], **{k: dict(replays=0, total=0., best=0.) for k in ('real', 'fake')})


def start(path, game='singapore'):
    """What it has learned so far. With a new set of building blocks the scores start again from zero, for real and fake
    draws alike, because scores from different sets can't be compared. The old totals are kept under "earlier"."""
    blocks = formula4d.blocks_of(formula4d.lottery(game)) if game in formula4d.GAMES else formulas.blocks_of(formulas.lottery(game))
    if not os.path.exists(path): return fresh(blocks)
    t = json.load(open(path)); had = t.get('blocks', 51)
    if 'twins' not in t: t.update(NEW())
    return t if had == blocks else fresh(blocks, t.get('earlier', [])+[dict(blocks=had, formulas=t['formulas'], updated=t['updated'], real=t['real'], fake=t['fake'])])


def main(path, seconds, game='singapore'):
    began = now(); t = start(path, game); results = []; before = sum(e['real']['replays'] for e in t['earlier'])
    stop = time.time()+seconds; least = 0 if game == 'singapore' else 2*WORKERS               # their replays are longer, and the page shows the best 3 of each side
    settings = formula4d.SETTINGS if game in formula4d.GAMES else SETTINGS; next_ = lambda n: choose(t['learned'], np.random.default_rng([n, 2]), settings)
    with Pool(WORKERS) as pool:
        def play(jobs):
            for r in pool.map(replay, jobs, 1): assert r.pop('blocks') == t['blocks']; add(t, r); results.append(r)
        round_ = 0
        while True:
            began_ = time.time(); n = t['drills']['replays']
            if round_ % 2 == 0: play([(n+i, next_(10**6+n+i), 'drill', game) for i in range(WORKERS)]); began_ = time.time()          # a third of the time goes to drills
            n = before+t['real']['replays']; play([(n+i, next_(n+i), real, game) for i in range(WORKERS//2) for real in (True, False)]); round_ += 1
            if sum(r['real'] != 'drill' for r in results) >= least and time.time()+(time.time()-began_) > stop: break
    t['updated'] = now(); t['last'] = summary(began, t['updated'], results); t['runs'] = (t.get('runs', [])+[line(t['last'])])[-RUNS:]; t['days'] = days(t); t['last'] = keep(path, t, t['last'])
    with open(path+'.new', 'w') as f: json.dump(t, f, indent=1)
    os.replace(path+'.new', path)
    print(f"{t['formulas']:,} formulas so far. Real draws: {t['real']}. Fake draws: {t['fake']}")


if __name__ == '__main__': main(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 120, *sys.argv[3:4])
