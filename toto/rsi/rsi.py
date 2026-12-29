"""RSI search for TOTO formulas: invent, test, lock, play blind, learn, repeat.

A formula is a small tree that turns the building blocks in features.py into one value per ball; the six
highest are the ticket. For each revision the agent
  1. gets only finished draws, and invents and tests BUDGET formulas on them,
  2. locks its best formula,
  3. plays the next BLOCK draws without having been given their results,
  4. is then shown them, and changes how it searches: which blocks and which kinds of change it favours.
     Its best formulas also become new building blocks for later revisions.
"""
import numpy as np

WARMUP, FIRST, BLOCK, BUDGET, POP, MAXSIZE, PRICE = 100, 400, 50, 1000, 60, 12, .001
TWO = dict(add=np.add, sub=np.subtract, mul=np.multiply, max=np.maximum, min=np.minimum)
ONE = dict(neg=np.negative, abs=np.abs, square=np.square, bend=np.tanh, bell=lambda a: np.exp(-a*a),
           next_ball=lambda a: np.roll(a, 1, -1), previous_ball=lambda a: np.roll(a, -1, -1), mirror=lambda a: a[..., ::-1],
           spread=lambda a: (np.roll(a, 1, -1)+a+np.roll(a, -1, -1))/3)
# Only for 4D (fourd/formula4d.py), where a value belongs to a digit in one of four places: the last axis is the digit, the one before it the place.
PLACES = dict(place_before=lambda a: np.roll(a, 1, -2), all_places=lambda a: np.repeat(a.mean(-2, keepdims=True), a.shape[-2], -2))
MOVES = ['fresh', 'swap_part', 'swap_block', 'cross', 'wrap']


def size(f): return 1 if isinstance(f, int) else 1+sum(size(x) for x in f[1:])
def values(f, F):
    if isinstance(f, int): return F[:, f]
    return (ONE.get(f[0]) or PLACES[f[0]])(values(f[1], F)) if len(f) == 2 else TWO[f[0]](values(f[1], F), values(f[2], F))
def blocks(f): return [f] if isinstance(f, int) else [b for x in f[1:] for b in blocks(x)]
def text(f, names): return names[f] if isinstance(f, int) else f'{f[0]}({", ".join(text(x, names) for x in f[1:])})'


def tickets(f, F, tie):
    return np.argpartition(-(values(f, F)+tie), 5, axis=-1)[:, :6]
def matches(tk, M): return np.take_along_axis(M, tk, 1).sum(1)


class Agent:
    ones, gain = list(ONE), 1.5                                  # changes a formula may use, and how strongly a blind score moves its favour for a block

    def __init__(self, nblocks, seed, balls=49):
        self.base = 36/balls; self.rng = np.random.default_rng(seed); self.w = np.ones(nblocks); self.mv = np.ones(len(MOVES)); self.pop = []

    def block(self): return int(self.rng.choice(len(self.w), p=self.w/self.w.sum()))
    def fresh(self, depth=3):
        r = self.rng.random()
        if depth == 0 or r < .25: return self.block()
        if r < .45: return (str(self.rng.choice(self.ones)), self.fresh(depth-1))
        return (str(self.rng.choice(list(TWO))), self.fresh(depth-1), self.fresh(depth-1))
    def part(self, f):
        while not isinstance(f, int) and self.rng.random() < .7: f = f[self.rng.integers(1, len(f))]
        return f
    def put(self, f, new):
        if isinstance(f, int) or self.rng.random() < .3: return new
        i = self.rng.integers(1, len(f)); return f[:i]+(self.put(f[i], new),)+f[i+1:]
    def parent(self):
        c = self.rng.integers(0, len(self.pop), 4); return self.pop[c.min()][1]          # pop is sorted, best first
    def invent(self):
        m = int(self.rng.choice(len(MOVES), p=self.mv/self.mv.sum())) if self.pop else 0; k = MOVES[m]
        f = (self.fresh() if k == 'fresh' else self.put(self.parent(), self.fresh(2)) if k == 'swap_part' else
             self.put(self.parent(), self.block()) if k == 'swap_block' else self.put(self.parent(), self.part(self.parent())) if k == 'cross' else
             (str(self.rng.choice(self.ones)), self.parent()))
        return m, f

    def got(self, f, F, M, tie): return matches(tickets(f, F, tie), M)        # what the formula scores in each draw

    def revise(self, F, M, tie):
        """F, M, tie hold finished draws only. Returns the best formula, its average matches, and formulas tested."""
        fit = lambda f: self.got(f, F, M, tie).mean()-PRICE*size(f)
        self.pop = sorted(((fit(f), f) for _, f in self.pop), key=lambda x: -x[0]); seen = {f for _, f in self.pop}
        tried = np.ones(len(MOVES)); good = np.ones(len(MOVES))*.2; n = 0
        while n < BUDGET:
            m, f = self.invent()
            if size(f) > MAXSIZE or f in seen: continue
            seen.add(f); s = fit(f); n += 1; tried[m] += 1
            if len(self.pop) < POP or s > self.pop[-1][0]:
                good[m] += 1; self.pop = sorted(self.pop+[(s, f)], key=lambda x: -x[0])[:POP]
        self.mv = .5*self.mv/self.mv.sum()+.5*(good/tried)/(good/tried).sum()+.03
        f = self.pop[0][1]; return f, float(self.got(f, F, M, tie).mean()), n

    def learn(self, blind):
        """blind: [(formula, average matches on draws it had not seen)] for the current top formulas."""
        for f, a in blind:
            for b in set(blocks(f)): self.w[b] *= np.exp(np.clip((a-self.base)*self.gain, -.4, .4))
        self.w = np.clip(self.w/self.w.mean(), .15, 8)

    def add_block(self): self.w = np.append(self.w, self.w.mean()*1.5)


def run(F, M, ids, seed=1, log=None):
    """Walk through history. Returns one record per revision, with its blind tickets."""
    tie = np.random.default_rng(49).random((len(M), 49)).astype(np.float32)*1e-3
    ag, out, names_made = Agent(F.shape[1], seed), [], []
    for v, e in enumerate(range(FIRST, len(M), BLOCK), 1):
        a, b = slice(WARMUP, e), slice(e, min(e+BLOCK, len(M)))
        f, train, n = ag.revise(F[a], M[a].copy(), tie[a])                  # only draws before e go in
        tk = tickets(f, F[b], tie[b])                                      # locked
        got = matches(tk, M[b])                                            # results opened
        out.append(dict(version=v, formula=f, tested=n, first=int(ids[e]), last=int(ids[b.stop-1]), practice=train, blind=float(got.mean()), got=got, tickets=np.sort(tk, 1)+1))
        ag.learn([(g, matches(tickets(g, F[b], tie[b]), M[b]).mean()) for _, g in ag.pop[:20]])
        new = values(f, F); new = (new-new.mean(-1, keepdims=True))/(new.std(-1, keepdims=True)+1e-9)
        F = np.concatenate([F, new[:, None].astype(np.float32)], 1); names_made.append(f); ag.add_block()
        if log: log(out[-1])
    return out, ag, F
