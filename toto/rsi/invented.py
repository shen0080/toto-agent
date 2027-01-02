"""Twelve methods invented for this project (29 Dec 2026), used as building blocks for the hourly formula search.

Each class has score() before a draw, from past draws only, and learn(six, extra) after it, with balls numbered from 0.
None of them beat random picks on its own (toto/rsi/README.md), so they get no head start. Don't change their rules.
"""
import math
import numpy as np


class Base:
    def __init__(s, n): s.n = n; s.t = 0; s.hist = []; s.setup()
    def setup(s): pass
    def learn(s, d, x): s.hist.append(d); s.t += 1; s.step(d, x)
    def step(s, d, x): pass
    def hot(s): v = np.zeros(s.n); v[s.hist[-1]] = 1; return v


class sandpile(Base):
    def setup(s): s.g = np.full((-(-s.n//7), 7), 2)
    def step(s, d, x):
        for b in d: s.g[b//7, b % 7] += 1
        while (s.g >= 4).any():
            f = s.g >= 4; s.g = s.g-4*f; f = np.pad(f, 1).astype(int); s.g += f[:-2, 1:-1]+f[2:, 1:-1]+f[1:-1, :-2]+f[1:-1, 2:]
    def score(s): return s.g.ravel()[:s.n].astype(float)


class magic_deck(Base):
    def setup(s): s.d = list(range(s.n))
    def step(s, d, x):
        out = [c for c in s.d if c in set(d)]; rest = [c for c in s.d if c not in set(d)]; top = len(rest)//2; a, b = rest[top:], rest[:top]
        r = [c for p in zip(a, b) for c in p]+a[len(b):]
        for i, c in enumerate(out): r.insert(len(r)-7*i, c)
        s.d = r
    def score(s): v = np.empty(s.n); v[s.d] = -np.arange(s.n); return v


class chord(Base):
    def setup(s):
        f = 110*2**(np.arange(s.n)/12); s.R = np.zeros((s.n, s.n))
        for h in range(1, 5):
            for k in range(1, 5): a, b = f[:, None]*h, f[None]*k; w = np.abs(a-b)/(.021*np.minimum(a, b)+19); s.R += (np.exp(-3.5*w)-np.exp(-5.75*w))/(h*k)
    def score(s): return -s.R[:, s.hist[-1]].sum(1)


class slime_mould(Base):
    def setup(s): s.D = np.ones((s.n, s.n))*.1
    def step(s, d, x):
        s.D *= .98
        if s.t > 1: s.D[np.ix_(s.hist[-2], d)] += 1; s.D[np.ix_(d, s.hist[-2])] += 1
    def score(s):
        W = s.D/s.D.sum(0); v = p = s.hot()/6
        for _ in range(5): p = .3*v+.7*W@p
        return p


class slime_links(slime_mould):
    """The slime mould method on the site since 2 Jan 2027. The first rule also counted the food laid on the last draw's own numbers, so its pick
    was always the last draw again. This one counts only the slime that arrives through the tubes: a number of the last draw can still be picked,
    but only if its links earn it. Fixed before its past wins were counted. The formula search and 4D keep the first rule: saved formulas were built on it."""
    def score(s): return super().score()-.3*s.hot()/6


class frozen_magnet(Base):
    def setup(s): s.C = np.zeros((s.n, s.n))
    def step(s, d, x): s.C[np.ix_(d, d)] += 1
    def score(s):
        e = s.t*30/(s.n*(s.n-1)); J = (s.C-e)/math.sqrt(e); np.fill_diagonal(J, 0); m = 2*s.hot()-1
        for _ in range(20): m = np.tanh(.15*J@m)
        return J@m


class children(Base):
    def score(s):
        v = np.zeros(s.n); h = [np.sort(a) for a in s.hist[-4:]][::-1]; w = 100
        for a, b in ((h[0], h[1]), (h[0], h[2]), (h[1], h[2]), (h[1], h[3])):
            for c in (a+b)//2: v[c] += w
            w /= 10
        return v


class time_mirror(Base):
    def setup(s): s.B = np.zeros((s.n, s.n)); s.c = np.zeros(s.n)
    def step(s, d, x):
        s.c[d] += 1
        if s.t > 1: s.B[np.ix_(s.hist[-2], d)] += 1                 # rows: what came just before the columns
    def score(s): return s.B[:, s.hist[-1]].sum(1)/(s.c+6)


class riemann(Base):
    Z = np.array([14.134725, 21.022040, 25.010858, 30.424876, 32.935062, 37.586178, 40.918719, 43.327073, 48.005151, 49.773832, 52.970321, 56.446248, 59.347044, 60.831779, 65.112544, 67.079811, 69.546402, 72.067158, 75.704691, 77.144840])
    def setup(s): s.A = np.zeros((s.n, 20), complex); s.M = np.zeros(20, complex)
    def step(s, d, x): w = np.exp(-1j*s.Z*math.log(s.t+1)); s.A[d] += w; s.M += w*6/s.n
    def score(s): return ((s.A-s.M)*np.exp(1j*s.Z*math.log(s.t+2))).real.sum(1)


class quantum_walk(Base):
    def setup(s): s.p = np.ones((2, s.n), complex)/math.sqrt(2*s.n)
    def step(s, d, x):
        ph = np.ones(s.n, complex); ph[d] = 1j; q = s.p*ph; a, b = (q[0]+q[1])/2**.5, (q[0]-q[1])/2**.5; s.p = np.stack([np.roll(a, 1), np.roll(b, -1)]); s.p /= np.linalg.norm(s.p)
    def score(s): return (np.abs(s.p)**2).sum(0)


class wind(Base):
    def setup(s): s.h = np.zeros(s.n); k = np.exp(-.5*(np.arange(-6, 7)/2)**2); s.k = k/k.sum()
    def step(s, d, x): s.h *= .85; s.h[d] += 1
    def score(s): p = np.convolve(np.pad(s.h, 6, mode='wrap'), s.k, 'valid'); return np.roll(p, 1)+np.roll(p, -1)-2*p


class ball_diary(Base):
    def setup(s): s.c = np.zeros(s.n, int); s.a = np.zeros((256, 2))
    def step(s, d, x):
        h = np.zeros(s.n, int); h[d] = 1
        if s.t > 8: np.add.at(s.a, (s.c, h), 1)
        s.c = (s.c*2+h) & 255
    def score(s): a = s.a[s.c]; k = 50; return (a[:, 1]+k*6/s.n)/(a.sum(1)+k)


class parallel_worlds(Base):
    U = 3000
    def setup(s): s.r = np.random.default_rng(3000+s.n); s.q = []; s.deal()
    def deal(s): s.nxt = s.r.random((s.U, s.n), dtype=np.float32).argpartition(6, 1)[:, :6]
    def step(s, d, x): h = np.zeros(s.n, np.int16); h[d] = 1; s.q.append(h[s.nxt].sum(1)); s.q = s.q[-40:]; s.deal()
    def score(s): f = np.sum(s.q, 0); return np.bincount(s.nxt[np.argsort(-f, kind='stable')[:30]].ravel(), minlength=s.n).astype(float)


ALL = [sandpile, magic_deck, chord, slime_mould, frozen_magnet, children, time_mirror, riemann, quantum_walk, wind, ball_diary, parallel_worlds]
REFINED = {'slime_mould': slime_links}                                # what the TOTO picks play instead of the class of that name


def history(M, X):
    """{name: draws x balls}. Row t is each method's view before draw t. Row t itself is only learned after it is scored."""
    out = {}
    for c in ALL:
        m = c(M.shape[1]); v = out[c.__name__] = np.zeros(M.shape)
        for t in range(len(M)):
            if t >= 5: v[t] = m.score()
            if t+1 < len(M): m.learn(np.flatnonzero(M[t]), 0 if X is None else int(X[t].argmax()))
    return out
