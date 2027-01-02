"""python3 tests/test_pick.py - a method's numbers worked out in the browser against the after-draw job. Needs node."""
import json, os, random, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, 'agent'))
from bazi import WAYS
from methods import SIDE, browser_parts, method_ranked, method_ticket
from invented_picks import BEST, KEPT, REST
from recipes import METHODS, rows

with open(os.path.join(ROOT, 'agent', 'history_tickets.json')) as f: H = {int(k): v for k, v in json.load(f).items()}
days = {r['draw']: r['date'] for r in rows()}; rnd = random.Random(4); draws = rnd.sample(sorted(H), 60); cases = []
for i in range(3000):
    d = rnd.choice(draws); own = rnd.sample(range(1, 50), rnd.choice([0, 0, 1, 3, 6])); rest = [n for n in range(1, 50) if n not in own]
    w = {m: rnd.randint(1, 5) for m in rnd.sample(METHODS+BEST+[*WAYS]*3, rnd.choice([1, 1, 2, 4, 9]))}
    rules = dict(weights=w, own=own, avoid=rnd.sample(rest, rnd.choice([0, 0, 2, 9, 18])), bet=rnd.choice([6, 6, 7, 9, 12]), mix=rnd.choice(['any', 'odd_even', 'low_high']), check=rnd.choice(['none', 'plum_blossom', 'bazi_element']))
    birth = [[rnd.randrange(60) for _ in range(rnd.choice([3, 4]))], rnd.choice([None, [rnd.choice([1, -1]), rnd.randint(1950, 2020)*100+rnd.randint(1, 12)]])]
    cases.append([rules, d, birth, rnd.sample([n for n in range(1, 50) if n not in rules['avoid']], rnd.randint(1, 3))])
PAST = [[r['draw'], str(r['date']), r['win'], r['extra']] for r in rows()]; nexts = {d: dict(draw=d, date=str(days[d]), tickets=H[d], parts=browser_parts(d, days[d])) for d in draws}
js = 'globalThis.window = globalThis;'+''.join(open(os.path.join(ROOT, 'site', f)).read()+'\n;' for f in ('bazi.js', 'formula.js', 'pick.js'))+'''
const {cases, nexts, past} = JSON.parse(require('fs').readFileSync(0)); Formula.known = Formula.past(past);
const own = r => ({...r, weights: {}, own: [], code: Formula.from(r)});
console.log(JSON.stringify(cases.map(([r, d, [bazi, luck], keep]) => [Pick.ticket(r, nexts[d], {bazi, luck}), Pick.ticket(r, nexts[d], {bazi, luck}, keep), Pick.ranked(r, nexts[d], {bazi, luck}), Pick.ranked(own(r), nexts[d], {bazi, luck}), Pick.ticket(own(r), nexts[d], {bazi, luck}, keep), own(r).code])));'''
got = json.loads(subprocess.run(['node', '-e', js], input=json.dumps(dict(cases=cases, nexts=nexts, past=PAST)), capture_output=True, text=True, check=True).stdout)
none = 0; tried = []
for (r, d, (p, l), keep), (mine, kept, full, same, with_dream, code) in zip(cases, got):
    want = method_ticket(r, H[d], d, days[d], (tuple(p), l and tuple(l)))
    assert mine == want, (r, d, p, l, mine, want); none += want is None
    list12 = method_ranked(r, H[d], d, days[d], (tuple(p), l and tuple(l))); assert full == list12, (r, d, full, list12)
    if full: assert same == full and set(with_dream) >= set(keep) and not set(with_dream) & set(r['avoid']), (r, d, full, same, keep, with_dream)      # the same mix written as a formula
    if full and len(tried) < 8: tried.append((dict(r, weights={}, own=[], code=code), d, (tuple(p), l and tuple(l)), want))
    if full:                                                                      # every bet size keeps the avoid list and the balance
        assert len(set(full)) == 12 and not set(full) & set(r['avoid']) and sorted(full[:r['bet']]) == want
        if r['mix'] != 'any': assert all(abs(2*sum(map(SIDE[r['mix']], full[:b]))-b) <= 1 for b in range(5, 13)), (r, full)
    assert set(keep) <= set(kept) and len(set(kept)) == r['bet'] and not set(kept) & set(r['avoid']), (r, d, keep, kept)      # a dream's numbers stay in
    if r['mix'] != 'any': assert abs(2*sum(map(SIDE[r['mix']], kept))-r['bet']) <= 1, (r, kept)
for r, d, b, want in tried: assert method_ticket(r, H[d], d, days[d], b) == want, (r, d)      # and by the after-draw job, in Node
assert method_ticket(dict(tried[0][0], code='function score(n) { return fetch(n); }'), H[draws[0]], draws[0], days[draws[0]]) is None
print(f'pick: {len(cases)} methods gave the same numbers in the browser ({none} had no ingredient with numbers for the draw)')

# the invented methods: the site, the database and the test on past draws must agree on them
names = subprocess.run(['node', '-e', 'const L = x => x;'+open(os.path.join(ROOT, 'site', 'names.js')).read()+';console.log(JSON.stringify([FAMILIES.at(-1)[1], INVENTED_WINS, TEST_ONLY, FAMILIES.flatMap(f => f[1]).filter(k => !NAMES[k])]))'], capture_output=True, text=True, check=True)
with open(os.path.join(ROOT, 'toto', 'bet_scores.json')) as f: past = json.load(f)['bets']['6']
assert json.loads(names.stdout) == [BEST+REST, {k: past[k]['wins'] for k in BEST}, REST, []], names.stdout
with open(os.path.join(ROOT, 'supabase', 'migrations', '20261230160000_invented_methods.sql')) as f: sql = f.read(); assert all(f"'{k}'" in sql for k in BEST)         # the database knows them all; their order is the site's
assert all(sum(len(set(t[k]) & set(r['win'])) >= 3 for r in rows() for t in [H.get(r['draw'], {})] if k in t) == past[k]['wins'] for k in BEST+KEPT)
assert len(BEST) == 10 and set(KEPT) <= set(REST) and min(past[k]['wins'] for k in BEST) >= max(past[k]['wins'] for k in REST)      # the list stays at ten, the best ones
print('invented methods: the site, the database and the past test agree')

# the slime mould once gave the last draw again every time: no invented method may do that
from invented_picks import play
from lists import CSV
from toto_agent import load
M = load(CSV)[1][:500]
for k in BEST: assert sum(set(x[:6]) == set((M[t-1].nonzero()[0]+1).tolist()) for t, x in play(k, M).items()) < 3, k
print('invented methods: none just repeats the last draw')
