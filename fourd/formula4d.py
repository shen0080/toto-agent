"""The search for the agent's own 4D formulas: the same search as in TOTO (toto/rsi/rsi.py), with digits in place of balls.

A formula gives every digit a value in each of the four places, and the highest digit in each place makes the number. Exact
4D wins are far too rare to learn from, so a formula is scored on digits in the right place: the average over the 23
winning numbers, which is 0.4 by luck. Used by agent/train.py (hourly training) and agent/formulas.py (the next pick).

The games are 4d-singapore, 4d-magnum, 4d-sportstoto and 4d-damacai. Each has its own draws, sealed draws and formulas.
"""
import csv, datetime as dt, functools, os, sys
from types import SimpleNamespace
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path[:0] = [os.path.join(ROOT, 'toto', 'rsi'), HERE]; sys.path.append(os.path.join(ROOT, 'malaysia'))
import drills, features, invented, rsi
from bets import SINGAPORE, chance, orders, prize
from games import FIRST_LIVE, FOUR, PRIZES_4D

GAMES = ['4d-singapore', *('4d-'+g for g in FOUR)]
AVERAGE = .4                                                  # digits in the right place in a winning number, by luck
SG_SEALED, SG_LIVE = range(5425, 5581), 5581                  # as in replay.py: SEALED draws before FIRST_LIVE
# A 4D draw has 23 numbers, so scores vary less than in TOTO and there are more draws: longer blocks and smaller prices.
SETTINGS = dict(block=[100, 200, 400], memory=[600, 1200, 10000], size=[6, 12, 18], price=[.00005, .0001, .0003], debate=[0, 1])
PLACE = np.arange(4)
T3 = slice(0, 3)


def lottery(game):
    """One game's draws, oldest first. D: draws x 23 numbers x 4 digits, first prize first."""
    if game == '4d-singapore':
        with open(os.path.join(HERE, 'results.csv')) as f: rows = [(int(r['draw']), r) for r in csv.DictReader(f)]
    else:
        with open(os.path.join(ROOT, 'malaysia', 'results', game[3:]+'.csv')) as f: rows = [(int(r['date'].replace('-', '')), r) for r in csv.DictReader(f)]
    rows.sort(key=lambda x: x[0]); keys = [k for k, _ in rows]; days = [dt.date.fromisoformat(r['date']) for _, r in rows]
    D = np.array([[[int(c) for c in x] for x in (r['first'], r['second'], r['third'], *r['starter'].split(), *r['consolation'].split())] for _, r in rows])
    sealed = np.array([k in SG_SEALED if game == '4d-singapore' else FOUR[game[3:]]['tested_to'] < k < FIRST_LIVE for k in keys])
    return SimpleNamespace(game=game, keys=keys, ids=keys if game == '4d-singapore' else [d.toordinal() for d in days], days=days, D=D, sealed=sealed, prizes=SINGAPORE if game == '4d-singapore' else PRIZES_4D)


def fake(draws, rng):
    """Random draws, with starters and consolations in order as in the records."""
    x = rng.integers(0, 10000, (draws, 23)); x[:, 3:13].sort(1); x[:, 13:].sort(1)
    return x[..., None]//np.array([1000, 100, 10, 1]) % 10


def counts(D):
    """draws x 4 places x 10 digits: how many of the 23 numbers have the digit in that place."""
    return (D[..., None] == np.arange(10)).sum(1)


# ---------- building blocks ----------
INVENTED = ['magic_deck', 'slime_mould', 'frozen_magnet', 'time_mirror', 'riemann', 'quantum_walk', 'wind', 'ball_diary']      # those of toto/rsi/invented.py that suit 40 places for a digit, fed with the first prize
KEEP = ['season', 'moon_phase', 'planet_pull_direction']


