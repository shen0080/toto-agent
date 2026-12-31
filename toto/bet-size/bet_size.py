"""python3 toto/bet-size/bet_size.py DRAWS-ALL.json - how much to bet on each TOTO draw. Writes site/bet-size.json.

For every way to bet and every length of play: the chance of any prize (any), and the chance that all prizes together come to
more than all the money spent (ahead). three is what the bet pays when exactly 3 numbers match
(2 of the 5 chosen in System Roll, where the rolling number adds the third).
Tickets are random (no method has beaten random picks). Prize money is what draws 3832-4142 really paid (draws from 4143
are sealed and not read): a player meets one of those draws at random each time, and shares each of the top four prizes with
the people who really won it.

The chance is worked out, not simulated: every prize larger than the money spent puts you ahead at once, and the smaller
ones are added up with a Fourier transform. simulate() is a separate check of the same numbers with random play.

WINFALL is the game Jerry and Marge Selbee played in Michigan: the same 6 from 49, $1 a ticket. When its jackpot rolled down, 3
matches paid about $50 and 4 about $1,000 (Huffington Post, 2018). 5 matches are left out, because their prize isn't in the source.
"""
import json, os, sys
from math import comb
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, os.path.join(ROOT, 'agent'))
from money_score import cost, shares_from_draw, winning_shares

LAST = 4142; ALL = comb(49, 6)
SINGLES = (1, 2, 5, 9, 10, 20, 50, 100); SYSTEMS = (7, 8, 9, 10, 11, 12)
LENGTHS = [1, 10, 104, 520, 1040]      # two draws a week: 104 is a year
FIXED = {5: 50, 6: 25, 7: 10}


def paid(path):
    """[{group: S$ for one winning share}] for each draw"""
    with open(path) as f: ds = [d for d in json.load(f)['draws'] if d['drawNumber'] <= LAST]
    out = []
    for d in sorted(ds, key=lambda d: d['drawNumber']):
        s = shares_from_draw(d); w = {x['group']: x['numberOfWinners'] or 0 for x in d['prizes']}
        assert all(s.get(g) for g in (1, 2, 3, 4)), d['drawNumber']
        out.append({**{g: round(s[g]*max(w[g], 1)/(w[g]+1)) for g in (1, 2, 3, 4)}, **FIXED})      # your ticket takes one more share
    return out


def bet_prizes(size, draws):
    """{prize money: chance} of one bet of 6 to 12 numbers, or 5 for System Roll, on one draw taken at random"""
    out = {}; win = range(1, 7); other = list(range(8, 50))      # 7 is the additional number
    for m in range(7):
        for a in (0, 1):
            rest = size-m-a
            if rest < 0: continue
            p = comb(6, m)*comb(42, rest)/comb(49, size)
            shares = winning_shares([*win][:m]+[7]*a+other[:rest], win, 7)
            for d in draws:
                x = sum(n*d[g] for g, n in shares.items()); out[x] = out.get(x, 0)+p/len(draws)
    return out


def ahead(prizes, bets, spent, typical=False):
    """Chance that `bets` independent bets win more than `spent` in all. typical: also the middle result, prizes minus spent"""
    big = sum(p for x, p in prizes.items() if x > spent); n = 2**int(np.ceil(np.log2(max(64, 6*spent))))
    small = np.zeros(n)
    for x, p in prizes.items():
        if x <= spent: small[int(round(x))] += p
    total = np.fft.irfft(np.fft.rfft(small)**bets, n)
    p = float(1-total[:spent+1].sum())
    return (p, int(np.searchsorted(np.cumsum(total), .5))-spent) if typical else p


def simulate(prizes, bets, spent, tries=200_000, seed=1):
    r = np.random.default_rng(seed); x = np.array(list(prizes)); p = np.array(list(prizes.values())); p /= p.sum(); won = np.zeros(tries)
    nz = x > 0; wins = r.binomial(bets, p[nz].sum(), tries); draws = r.choice(x[nz], wins.sum(), p=p[nz]/p[nz].sum()); np.add.at(won, np.repeat(np.arange(tries), wins), draws)
    return float((won > spent).mean())


def mean(prizes, top=None): return sum(x*p for x, p in prizes.items() if top is None or x <= top)


def main():
    draws = paid(sys.argv[1]); one = bet_prizes(6, draws); assert abs(sum(one.values())-1) < 1e-9
    out = dict(first=LAST-len(draws)+1, last=LAST, draws=len(draws), back=round(mean(one), 3), lengths=LENGTHS, bets=[])
    for name, size, k in [(f'{k}', 6, k) for k in SINGLES]+[(f's{s}', s, 1) for s in SYSTEMS]+[('sroll', 5, 1)]:
        pr = one if size == 6 else bet_prizes(size, draws); line = cost(range(1, size+1)); c = k*line; assert abs(mean(pr)/line-mean(one)) < 1e-6
        r = [ahead(pr, k*n, c*n, True) for n in LENGTHS]; out['bets'].append(dict(bet=name, cost=c, three=40 if size == 5 else 10*comb(size-3, 3), any=[round(1-pr[0]**(k*n), 5) for n in LENGTHS], ahead=[round(p, 4) for p, _ in r], typical=[t for _, t in r]))
    # Total money spent on single tickets against the chance to be ahead, here and in the Selbees' game
    p3, p4 = comb(6, 3)*comb(43, 3)/ALL, comb(6, 4)*comb(43, 2)/ALL; fall = {0: 1-p3-p4, 50: p3, 1000: p4}
    grid = sorted({int(round(10**(i/12))) for i in range(0, 49)})
    out['curve'] = dict(spent=grid, toto=[round(ahead(one, n, n), 5) for n in grid], winfall=[round(ahead(fall, n, n), 5) for n in grid]); out['winfall_back'] = round(50*p3+1000*p4, 3)
    best = [(ahead(one, n, n), n) for n in range(1, 400)]; out['peak'] = dict(chance=round(max(best)[0], 4), spent=max(best)[1])
    with open(os.path.join(ROOT, 'toto', 'bet_scores.json')) as f: past = json.load(f)
    out['past'] = dict(draws=past['draws'], methods=len(past['bets']['6']), ahead={b: sum((m['prizes'] or 0) > (44 if b == 'roll' else comb(int(b), 6))*past['draws'] for m in ms.values()) for b, ms in past['bets'].items()})
    at = {b['bet']: b['ahead'] for b in out['bets']}
    for k, i in (('1', 2), ('10', 2), ('1', 4), ('100', 2)): n = LENGTHS[i]*int(k); print('check', k, LENGTHS[i], at[k][i], simulate(one, n, n, 60_000 if n > 2000 else 200_000))
    print('check System Roll, 1 year', at['sroll'][2], simulate(bet_prizes(5, draws), 104, 4576))
    print('check System 7, 1 year', at['s7'][2], simulate(bet_prizes(7, draws), 104, 728))
    print('check Winfall 1000', ahead(fall, 1000, 1000), simulate(fall, 1000, 1000))
    json.dump(out, open(os.path.join(ROOT, 'site', 'bet-size.json'), 'w'), separators=(',', ':'))
    print(json.dumps(out, indent=None))


if __name__ == '__main__': main()
