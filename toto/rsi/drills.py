"""Practice drills: random draws with a faint pattern hidden in them.

Real draws can't teach the agent how to search, because nobody knows if they hold a pattern: when one setting scores a
little better there, that is most likely luck. In a drill the pattern is known to exist, so the share of it that the agent
finds shows which way of searching works. agent/train.py learns its search settings only from these. Three kinds:

    worn    one ball or digit comes up a little too often, all the way through
    date    the draw leans towards what a hidden mix of two date blocks says
    echo    the draw leans towards the numbers of the draw before

Each has a random strength. The strongest are far bigger than any flaw a real lottery is likely to have.
"""
import numpy as np

KINDS = ['worn', 'date', 'echo']


def leaning(calendar, rng):
    """The hidden mix of two date blocks that differ from draw to draw: draws x (places x) numbers."""
    moving = [v for v in calendar if np.ptp(v, axis=0).max() > 1e-9]
    a, b = (moving[i] for i in rng.choice(len(moving), 2, replace=False)); z = lambda v: (v-v.mean(-1, keepdims=True))/(v.std(-1, keepdims=True)+1e-9)
    return z(a)+rng.choice([-1, 1])*z(b)+rng.random(a.shape[-1])*1e-3


def toto(shape, calendar, bonus, rng):
    """(M, X, what a perfect formula would score above luck). Each of the six balls gives way to one of six favoured
    balls with a small chance."""
    n = shape[1]; kind = str(rng.choice(KINDS)); p = float(np.exp(rng.uniform(np.log(.008), np.log(.05)))); o = rng.random(shape).argsort(1)[:, :7]
    if kind == 'worn': want = np.tile(rng.permutation(n)[:6], (shape[0], 1))
    if kind == 'date': want = np.argsort(-leaning(calendar, rng), 1)[:, :6]
    for t in range(shape[0]):
        w = want[t] if kind != 'echo' else o[t-1, :6] if t else o[t, :6]
        for i in np.flatnonzero(rng.random(6) < p):
            free = [b for b in w if b not in o[t]]
            if free: o[t, i] = rng.choice(free)
    M, X = np.zeros(shape, np.int64), np.zeros(shape, np.int64); np.put_along_axis(M, o[:, :6], 1, 1); np.put_along_axis(X, o[:, 6:], 1, 1)
    return M, X if bonus else None, 6*p*(1-6/n)


def four(D, calendar, rng):
    """D: random draws x 23 numbers x 4 digits. Each digit gives way to the favoured one of its place with a small chance."""
    kind = str(rng.choice(KINDS)); p = float(np.exp(rng.uniform(np.log(.001), np.log(.008)))); D = D.copy()
    if kind == 'worn': want = np.tile(rng.integers(0, 10, 4), (len(D), 1))
    if kind == 'date': want = leaning(calendar, rng).argmax(-1)
    hit = rng.random(D.shape) < p
    for t in range(len(D)):
        w = want[t] if kind != 'echo' else D[t-1, 0] if t else D[t, 0]
        D[t] = np.where(hit[t], w, D[t])
    x = D@np.array([1000, 100, 10, 1]); x[:, 3:13].sort(1); x[:, 13:].sort(1)      # starters and consolations in order, as in the records
    return x[..., None]//np.array([1000, 100, 10, 1]) % 10, 4*p*.9
