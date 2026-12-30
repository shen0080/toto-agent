"""Test every 4D method on past draws, with and without a random rival's luck. Writes fourd/scores.json.

Results start on 6 April 1991, the first date from which two public sources agree on every draw. The first 100 draws only warm up the
statistics. The newest SEALED draws before the live record are set aside for one final check: nothing here scores them.
Usage: python fourd/replay.py   (then python fourd/extra.py, which adds the newer methods)
"""
import csv, datetime as dt, json, math, os
from collections import Counter
import numpy as np
import agent as A
from bets import BETS, COUNT, SINGAPORE, chance, cost, prize, terms
from methods import METHODS, Past, VOTES, sky
HERE = os.path.dirname(os.path.abspath(__file__))
FIRST_LIVE, SEALED, WARMUP = 5581, 156, 100


def read(path=os.path.join(HERE, 'results.csv')):
    with open(path) as f:
        return {int(r['draw']): dict(date=r['date'], first=r['first'], second=r['second'], third=r['third'], starter=r['starter'].split(), consolation=r['consolation'].split())
                for r in csv.DictReader(f)}


def walk(results):
    """Every method's pick before each draw, using earlier draws only. Returns {draw: picks} and the state after the last draw."""
    past, out = Past(), {}
    for i, (n, r) in enumerate(sorted(results.items())):
        day = dt.date.fromisoformat(r['date']); now = sky(day)
        if i >= WARMUP: out[n] = past.picks(day, now)
        past.add(A.flat(r), now)
    return out, past


def tested(draws): return [d for d in draws if d < FIRST_LIVE-SEALED]            # the past test
def learnable(draws): return [d for d in draws if d < FIRST_LIVE-SEALED or d >= FIRST_LIVE]


def spread(chances):
    """How often luck alone gives 0, 1, 2... wins, when each draw has its own chance."""
    out = np.ones(1)
    for p, n in Counter(chances).items():
        k = np.arange(n+1); lg = np.array([math.lgamma(x+1) for x in range(n+1)])
        out = np.convolve(out, np.exp(lg[n]-lg-lg[::-1]+k*math.log(p)+(n-k)*math.log1p(-p)))
    return out


def money_luck(picks, bet, net, sims, r, prizes=SINGAPORE):
    """Chance that random picks with the same number patterns end with at least this much money."""
    total = np.zeros(sims)
    for (c, size, pays), n in Counter((c, len(o), pays) for c, o, pays in (terms(x, bet, prizes) for x in picks)).items():
        total -= c*n
        for q, k in zip(pays, COUNT):
            if q: total += q*r.binomial(n*k, size/10000, sims)
    return float((total >= net).mean())


def score(picks, results, bet, r, sims=20000, prizes=SINGAPORE):
    """picks and results are lists in the same order."""
    pays = [prize(a, bet, x, prizes) for a, x in zip(picks, results)]; spent = sum(cost(a, bet) for a in picks)
    s = spread([chance(a, bet) for a in picks]); c = np.cumsum(s); wins = sum(x > 0 for x in pays)
    return dict(wins=wins, expected=round(float(s @ np.arange(len(s))), 1), low=int((c < .025).sum()), high=int((c < .975).sum()), luck=float(1-(c[wins-1] if wins else 0)),
                spent=spent, prizes=sum(pays), best=max(pays), money_luck=money_luck(picks, bet, sum(pays)-spent, sims, r, prizes))


def main():
    results = read(); picks, _ = walk(results); draws = tested(picks); rec = A.Record(draws, picks, results)
    for d, a in zip(draws, A.pick_all(A.FIRST, rec)): picks[d]['agent'] = a
    r = np.random.default_rng(4); res = [results[d] for d in draws]
    out = {b: {m: score([picks[d][m] for d in draws], res, b, r) for m in ['agent', *METHODS, *VOTES]} for b in BETS}
    with open(os.path.join(HERE, 'scores.json'), 'w') as f:
        json.dump(dict(draws=len(draws), first=draws[0], last=draws[-1], first_date=results[draws[0]]['date'], last_date=results[draws[-1]]['date'], sealed=SEALED, bets=out), f, indent=1)
    for b in BETS:
        m = out[b]; print(b, 'lost money:', sum(x['prizes'] < x['spent'] for x in m.values()), 'of', len(m))
        for k, x in m.items(): print(f"  {k:22}{x['wins']:5} ({x['expected']}, {x['low']}-{x['high']})  luck {x['luck']:.3f}  net {x['prizes']-x['spent']:7}  luck {x['money_luck']:.3f}")


if __name__ == '__main__': main()
