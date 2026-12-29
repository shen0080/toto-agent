"""4D bets: what they cost and what they pay, in S$.

Prizes are for a S$1 stake, from the 4D Game Rules of 30 December 2024 (Gambling Regulatory Authority, gra.gov.sg).
A result is dict(first='0361', second='4361', third='8783', starter=[ten numbers], consolation=[ten numbers]).

  big     the exact number, all five prize groups
  small   the exact number, the top three prizes only, but larger
  ibet    any order of the four digits, S$1 in all (Big)
  system  any order of the four digits, S$1 on each order (Big)
"""
from collections import Counter
from itertools import permutations

TIERS = ('first', 'second', 'third', 'starter', 'consolation')
COUNT = (1, 1, 1, 10, 10)                       # winning numbers in each group
BIG, SMALL = (2000, 1000, 490, 250, 60), (3000, 2000, 800, 0, 0)
IBET = {24: (83, 41, 20, 10, 3), 12: (166, 83, 40, 20, 6), 6: (335, 168, 85, 41, 10), 4: (500, 250, 127, 62, 15)}      # by number of orders
SINGAPORE = (BIG, SMALL, IBET)                 # malaysia/games.py has the RM prizes in the same form
BETS = ('big', 'small', 'ibet', 'system')


def orders(number): return {''.join(p) for p in permutations(number)}


def terms(number, bet, prizes=SINGAPORE):
    """(cost, numbers covered, prize for each group). 0000, 1111 and so on have one order, so any-order bets become an ordinary Big bet."""
    big, small, ibet = prizes
    if bet == 'small': return 1, {number}, small
    if bet == 'big' or len(set(number)) == 1: return 1, {number}, big
    o = orders(number)
    return (1, o, ibet[len(o)]) if bet == 'ibet' else (len(o), o, big)


def hits(covered, result):
    """How many winning numbers of each group are covered. The same number can be drawn twice, and then it pays twice."""
    return [sum(x in covered for x in ([result[t]] if isinstance(result[t], str) else result[t])) for t in TIERS]


def prize(number, bet, result, prizes=SINGAPORE):
    _, covered, pays = terms(number, bet, prizes)
    return sum(a*b for a, b in zip(hits(covered, result), pays))


def cost(number, bet): return terms(number, bet)[0]


def chance(number, bet):
    """Chance of any prize in one draw."""
    _, covered, pays = terms(number, bet)
    return 1-(1-len(covered)/10000)**sum(c for c, x in zip(COUNT, pays) if x)
