"""Malaysian 4D: the Singapore 4D methods and agent (fourd/), run on each operator's own draws and paid in RM."""
import datetime as dt, json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, os.path.join(ROOT, 'fourd'))
import agent as A, replay as R, update as U
from own_formula import formulas
from bets import BETS, cost, prize
from extra import extras
from update import add_extra, lacks_extra, site_extra, with_extra
from methods import METHODS, VOTES, sky
from games import ALIKE, FIRST_LIVE, FOUR, PRIZES_4D

BET_NAMES = list(BETS)


def rival(game, key): return f'{int(np.random.default_rng([key, FOUR[game]["seed"]]).integers(10000)):04}'


class Game:
    """The past draws of one operator with every method's pick before each of them."""
    def __init__(self, game, results):
        self.game, self.results = game, results; self.picks, self.past = R.walk(results)
        self.tested = sorted(d for d in self.picks if d <= FOUR[game]['tested_to'])

    def record(self, upto):
        draws = self.tested+sorted(d for d in self.picks if FIRST_LIVE <= d <= upto)
        return A.Record(draws, self.picks, self.results)

    def test(self):
        """Every method on past draws. The newest sealed draws are never scored."""
        rec = self.record(0); T = {d: dict(self.picks[d]) for d in rec.draws}
        for d, a in zip(rec.draws, A.pick_all(A.FIRST, rec)): T[d]['agent'] = a
        r = np.random.default_rng(4); res = rec.results; first, last = res[0]['date'], res[-1]['date']
        return dict(draws=len(res), first_date=first, last_date=last, sealed=sum(FOUR[self.game]['tested_to'] < d < FIRST_LIVE for d in self.picks), since=min(self.results)//10000,
                    bets={b: {m: R.score([T[d][m] for d in rec.draws], res, b, r, prizes=PRIZES_4D) for m in ['agent', *METHODS, *VOTES]} for b in BETS})

    def learn(self, state, draw): return U.learn(state, self.record(draw), draw)

    def tickets(self, state, key, day):
        methods = self.past.picks(day, sky(day)); X = A.onehot(methods); good = self.record(key).good; tie = key*10+FOUR[self.game]['seed']
        mine = lambda r: A.combine(A.weights(r, good)[-1], X, tie)
        return {**U.lock_picks(state, mine, lambda f: formulas('ticket', key, day, '4d-'+self.game, formula=f), self.game), 'random_rival': rival(self.game, key), **methods, **extras({k: r for k, r in self.results.items() if k < key}, methods, key, day)}

    @staticmethod
    def extra(game, x): return site_extra(x)                                # as in Singapore 4D


fresh, try_formula = U.fresh, U.try_formula
score_draw = lambda game, state, saved, key, result, sources: U.score_draw(state, saved, key, result, sources, PRIZES_4D)
describe = A.describe
winners = lambda done, saved, results, game: U.winners(done, saved, results)


def tested_for_site(s):
    """The chance that luck alone does as well as the best, over every method at all three operators."""
    return dict(s, bets={b: dict(methods=m, best_by_luck=1-(1-min(x['luck'] for x in m.values()))**(ALIKE*len(m))) for b, m in s['bets'].items()})