def calendar(days, ids):
    """Blocks that depend only on the date, the draw's number, the place and the digit."""
    import factors
    N = np.arange(10); ids = np.array(ids); n = len(ids); every = lambda v: np.broadcast_to(np.asarray(v, float), (n, 4, 10)); c = {}
    ink = [features.INK[k] for k in N]
    c['size'] = every(N); c['middle'] = every(-abs(N-4.5)); c['odd'] = every(N % 2); c['prime'] = every([k in (2, 3, 5, 7) for k in N])
    c['ink'] = every(ink); c['display_strokes'] = every([features.SEGMENTS[k] for k in N])
    c['lucky_eight'] = every([{8: 2, 6: 1, 9: 1, 4: -2}.get(k, 0) for k in N])
    place = PLACE[None, :, None]; ang = 2*np.pi*(N/10+place/40); wave = lambda turn: np.cos(2*np.pi*np.asarray(turn, float)[:, None, None]-ang)
    c['golden_spiral'] = wave(ids*features.PHI % 1)
    x = np.full((4, 10), .1)+(np.arange(40).reshape(4, 10)+1)/57; ch = []
    for i in range(ids.min(), ids.max()+1): x = 3.99*x*(1-x); ch.append(x)
    c['logistic_chaos'] = np.array(ch)[ids-ids.min()]
    ords = np.array([d.toordinal() for d in days]); c['weekday_wave'] = wave([d.weekday()/7 for d in days])
    c['date_digits'] = (np.array([[int(k) for k in d.strftime('%d%m')] for d in days])[..., None] == N).astype(float)
    c['day_digits'] = every(-abs((N-np.array([d.day+d.month for d in days])[:, None, None]+5) % 10-5.))
    for k in (23, 28, 33): c[f'body_{k}_day'] = wave(ords/k)
    T = factors.table(days)
    for k in KEEP: c[k] = T[k][:, 0, None, None]*np.cos(ang)+T[k][:, 1, None, None]*np.sin(ang)
    tide = T['tidal_force'][:, 0]; c['tide_on_heavy_digits'] = every((tide-tide.mean())[:, None, None]/(tide.std()+1e-9)*features.zs(np.array(ink)))
    return c


PAST = ['hot_all', 'hot_20', 'hot_50', 'fading', 'top3_heat', 'top3_wait', 'first_heat', 'any_place', 'follows_last', 'last_draw', 'last_first', 'two_back', 'step_repeat', 'digit_sum', 'time_echo',
        'lookalike_past', 'pair_pull', 'pagerank', 'strangers', 'wear', 'immune_memory', 'predator_prey', 'rule30', 'rule110', 'echo_network', 'momentum', 'acceleration', 'own_rhythm', 'strongest_wave', 'surprise']


