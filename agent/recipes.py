"""How the agent turns the methods' tickets into one ticket, and how it learns.

A recipe says how to weigh the methods. Before every draw the weights are worked out
again from all earlier scored draws, so the agent updates after each draw even when its
recipe stays the same.

  half_life  draws after which a result counts half as much
  strength   how strongly better-scoring methods are favoured (0 = every method equal)
  signal     learn from 'matches' (how many numbers hit) or 'wins' (3 or more)
  groups     extra weight for each family of methods
  check      Chinese divination check on the finished ticket, or null

A recipe can also be {'formula': ...}: a formula of the agent's own, found by agent/formulas.py. It ignores the methods.
"""
import csv, datetime as dt, json, os, subprocess, sys, tempfile
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(ROOT, 'toto', p) for p in ('divination', 'metaphysical', '')]
from checks import CHECKS, checked_ranked
from toto_agent import P_WIN

STAT = ['hot_all', 'hot_last_50', 'cold_last_50', 'overdue', 'recent_weighted', 'follows_last_draw', 'common_pairs', 'learned_model']
META = ['chinese_bazi', 'chinese_iching', 'western_astrology', 'western_numerology', 'indian_vedic', 'egyptian_decans']
SKY = ['season', 'moon_phase', 'moon_direction', 'moon_distance', 'tidal_force', 'planet_pull_direction', 'planet_pull_strength',
       'sunspots', 'solar_radio_flux', 'magnetic_storms']
METHODS = STAT+META+SKY
GROUP = np.array([0]*len(STAT)+[1]*len(META)+[2]*len(SKY))
FIRST = dict(half_life=200, strength=0, signal='matches', groups=[1, 1, 1], check=None)      # version 1: one method, one vote
AVG_MATCHES, VAR_MATCHES = 36/49, 6*6/49*43/49*43/48


def rows(path=os.path.join(ROOT, 'toto', 'toto_results_clean.csv')):
    return [dict(draw=int(r['draw_number']), date=dt.date.fromisoformat(r['date']), win=[int(r[f'n{k}']) for k in range(1, 7)], extra=int(r['additional']))
            for r in csv.DictReader(open(path)) if r['current_6_from_49_format'] == 'yes']


def marks(t):
    x = np.zeros(49); x[np.array(t)-1] = 1
    return x


def onehot(tickets): return np.array([marks(tickets[m]) if m in tickets else np.zeros(49) for m in METHODS])


class Record:
    """Past tickets of every method with their results, oldest first. A method may be missing for a draw."""
    def __init__(self, tickets, results):
        self.draws = sorted(d for d in tickets if d in results)
        self.dates = [results[d]['date'] for d in self.draws]
        self.X = np.array([onehot(tickets[d]) for d in self.draws])                        # draws x methods x 49
        self.W = np.array([marks(results[d]['win']) for d in self.draws])
        self.hits = np.einsum('dmk,dk->dm', self.X, self.W)
        self.there = self.X.any(2)


def weights(recipe, hits, there):
    """Weights before each draw and after the last one: (draws+1) x methods. Row t uses only draws before t."""
    if recipe['signal'] == 'wins': good, var = (hits >= 3)-P_WIN, P_WIN*(1-P_WIN)
    else: good, var = hits-AVG_MATCHES, VAR_MATCHES
    good = np.where(there, good, 0); fade = .5**(1/recipe['half_life'])
    s = np.zeros((len(hits)+1, hits.shape[1])); v = np.zeros_like(s)
    for t in range(len(hits)):
        s[t+1] = s[t]*fade+good[t]; v[t+1] = v[t]*fade**2+there[t]*var
    z = np.divide(s, np.sqrt(v), out=np.zeros_like(s), where=v > 0)                       # standard errors above chance
    return np.exp(recipe['strength']*z)*np.array(recipe['groups'], float)[GROUP]


def make_ranked(recipe, w, X, draw, date):
    """12 numbers, best first. The first six are the agent's ticket, the rest are for System bets."""
    votes = w @ X
    votes = votes/(votes.max() or 1)+np.random.default_rng(draw).random(49)*1e-6           # ties broken by a fixed shuffle
    t = [int(i)+1 for i in np.argsort(-votes)[:12]]
    return checked_ranked(t, date, CHECKS[recipe['check']]) if recipe['check'] else t


def make_ticket(recipe, w, X, draw, date): return sorted(make_ranked(recipe, w, X, draw, date)[:6])


def replay(recipe, rec):
    """(wins, total matches) if this recipe had been used on every recorded draw."""
    w = weights(recipe, rec.hits, rec.there); wins = total = 0
    for i, d in enumerate(rec.draws):
        k = int(rec.W[i][np.array(make_ticket(recipe, w[i], rec.X[i], d, rec.dates[i]))-1].sum())
        wins += k >= 3; total += k
    return wins, total


def formulas(*args, **files):
    """Run agent/formulas.py. files are written as JSON and passed after args."""
    with tempfile.TemporaryDirectory() as t:
        paths = [os.path.join(t, k) for k in files]
        for q, x in zip(paths, files.values()):
            with open(q, 'w') as f: json.dump(x, f)
        out = os.path.join(t, 'out.json')
        r = subprocess.run([sys.executable, os.path.join(ROOT, 'agent', 'formulas.py'), *map(str, args), *paths, out], capture_output=True, text=True)
        if r.returncode: raise RuntimeError(f'formulas.py {args[0]} failed:\n{r.stderr}')
        with open(out) as f: return json.load(f)


def next_ranked(recipe, rec, tickets, draw, date):
    if 'formula' in recipe: return formulas('ticket', draw, date, formula=recipe['formula'])
    return make_ranked(recipe, weights(recipe, rec.hits, rec.there)[-1], onehot(tickets), draw, date)


def ideas(draw, n=20):
    """New recipes to try after this draw."""
    r = np.random.default_rng(draw); out = []
    while len(out) < n:
        g = [float(x) for x in r.choice([0, .5, 1, 2], 3)] if r.random() < .5 else [1, 1, 1]
        x = dict(half_life=int(r.choice([25, 50, 100, 200, 400, 800])), strength=float(r.choice([.25, .5, 1, 1.5, 2])),
                 signal=str(r.choice(['matches', 'wins'])), groups=g, check=[None, 'plum_blossom', 'bazi_element'][r.integers(3)])
        if any(g): out.append(x)
    return out


def spell(f): return f if isinstance(f, str) else f"{f[0]}({', '.join(map(spell, f[1:]))})"


def describe(r):
    if 'formula' in r: return 'Own formula: '+spell(r['formula'])
    learn = 'All methods weighted equally' if r['strength'] == 0 else \
        f"Favours methods that {'match more numbers' if r['signal'] == 'matches' else 'win more often'}, memory of about {r['half_life']} draws, strength {r['strength']:g}"
    g = '' if len(set(r['groups'])) == 1 else '; family weights: '+', '.join(f'{n} {x:g}' for n, x in zip(('statistics', 'metaphysics', 'sky'), r['groups']))
    return learn+g+{None: '', 'plum_blossom': '; Plum Blossom check', 'bazi_element': '; BaZi check'}[r['check']]
