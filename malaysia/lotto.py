"""Malaysian Toto (6/50, 6/55 and 6/58): the TOTO methods with more balls. Their rules are the same as for 6/49, but a method that
picks from 50, 55 or 58 balls is a new method, so it starts with no record."""
import datetime as dt, importlib.util, os, sys
from collections import Counter
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path[:0] = [os.path.join(ROOT, 'fourd')]                                 # update.py here is the 4D one, for its learning rules
sys.path += [os.path.join(ROOT, 'toto', p) for p in ('', 'metaphysical', 'astrophysics')]
sys.path += [os.path.join(ROOT, 'agent'), os.path.join(ROOT, 'toto', 'divination')]
from own_formula import formulas, spell
import update as U                                                           # before bazi, which puts agent/ and its own update.py on the path
import streams, toto_agent as T
from bazi import element_ticket
from checks import day_values
from factors import sky
from games import ALIKE, TOTO, tier_chances, toto_chance, toto_prize, FIRST_LIVE

spec = importlib.util.spec_from_file_location('sky_streams', os.path.join(ROOT, 'toto', 'astrophysics', 'streams.py')); near = importlib.util.module_from_spec(spec); spec.loader.exec_module(near)
meta_streams = sys.modules['streams']; sys.modules['streams'] = near          # two folders have a streams.py, and solar.py wants the sky one
from solar import column, readings
sys.modules['streams'] = meta_streams
STAT = ['hot_all', 'hot_last_50', 'cold_last_50', 'overdue', 'recent_weighted', 'follows_last_draw', 'common_pairs', 'learned_model']
META = ['chinese_bazi', 'chinese_iching', 'western_astrology', 'western_numerology', 'indian_vedic', 'egyptian_decans']
SKY = ['season', 'moon_phase', 'moon_direction', 'moon_distance', 'tidal_force', 'planet_pull_direction', 'planet_pull_strength']
SUN = ['sunspots', 'solar_radio_flux', 'magnetic_storms']
METHODS, VOTES = STAT+META+SKY+SUN, ['combined_vote', 'metaphysical_vote', 'astrophysics_vote', 'all_streams_vote']
GROUP = np.array([0]*len(STAT)+[1]*len(META)+[2]*len(SKY+SUN))
FIRST = dict(half_life=200, strength=0, signal='matches', groups=[1, 1, 1])           # revision 1: one method, one vote
WARMUP, MAX_CHALLENGERS = 100, 5
MAX_FORMULAS, FORMULA_TRIAL = 5, 26              # own formulas on trial at once, and the draws before one that is behind can be replaced, as in agent/update.py
SOLAR = os.path.join(ROOT, 'solar_activity.txt')
seen_sky = {}


def sky_of(d):
    if d not in seen_sky: seen_sky[d] = sky(d)
    return seen_sky[d]


def pick_numbers(game, F, i, M, day, fns):
    """Every method's six numbers for draw i, from draws 0 to i-1. F: the sky and solar readings of every draw, including i."""
    seed = TOTO[game]['seed']; past = M[:i]
    stat = T.ranked_all(fns, past, np.random.default_rng([i, seed]))
    meta = {k: f.ranked(day) for k, f in streams.METHODS.items()}
    up = near.all_ranked({k: F[k] for k in SKY}, i, M)
    sun = {k: near.ranked(F[k][:i], F[k][i], past) for k in SUN if k in F}
    single = [x[:6] for k, x in stat.items() if k != 'combined_vote']+[meta[k][:6] for k in META]
    return {k: sorted(x[:6]) for k, x in {**stat, **meta, **up, **sun, 'all_streams_vote': streams.ranked_vote(single, streams.wrap(day.timetuple().tm_yday))}.items()}


def rival(game, key): return sorted(int(x)+1 for x in np.random.default_rng([key, TOTO[game]['seed']]).choice(TOTO[game]['balls'], 6, replace=False))


def replay_weights(recipe, hits, there, n):
    """Weights before each draw and after the last one, as in agent/recipes.py. Row t uses only draws before t."""
    p = P_WIN[n]
    good, var = ((hits >= 3)-p, p*(1-p)) if recipe['signal'] == 'wins' else (hits-36/n, 6*6/n*(n-6)/n*(n-6)/(n-1))
    good = np.where(there, good, 0); fade = .5**(1/recipe['half_life'])
    s = np.zeros((len(hits)+1, hits.shape[1])); v = np.zeros_like(s)
    for t in range(len(hits)): s[t+1] = s[t]*fade+good[t]; v[t+1] = v[t]*fade**2+there[t]*var
    z = np.divide(s, np.sqrt(v), out=np.zeros_like(s), where=v > 0)
    return np.exp(recipe['strength']*z)*np.array(recipe['groups'], float)[GROUP]