def history(D):
    """Row t uses only draws 0..t-1."""
    T = len(D); H = {k: np.zeros((T, 4, 10)) for k in PAST}; C = counts(D).astype(float); eye = np.eye(10)
    first = eye[D[:, 0]]; top = (D[:, T3, :, None] == np.arange(10)).sum(1).astype(float); cum = lambda a: np.concatenate([np.zeros((1, 4, 10)), a.cumsum(0)])
    cc, ct, cf = cum(C), cum(top), cum(first); RES = np.random.default_rng(2026); W = RES.normal(size=(60, 60)); W *= .9/np.abs(np.linalg.eigvals(W)).max(); WIN, WOUT = RES.normal(size=(60, 40))*.3, RES.normal(size=(60, 40))
    fade = np.zeros((4, 10)); wear = fade.copy(); immune = fade.copy(); prey, pred = np.ones((4, 10)), np.ones((4, 10)); echo = np.zeros(60); ca = {30: np.zeros(40, int), 110: np.zeros(40, int)}
    last = np.full((4, 10), -1.); fol = np.zeros((4, 10, 10)); P = np.zeros((40, 40)); flat = C.reshape(T, 40)-2.3
    for t in range(3, T):
        for s in ([0, 1, 2] if t == 3 else [t-1]):            # take in the newest finished draw
            fade = fade*.98+C[s]; wear = wear*.998+C[s]; immune = immune*.8+top[s]; last[top[s] > 0] = s
            prey, pred = np.clip(prey+.10*prey*(1-prey/2)-.15*prey*pred+.05*(first[s] == 0)*.3, .01, 5), np.clip(pred*.93+.08*prey*pred+.3*first[s], .01, 5)
            echo = np.tanh(W@echo+WIN@flat[s]*.5); bit = (C[s].ravel() >= 3).astype(int)
            for r in ca: v = ca[r] ^ bit; ca[r] = (r >> (4*np.roll(v, 1)+2*v+np.roll(v, -1))) & 1
            if s:
                for i in PLACE: fol[i, D[s-1, 0, i]] += C[s, i]
            o = D[s]+PLACE*10
            for a in range(4):
                for b in range(4):
                    if a != b: np.add.at(P, (o[:, a], o[:, b]), 1)
        h = lambda c, w: (c[t]-c[max(0, t-w)])/min(w, t); a, b = D[t-1, 0], D[t-2, 0]; L = first[t-1].ravel()
        H['hot_all'][t] = cc[t]/t; H['hot_20'][t] = h(cc, 20); H['hot_50'][t] = h(cc, 50); H['fading'][t] = fade; H['top3_heat'][t] = h(ct, 100); H['top3_wait'][t] = t-1-last; H['first_heat'][t] = h(cf, 200)
        H['any_place'][t] = h(cc, 30).sum(0); f = fol[PLACE, a]; H['follows_last'][t] = f/np.maximum(f.sum(1, keepdims=True), 1)-cc[t]/cc[t].sum(1, keepdims=True)
        H['last_draw'][t], H['two_back'][t], H['last_first'][t] = C[t-1], C[t-2], first[t-1]
        H['step_repeat'][t] = eye[(2*a-b) % 10]; H['digit_sum'][t] = eye[a.sum() % 10]
        H['pair_pull'][t] = (P@H['hot_20'][t].ravel()).reshape(4, 10)/(cc[t]+1); H['strangers'][t] = -(P@L).reshape(4, 10)/(cc[t]+1)
        q = P/(P.sum(0)+1e-9); v = np.ones(40)/40
        for _ in range(4): v = .15/40+.85*q@v
        H['pagerank'][t] = v.reshape(4, 10); H['wear'][t] = wear; H['immune_memory'][t] = -immune; H['predator_prey'][t] = prey-pred
        H['rule30'][t], H['rule110'][t] = ca[30].reshape(4, 10), ca[110].reshape(4, 10); H['echo_network'][t] = (echo@WOUT).reshape(4, 10)
        H['momentum'][t] = h(cc, 15)-h(cc, 60); H['acceleration'][t] = h(cc, 8)-2*h(cc, 24)+h(cc, 72); H['surprise'][t] = -np.log((ct[t]+1)/(t*.3+1))*np.sqrt(t-last)
        if t > 8:                                             # past moments whose last draw resembles ours
            sim = flat[:t-1]@flat[t-1]/83; w = np.exp(np.clip(sim*3, -20, 20)); H['lookalike_past'][t] = np.tensordot(w, C[1:t], 1)/w.sum()-cc[t]/t
        if t > 64:
            B = flat[t-64:t]-flat[t-64:t].mean(0); ft = np.fft.rfft(B, axis=0)[1:]; k = np.abs(ft).argmax(0)+1
            H['strongest_wave'][t] = ft[k-1, np.arange(40)].real.reshape(4, 10)         # the wave's next step, one whole window on
            ac = np.array([(B[q_:]*B[:-q_]).sum(0) for q_ in range(1, 13)]); H['own_rhythm'][t] = (ac*B[::-1][:12]).sum(0).reshape(4, 10)
            H['time_echo'][t] = C[[t-7, t-13, t-52]].sum(0)
    for c in INVENTED:
        m = getattr(invented, c)(40); v = H[c] = np.zeros((T, 4, 10)); cells = D[:, 0]+PLACE*10
        for t in range(T):
            if t >= 5: v[t] = m.score().reshape(4, 10)
            if t+1 < T: m.learn(cells[t], 0)
    return H


def build(D, days, ids):
    """(names, F): F is draws x blocks x 4 places x 10 digits, each place set to average 0 and spread 1."""
    b = {**calendar(days, ids), **history(D)}
    return list(b), np.stack([features.zs(x) for x in b.values()], 1).astype(np.float32)


def blocks_of(g): return len(calendar(g.days[:3], g.ids[:3]))+len(PAST)+len(INVENTED)


# ---------- the search ----------
class Agent(rsi.Agent):
    ones, gain = [*rsi.ONE, *rsi.PLACES], 15                  # 4D scores vary about ten times less than TOTO scores
    def __init__(self, nblocks, seed): super().__init__(nblocks, seed); self.base = AVERAGE
    def got(self, f, F, M, tie): return right(picks(f, F, tie), M)


