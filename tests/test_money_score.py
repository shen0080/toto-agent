"""python3 test_money_score.py"""
import os, random, sys
from itertools import combinations
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'agent'))
from money_score import NotPublished, cost, group, prize, score, shares_from_draw, winning_shares

W, A = [1, 2, 3, 4, 5, 6], 7
S = {1: 1000000, 2: 80000, 3: 1800, 4: 400}
assert [cost(range(1, n+1)) for n in range(6, 13)] == [1, 7, 28, 84, 210, 462, 924]
# official table, clause 5.16
o = [20, 21, 22, 23, 24, 25, 26, 27, 28]
assert winning_shares([1, 2, 3]+o[:4], W, A) == {7: 4}
assert winning_shares([1, 2, 3, A]+o[:3], W, A) == {6: 3, 7: 1}
assert winning_shares(W+o[:1], W, A) == {1: 1, 3: 6}
assert winning_shares(W+[A], W, A) == {1: 1, 2: 6}
assert winning_shares([1, 2, 3, 4, A]+o[:3], W, A) == {4: 3, 5: 3, 6: 12, 7: 4}
assert winning_shares([1, 2, 3]+o, W, A) == {7: 84}
# every size against listing the combinations one by one
r = random.Random(1)
for n in range(6, 13):
    for _ in range(40):
        t = r.sample(range(1, 16), n); c = {}
        for x in combinations(t, 6):
            g = group(len(set(x) & set(W)), A in x)
            if g: c[g] = c.get(g, 0)+1
        assert winning_shares(t, W, A) == dict(sorted(c.items()))
# Jerry's examples, with the cost taken off wins too
miss6, miss7, hit = o[:6], o[:7], [1, 2, 3]+o[:3]
assert score(miss6, W, A) == -1 and score(miss7, W, A) == -7 and score(hit, W, A) == 9 and score(W, W, A, S) == 999999
assert score([1, 2, 3]+o[:4], W, A) == 33 and score([1, 2, 3]+o, W, A) == -84 and score([1, 2, A]+o[:3], W, A) == -1
try: prize([1, 2, 3, 4, 5, 20], W, A); assert 0
except NotPublished: pass
d = dict(jackpotAmount=5000000, prizes=[dict(group=g, numberOfWinners=n, shareAmount=s) for g, n, s in ((1, 0, 0), (2, 0, 0), (3, 100, 2200), (4, 300, 400))])
assert shares_from_draw(d) == {1: 5000000, 2: 320000, 3: 2200, 4: 400}
d['prizes'][2]['shareAmount'] = 0
assert 3 not in shares_from_draw(d)
print('ok')
