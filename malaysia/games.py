"""The six Malaysian games, their bets and their prizes in RM.

Prizes are for the lowest bet: RM1, and RM2 for Supreme Toto 6/58. The 4D prizes are the same at all three operators. They were read on
29 December 2026 from three public guides that agree (4dnaik.co, 4dd.co, and check4d.co for 4D or Lotteries of the World for Toto).
The operators' own prize pages couldn't be opened from here.

A draw's number in this folder is its date, 20261230, because each operator counts its draws in its own way.
"""
from math import comb

FIRST_LIVE = 20261230                                         # draws before this day can only be practice
ALIKE = 3                                                     # games of each kind: the luck check on the site counts the methods of all three

BIG, SMALL = (2500, 1000, 500, 180, 60), (3500, 2000, 1000, 0, 0)
ANY_ORDER = {24: (105, 42, 21, 8, 3), 12: (209, 84, 42, 15, 5), 6: (417, 167, 84, 30, 10), 4: (625, 250, 125, 45, 15)}      # i-Perm, mBox and iBox, Big
PRIZES_4D = (BIG, SMALL, ANY_ORDER)

# seed: keeps each game's random rival and tie-breaks apart. tested_to: the last draw used for the past test and for learning.
# The draws after it, up to FIRST_LIVE, are set aside for one final check. Nothing here scores them.
FOUR = {'magnum': dict(seed=1, tested_to=20260114), 'sportstoto': dict(seed=2, tested_to=20251206), 'damacai': dict(seed=3, tested_to=20260114)}

# prizes: matches -> RM, or 'jackpot' / 'jackpot2', whose amounts change with every draw. A second key of True means "plus the bonus number".
TOTO = {'star': dict(seed=4, tested_to=20260506, balls=50, cost=1, bonus=True, least=(1188888, 100000),
                     prizes={(6, False): 'jackpot', (5, True): 'jackpot2', (5, False): 2008, (4, True): 788, (4, False): 28, (3, True): 18, (3, False): 8}),
        'power': dict(seed=5, tested_to=20260506, balls=55, cost=1, bonus=False, least=(3000000, 0), prizes={(6, False): 'jackpot', (5, False): 3300, (4, False): 40, (3, False): 3}),
        'supreme': dict(seed=6, tested_to=20260502, balls=58, cost=2, bonus=False, least=(8888888, 0), prizes={(6, False): 'jackpot', (5, False): 6888, (4, False): 80, (3, False): 8})}
GAMES = [*FOUR, *TOTO]


def tier(game, ticket, result):
    hit = len(set(ticket) & set(result['win']))
    return hit, TOTO[game]['bonus'] and hit < 6 and result['bonus'] in ticket


def toto_prize(game, ticket, result):
    """RM won, 0 for a miss. A jackpot pays its published amount, or the least it can be when none was published."""
    g = TOTO[game]; x = g['prizes'].get(tier(game, ticket, result), 0)
    return x if not isinstance(x, str) else (result.get(x) or g['least'][x == 'jackpot2'])


def tier_chances(game):
    """[(chance, RM)] for every prize of one ticket, with the jackpots at their least."""
    g = TOTO[game]; n, out = g['balls'], []
    for (hit, bonus), x in g['prizes'].items():
        p = comb(6, hit)*comb(n-6, 6-hit)/comb(n, 6)
        if g['bonus'] and hit < 6: p *= (6-hit)/(n-6) if bonus else 1-(6-hit)/(n-6)      # the bonus ball is one of the n-6 left, and 6-hit of those are on the ticket
        out.append((p, x if not isinstance(x, str) else g['least'][x == 'jackpot2']))
    return out


def toto_chance(game):
    """Chance of 3 or more matches, which is the chance of any prize."""
    n = TOTO[game]['balls']
    return sum(comb(6, k)*comb(n-6, 6-k) for k in range(3, 7))/comb(n, 6)