def ties(ids): return np.array([np.random.default_rng([int(i), 4]).random((4, 10)) for i in ids], np.float32)*1e-3
def picks(f, F, tie): return (rsi.values(f, F)+tie).argmax(-1)                        # draws x 4 digits
def right(p, C): return np.take_along_axis(C, p[..., None], 2)[..., 0].sum(1)/23
def number(digits): return ''.join(str(int(x)) for x in digits)


@functools.lru_cache(1)
def ready(game):
    """The real draws with their blocks: the same for every replay, so each process works them out once."""
    g = lottery(game); return g, *build(g.D, g.days, g.ids)


def replay(job, tests, formulas, twins=20, stretch=lambda *a: None):
    """One life in the sandbox, as replay() in agent/train.py. job: (seed, settings, real, game)."""
    seed, s, real, game = job
    if real is True: g, names, F = ready(game)
    else:
        g = lottery(game); g.D = fake(len(g.D), np.random.default_rng([seed, 8] if real else [seed % twins, 1]))
        if real: g.D, most = drills.four(g.D, list(calendar(g.days, g.ids).values()), np.random.default_rng([seed, 7]))
        names, F = build(g.D, g.days, g.ids)
    C, tie = counts(g.D), ties(g.ids); use = np.array([k for k in range(rsi.WARMUP, len(C)) if not g.sealed[k]]); start = rsi.FIRST-rsi.WARMUP
    rsi.BUDGET, rsi.MAXSIZE, rsi.PRICE = tests, s['size'], s['price']; a = Agent(len(names), seed); a.pop = formulas.debated('4d', names) if s.get('debate') else []; got, picked, path, n = [], [], [], 0
    for e in range(start, len(use), s['block']):
        past, block = use[max(0, e-s['memory']):e], use[e:e+s['block']]
        f, _, k = a.revise(F[past], C[past], tie[past]); n += k                      # only finished draws go in
        p = picks(f, F[block], tie[block]); picked += p.tolist()                      # locked
        got += right(p, C[block]).tolist(); path.append(stretch(f, names, got[-len(block):], block, g.keys, real))                                           # results opened
        a.learn([(h, float(a.got(h, F[block], C[block], tie[block]).mean())) for _, h in a.pop[:20]])
    if real == 'drill': return dict(real=real, share=(float(np.mean(got))-AVERAGE)/most, settings=s, blocks=len(names))
    past = use[-s['memory']:]; f, _, k = a.revise(F[past], C[past], tie[past])         # the formula it would play next
    hits, money, luck, tops = [], 0, 0., []
    for p, d in zip(picked, use[start:]):
        x = number(p); near = (g.D[d] == p).sum(1); any_order = {number(q) for q in g.D[d]} & orders(x)
        w = [number(q) for q in g.D[d]]; money += prize(x, 'big', dict(first=w[0], second=w[1], third=w[2], starter=w[3:13], consolation=w[13:]), g.prizes)-1; luck += chance(x, 'ibet')
        hits.append(4 if near.max() == 4 else 3 if any_order else min(2, int(near.max()))); tops.append((int(near.max()), w[int(near.argmax())]))
    i = max(range(len(hits)), key=lambda i: (tops[i][0], hits[i], i)); d = use[start+i]
    return dict(real=real, hits=''.join(map(str, hits)), moment=dict(draw=int(g.keys[d]) if real else None, ticket=number(picked[i]), win=tops[i][1]), seed=seed, settings=s, formula=formulas.named(f, names),
                average=float(np.mean(got)), blocks=len(names), wins=sum(h >= 3 for h in hits), luck=round(luck, 1), draws=len(hits), money=money, tested=n+k, path=path)


def ticket(draw, day, formula, game, coded):
    """The number a formula picks for the next draw."""
    g = lottery(game); assert draw > g.keys[-1], 'this draw has a result already'
    assert game != '4d-singapore' or draw == g.keys[-1]+1, 'an earlier result is missing'
    new = draw if game == '4d-singapore' else day.toordinal()
    names, F = build(np.r_[g.D, np.zeros((1, 23, 4), int)], g.days+[day], g.ids+[new])
    return number(picks(coded(formula, names), F[-1:], ties([new]))[0])
