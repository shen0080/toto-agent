"""python3 tests/test_prizes.py - the bet tracker's prizes (site/prizes.js) against the scorers in Python, on every result it can show."""
import json, os, random, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for d in ('fourd', 'agent'): sys.path.insert(0, os.path.join(ROOT, d))
import money_score as T, bets as F, results_file

with open(os.path.join(ROOT, 'site', 'results.json')) as f: R = json.load(f)
SHARES = {'1': 1000000, '2': 90000, '3': 1500, '4': 350}
rnd = random.Random(4); cases, want = [], []
for _ in range(6000):
    r = dict(rnd.choice(R['toto'])); n = rnd.choice([5, 6, 7, 8, 9, 10, 11, 12])
    if rnd.random() < .5: r['shares'] = SHARES
    good = rnd.sample(r['win']+[r['extra']], rnd.randint(0, min(n, 7)))                                        # plenty of winners, whole prize groups included
    t = good+rnd.sample([x for x in range(1, 50) if x not in good], n-len(good)); u = rnd.randint(1, 20)
    try: p = T.prize(t, r['win'], r['extra'], {int(g): x for g, x in r['shares'].items()})*u
    except T.NotPublished: p = None
    cases.append(dict(b=dict(game='toto', bet='roll' if n == 5 else str(n), numbers=[str(x) for x in t], units=u), r=r)); want.append([p, T.cost(t)])
for _ in range(6000):
    r = rnd.choice(R['4d']); drawn = [r['first'], r['second'], r['third'], *r['starter'], *r['consolation']]
    n = rnd.choice([rnd.choice(drawn), ''.join(rnd.sample(rnd.choice(drawn), 4)), f'{rnd.randrange(10000):04}', rnd.choice('0123456789')*4]); b = rnd.choice(F.BETS); u = rnd.randint(1, 20)
    if rnd.random() < .1: r = {**r, 'first': n, 'starter': [n]+r['starter'][1:]}                                 # the same number can win twice
    cases.append(dict(b=dict(game='4d', bet=b, numbers=[n], units=u), r=r)); want.append([F.prize(n, b, r)*u, F.cost(n, b)])
js = "const P = require(process.argv[1]); console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0)).map(({b, r}) => [P.score(b, r).prize, P.cost(b.game, b.bet, b.numbers)])))"
got = json.loads(subprocess.run(['node', '-e', js, os.path.join(ROOT, 'site', 'prizes.js')], input=json.dumps(cases), capture_output=True, text=True, check=True).stdout)
for c, g, w in zip(cases, got, want): assert g == w, (c, g, w)
assert sum(w[0] is None for w in want) and sum(bool(w[0]) for w in want) > 3000

# the results file: amounts already known survive a source that can't be read, and newer amounts win
new = results_file.build(R, {}); assert results_file.build(new, {}) == new and new['toto'][:len(R['toto'])] == R['toto']
last = R['toto'][-1]['draw']; assert results_file.build(R, {last: {3: 77}})['toto'][-1]['shares'] == {**R['toto'][-1]['shares'], '3': 77}
print('all passed')
