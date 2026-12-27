"""Score a TOTO bet by real prize money. All amounts are in Singapore dollars.

A bet is 6 numbers (ordinary, $1), 7 to 12 numbers (System 7 to System 12), or 5 numbers (System Roll). A system
bet is every six-number combination of its numbers at $1 each, and each combination wins only its best prize. In
System Roll the sixth number rolls through the other 44, so it is 44 combinations.

    cost(numbers)                               7 numbers -> 7
    prize(numbers, win, extra, shares)          prize money, 0 for a miss
    score(numbers, win, extra, shares)          prize - cost, win or lose (Jerry's choice, 27 Dec 2026)
    shares_from_draw(draw)                      share amounts from one draw in TOTO-SG-Data's draws-all.json

shares: {1: dollars per winning share, 2: ..., 3: ..., 4: ...}. Groups 5 to 7 are fixed. When a bet lands in a
group whose amount is missing, prize() raises NotPublished: leave the bet unscored and try again later. Bets
that only touch groups 5 to 7, and misses, never need it.

Rules: Singapore Pools' TOTO Game Rules of 2 March 2026, clauses 3.5, 5.4 to 5.16 (published by gra.gov.sg).
"""
from math import comb

FIXED = {5: 50, 6: 25, 7: 10}


class NotPublished(Exception):
    pass


def check(numbers):
    t = set(numbers)
    if len(t) != len(numbers) or not 5 <= len(t) <= 12 or not all(1 <= x <= 49 for x in t):
        raise ValueError(f'need 5 to 12 different numbers from 1 to 49: {numbers}')
    return t


def cost(numbers):
    n = len(check(numbers))
    return 44 if n == 5 else comb(n, 6)


def group(matches, extra):
    """Prize group of one six-number combination, or None."""
    return {(6, False): 1, (5, True): 2, (5, False): 3, (4, True): 4, (4, False): 5, (3, True): 6, (3, False): 7}.get((matches, extra))


def winning_shares(numbers, win, extra):
    """{group: how many of the bet's combinations win it}"""
    t = check(numbers); m = len(t & set(win)); a = int(extra in t); other = len(t)-m-a; out = {}
    if len(t) == 5:                                                               # the rolling number: a winning one, the additional one, or neither
        for g, n in ((group(m+1, bool(a)), 6-m), (group(m, True), 1-a), (group(m, bool(a)), 44-(6-m)-(1-a))):
            if g and n: out[g] = out.get(g, 0)+n
        return dict(sorted(out.items()))
    for k in range(3, 7):
        for x in range(a+1):
            n = comb(m, k)*comb(other, 6-k-x) if 6-k-x >= 0 else 0
            if n: out[group(k, bool(x))] = n
    return dict(sorted(out.items()))


def prize(numbers, win, extra, shares=None):
    total = 0
    for g, n in winning_shares(numbers, win, extra).items():
        each = FIXED.get(g) or (shares or {}).get(g)
        if not each: raise NotPublished(f'group {g} share amount is not known yet')
        total += n*each
    return total


def score(numbers, win, extra, shares=None):
    return prize(numbers, win, extra, shares)-cost(numbers)


def shares_from_draw(draw):
    """Published amount per winning share for groups 1 to 4. A group nobody won has no published share, so:
    group 1 is the whole group 1 prize; groups 2 to 4 are worked out from another group's money in the same
    draw, using the official 8%, 5.5% and 3% split (an estimate: it leaves out money carried over).
    The source sometimes shows $0 for a group that did have winners; that counts as not published."""
    p = {x['group']: x for x in draw['prizes']}; pct = {2: 8, 3: 5.5, 4: 3}
    out = {g: p[g]['shareAmount'] for g in range(1, 5) if g in p and p[g]['numberOfWinners'] and p[g]['shareAmount']}
    if 1 in p and not p[1]['numberOfWinners'] and draw.get('jackpotAmount'): out[1] = draw['jackpotAmount']
    known = [g for g in (3, 4) if g in out]
    for g in pct:
        if g in p and not p[g]['numberOfWinners'] and known:
            k = known[0]; out[g] = round(out[k]*p[k]['numberOfWinners']*pct[g]/pct[k])
    return out
