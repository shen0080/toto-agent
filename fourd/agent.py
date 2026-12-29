"""How the 4D agent combines the methods, and how it learns. The same idea as agent/recipes.py, with digits in place of balls.

Each method votes for its digit in each place, and the agent takes the digit with the most weight. A recipe sets the weights:
  half_life  draws after which a result counts half as much
  strength   how strongly better-scoring methods are favoured (0 = every method equal)
  groups     extra weight for statistics, metaphysics and sky
A recipe can also be {'formula': ...}: a formula of the agent's own, found by the hourly training (formula4d.py). It ignores the methods.
Methods are scored on digits in the right place, because exact 4D wins are too rare to learn from.
"""
import os, sys
import numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'agent'))
from own_formula import spell
from bets import chance, hits, orders
from methods import META, METHODS, SKY, STAT, digits_of

GROUP = np.array([0]*len(STAT)+[1]*len(META)+[2]*len(SKY))
FIRST = dict(half_life=200, strength=0, groups=[1, 1, 1])               # revision 1: one method, one vote
AVG, VAR = 23*4*.1, 23*4*.09                                            # digits in the right place, for one pick against 23 numbers


def flat(result): return [result['first'], result['second'], result['third'], *result['starter'], *result['consolation']]


def onehot(picks):
    x = np.zeros((len(METHODS), 4, 10))
    for i, m in enumerate(METHODS): x[i, np.arange(4), [int(c) for c in picks[m]]] = 1
    return x


def table(result):
    D = digits_of(flat(result))
    return np.array([np.bincount(D[:, i], minlength=10) for i in range(4)])


class Record:
    """Picks of every method with their results, oldest first."""
    def __init__(self, draws, picks, results):
        self.draws, self.results = draws, [results[d] for d in draws]
        self.X = np.array([onehot(picks[d]) for d in draws]); self.T = np.array([table(r) for r in self.results])
        self.good = np.einsum('dmpk,dpk->dm', self.X, self.T)-AVG


def weights(recipe, good):
    """Weights before each draw and after the last one. Row t uses only draws before t."""
    fade = .5**(1/recipe['half_life']); s = np.zeros((len(good)+1, good.shape[1])); v = np.zeros(len(good)+1)
    for t in range(len(good)): s[t+1] = s[t]*fade+good[t]; v[t+1] = v[t]*fade**2+VAR
    z = s/np.sqrt(v.clip(1e-9))[:, None]                                  # standard errors above chance
    return np.exp(recipe['strength']*z)*np.array(recipe['groups'], float)[GROUP]


def combine(w, X, draw):
    votes = np.tensordot(w, X, 1)
    votes = votes/votes.max()+np.random.default_rng(draw).random((4, 10))*1e-6         # ties broken by a fixed shuffle
    return ''.join(str(int(k)) for k in votes.argmax(1))


def pick_all(recipe, rec):
    w = weights(recipe, rec.good)
    return [combine(w[i], rec.X[i], d) for i, d in enumerate(rec.draws)]


def won(number, result): return sum(hits(orders(number), result)) > 0


def replay(recipe, rec):
    """Any-order wins above chance on every recorded draw, then the digits in the right place. Also the plain count of wins."""
    picks = pick_all(recipe, rec); wins = sum(won(a, r) for a, r in zip(picks, rec.results))
    right = sum(rec.T[i][np.arange(4), [int(c) for c in a]].sum() for i, a in enumerate(picks))
    return (wins-sum(chance(a, 'ibet') for a in picks), int(right)), wins


def ideas(draw, n=20):
    """New recipes to try after this draw."""
    r = np.random.default_rng(draw); out = []
    while len(out) < n:
        g = [float(x) for x in r.choice([0, .5, 1, 2], 3)] if r.random() < .5 else [1, 1, 1]
        if any(g): out.append(dict(half_life=int(r.choice([25, 50, 100, 200, 400, 800])), strength=float(r.choice([.25, .5, 1, 1.5, 2])), groups=g))
    return out


def describe(r):
    if 'formula' in r: return 'Own formula: '+spell(r['formula'])
    learn = 'All methods weighted equally' if r['strength'] == 0 else f"Favours methods that match more digits, memory of about {r['half_life']} draws, strength {r['strength']:g}"
    return learn+('' if len(set(r['groups'])) == 1 else '; family weights: '+', '.join(f'{n} {x:g}' for n, x in zip(('statistics', 'metaphysics', 'sky'), r['groups'])))