P_WIN = {TOTO[g]['balls']: toto_chance(g) for g in TOTO}


def ideas(draw, n=20):
    """New recipes to try after this draw. The divination check of the Singapore agent is left out."""
    r = np.random.default_rng(draw); out = []
    while len(out) < n:
        g = [float(x) for x in r.choice([0, .5, 1, 2], 3)] if r.random() < .5 else [1, 1, 1]
        x = dict(half_life=int(r.choice([25, 50, 100, 200, 400, 800])), strength=float(r.choice([.25, .5, 1, 1.5, 2])), signal=str(r.choice(['matches', 'wins'])), groups=g)
        if any(g): out.append(x)
    return out


def describe(r):
    if 'formula' in r: return 'Own formula: '+spell(r['formula'])
    learn = 'All methods weighted equally' if r['strength'] == 0 else \
        f"Favours methods that {'match more numbers' if r['signal'] == 'matches' else 'win more often'}, memory of about {r['half_life']} draws, strength {r['strength']:g}"
    return learn+('' if len(set(r['groups'])) == 1 else '; family weights: '+', '.join(f'{n} {x:g}' for n, x in zip(('statistics', 'metaphysics', 'sky'), r['groups'])))


class Record:
    """Past picks of the methods with their results, oldest first."""
    def __init__(self, game, draws, picks, results):
        self.game, self.n, self.draws, self.results = game, TOTO[game]['balls'], draws, [results[d] for d in draws]
        self.X = np.array([onehot(picks[d], self.n) for d in draws]); self.W = np.array([marks(r['win'], self.n) for r in self.results])
        self.hits = np.einsum('dmk,dk->dm', self.X, self.W); self.there = self.X.any(2)
        self.shuffle = np.array([shuffle(game, d) for d in draws])

    def picks(self, recipe):
        """One ticket a draw, best number first."""
        w = replay_weights(recipe, self.hits, self.there, self.n)[:-1]; v = np.einsum('dm,dmk->dk', w, self.X)
        return np.argsort(-(v/np.maximum(v.max(1, keepdims=True), 1e-12)+self.shuffle), 1)[:, :6]

    def replay(self, recipe):
        """(wins, matches) if this recipe had been used on every recorded draw."""
        k = np.take_along_axis(self.W, self.picks(recipe), 1).sum(1)
        return int((k >= 3).sum()), int(k.sum())


def marks(t, n):
    x = np.zeros(n); x[np.array(t)-1] = 1
    return x


def onehot(picks, n): return np.array([marks(picks[m], n) if m in picks else np.zeros(n) for m in METHODS])
def shuffle(game, key): return np.random.default_rng([key, TOTO[game]['seed'], 1]).random(TOTO[game]['balls'])*1e-6       # breaks ties


def challenger(i, recipe, draw, wins, draws):
    return dict(id=i, recipe=recipe, from_draw=draw+1, replay_wins=wins, replay_draws=draws, draws=0, wins=0, expected=0.0, champion_wins=0, champion_expected=0.0, evidence=1.0)


def try_formula(state, draw, trained):
    """After a scored draw, the best new formula from this game's hourly training (agent/train.py) goes on trial. trained is
    what that training has saved, or None. The rules are those of learn_formulas in agent/update.py."""
    if not trained: return []
    trial = [c for c in state['challengers'] if 'formula' in c['recipe']]; notes = []
    known = [state['champion']['recipe']]+[c['recipe'] for c in state['challengers']+state['retired']]
    b = next((b for b in trained['best'] if dict(formula=b['formula']) not in known), None)
    if not b: return ['Tested more formulas of its own. None was new enough to try.']
    if len(trial) >= MAX_FORMULAS:
        behind = [c for c in trial if c['draws'] >= FORMULA_TRIAL and c['evidence'] < 1]
        if not behind: return ['Tested more formulas of its own. The ones on trial keep their places.']
        out = min(behind, key=lambda c: c['evidence']); state['challengers'].remove(out); state['retired'].append(dict(kind='challenger', **out, after_draw=draw))
        notes.append(f"Challenger {out['id']} was dropped: {out['wins']} wins in {out['draws']} unseen draws.")
    i = state['next_challenger']; state['next_challenger'] += 1
    state['challengers'].append(challenger(i, dict(formula=b['formula']), draw, b['wins'], b['draws']))
    return notes+[f'Tested more formulas of its own. The best became challenger {i} and now has to prove itself on future draws.']


