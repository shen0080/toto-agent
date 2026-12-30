"""The winning numbers on the Winning picks pages.  Usage: python3 tests/test_winners.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'agent'))
from winners import showcase

T = {'a': [1], 'b': [2], 'random_rival': [3]}
draw = lambda n, a=0, b=0: dict(draw=n, date='x', result={}, tickets=T, bets={'6': {'a': a, 'b': b, 'random_rival': 10}}, luck={'6': dict.fromkeys(T, .25)})
assert showcase([]) == dict(totals={}, draws=[])
w = showcase([draw(1), draw(2, a=10), draw(3, a=None, b=25)])
assert w['totals']['6'] == dict(draws=3, picks=6, luck=1.5, wins=3, paid=35, waiting=1)                        # the random rival isn't a method; None is a win not paid yet
assert [d['draw'] for d in w['draws']] == [3, 2] and w['draws'][0]['picks'][0] == dict(method='a', numbers=[1], prizes={'6': None})
w = showcase([draw(n, a=1000 if n == 1 else 10) for n in range(1, 101)])                                        # an old big prize stays, old small ones go, totals keep all
ids = [d['draw'] for d in w['draws']]; assert w['totals']['6']['wins'] == 100 and 1 in ids and set(range(71, 101)) <= set(ids) and len(ids) <= 40
print('ok')