class Game:
    def __init__(self, game, results):
        streams.BALLS = self.n = TOTO[game]['balls']
        self.game, self.results = game, results; self.keys = sorted(results); self.days = [dt.date.fromisoformat(results[k]['date']) for k in self.keys]
        self.M = np.array([marks(results[k]['win'], self.n) for k in self.keys]).astype(np.int64); self.fns = T.predictors(); self.sun = readings(SOLAR) if os.path.exists(SOLAR) else None
        F = self.factors(self.days); self.picks = {k: pick_numbers(game, F, i, self.M, self.days[i], self.fns) for i, k in enumerate(self.keys) if i >= WARMUP}
        self.tested = sorted(d for d in self.picks if d <= TOTO[game]['tested_to'])

    def factors(self, days):
        rows = [sky_of(d) for d in days]; F = {k: np.array([r[k] for r in rows]) for k in SKY}
        if self.sun is not None:
            try: F.update({k: column(self.sun, days, i, 2) for i, k in enumerate(SUN)})
            except ValueError as e: print(f'no solar methods: {e}')                                 # the other methods go on
        return F

    def record(self, upto): return Record(self.game, self.tested+[d for d in self.picks if FIRST_LIVE <= d <= upto], self.picks, self.results)

    def test(self):
        """Every method on past draws. The newest sealed draws are never scored."""
        rec = self.record(0); T_ = {d: dict(self.picks[d]) for d in rec.draws}
        for d, a in zip(rec.draws, rec.picks(FIRST)): T_[d]['agent'] = [int(x)+1 for x in a]
        n = len(rec.draws); each = TOTO[self.game]['cost']; r = np.random.default_rng(4); p = P_WIN[self.n]
        wins = r.binomial(n, p, 400000); tiers = tier_chances(self.game); money = r.multinomial(n, [q for q, _ in tiers]+[1-sum(q for q, _ in tiers)], 400000)[:, :-1] @ np.array([x for _, x in tiers])
        out = {}
        for m in ['agent', *METHODS, *VOTES]:
            pays = [toto_prize(self.game, T_[d][m], self.results[d]) for d in rec.draws if m in T_[d]]
            if len(pays) < n: continue
            w = sum(x > 0 for x in pays); out[m] = dict(wins=w, spent=n*each, prizes=sum(pays), best=max(pays), luck=float((wins >= w).mean()), money_luck=float((money >= sum(pays)).mean()))
        return dict(draws=n, first_date=self.results[rec.draws[0]]['date'], last_date=self.results[rec.draws[-1]]['date'], sealed=sum(TOTO[self.game]['tested_to'] < d < FIRST_LIVE for d in self.picks), since=self.keys[0]//10000,
                    expected=n*p, low=int(np.percentile(wins, 2.5)), high=int(np.percentile(wins, 97.5)), typical=float(np.median(money)-n*each), methods=out)

    def learn(self, state, draw):
        rec = self.record(draw); notes, c = [], U.ready(state)
        if c:
            v = state['champion']['version']+1; state['retired'].append(dict(kind='version', version=v-1, recipe=state['champion']['recipe'], after_draw=draw))
            state['champion'] = dict(version=v, recipe=c['recipe'], since_draw=draw+1); state['challengers'].remove(c)
            notes.append(f"Challenger {c['id']} became version {v}: {c['wins']} wins in {c['draws']} unseen draws against {c['champion_wins']}.")
        known = [state['champion']['recipe']]+[x['recipe'] for x in state['challengers']+state['retired']]; now = [c for c in state['challengers'] if 'formula' not in c['recipe']]
        best = max((r for r in ideas(draw*10+TOTO[self.game]['seed']) if r not in known), key=rec.replay); mark = max([rec.replay(x['recipe']) for x in now or [state['champion']] if 'formula' not in x['recipe']], default=(0, 0))
        if rec.replay(best) <= mark: return notes+['Tried 20 new recipes. None beat the current challengers on past draws.']
        if len(now) >= MAX_CHALLENGERS:
            out = min(now, key=lambda c: c['evidence']); state['challengers'].remove(out); state['retired'].append(dict(kind='challenger', **out, after_draw=draw))
            notes.append(f"Challenger {out['id']} was dropped: {out['wins']} wins in {out['draws']} unseen draws.")
        i = state['next_challenger']; state['next_challenger'] += 1
        state['challengers'].append(challenger(i, best, draw, rec.replay(best)[0], len(rec.draws)))
        return notes+[f'Tried 20 new recipes. The best became challenger {i} and now has to prove itself on future draws.']

    def tickets(self, state, key, day):
        i = len(self.keys); M = np.vstack([self.M, np.zeros(self.n, np.int64)]); methods = pick_numbers(self.game, self.factors(self.days+[day]), i, M, day, self.fns)
        rec = self.record(key); X = onehot(methods, self.n)
        def mine(r):
            if 'formula' in r: return sorted(formulas('ticket', key, day, self.game, formula=r['formula'])[:6])
            v = replay_weights(r, rec.hits, rec.there, self.n)[-1] @ X
            return sorted(int(x)+1 for x in np.argsort(-(v/max(v.max(), 1e-12)+shuffle(self.game, key)))[:6])
        own = {'agent': mine(state['champion']['recipe'])}
        for c in state['challengers']:
            try: own[f"challenger_{c['id']}"] = mine(c['recipe'])
            except RuntimeError as e: print(f"{self.game}: no ticket for challenger {c['id']}: {e}")       # one formula that fails must not stop the other picks
        return {**own, 'random_rival': rival(self.game, key), **methods}

    @staticmethod
    def extra(game, key):
        """What site/pick.js needs to work out a member's own numbers in the browser, as browser_parts in agent/methods.py."""
        n = streams.BALLS = TOTO[game]['balls']; day = dt.date(key//10000, key//100%100, key%100); count, lucky = day_values(day)
        return dict(parts=dict(ties=[int(i)+1 for i in np.argsort(-np.random.default_rng([key, TOTO[game]['seed']]).random(n))], count=int(count), lucky=lucky,
                               elements={e: element_ticket.__wrapped__(e, day) for e in streams.CYCLE}))        # not the cached copy: another game has other balls


def fresh(): return dict(champion=dict(version=1, recipe=FIRST, since_draw=FIRST_LIVE), learned=0, next_challenger=1, challengers=[], retired=[], results=[])


def score_draw(game, state, saved, key, result, sources):
    """Add one draw to the live record. Picks saved after the draw don't count."""
    res = dict(draw=key, date=result['date'], sources=sources, counted=False)
    if saved and dt.datetime.fromisoformat(saved['locked_at']) < U.draw_time(dt.date.fromisoformat(result['date'])):
        t = saved['tickets']; won = {k: toto_prize(game, x, result) for k, x in t.items()}; q = P_WIN[TOTO[game]['balls']]
        res.update(counted=True, version=saved['version'], cost=TOTO[game]['cost'], prizes=won)
        for c in state['challengers']:
            k = f"challenger_{c['id']}"
            if k not in t: continue
            w = won[k] > 0; c['draws'] += 1; c['wins'] += w; c['expected'] += q; c['champion_wins'] += won['agent'] > 0; c['champion_expected'] += q
            c['evidence'] *= 2 if w else (1-2*q)/(1-q)                        # the same fair betting test as in Singapore
    state['results'].append(res)
    return res


def any_win(game, tickets, sims=100000):
    """Chance that at least one of these tickets matches 3 or more, by simulation."""
    n = TOTO[game]['balls']; X = np.array([marks(t, n) for t in {tuple(sorted(t)) for t in tickets}], np.float32); r = np.random.default_rng(1); hit = 0
    for _ in range(sims//20000):
        D = np.zeros((20000, n), np.float32); np.put_along_axis(D, r.random((20000, n)).argpartition(6, 1)[:, :6], 1, 1); hit += ((D @ X.T) >= 3).any(1).sum()
    return dict(chance=round(float(hit/sims), 3), different=len(X))


def tested_for_site(s):
    k = ALIKE*len(s['methods'])
    return dict(s, best_by_luck=1-(1-min(x['luck'] for x in s['methods'].values()))**k, rich_by_luck=1-(1-min(x['money_luck'] for x in s['methods'].values()))**k)
