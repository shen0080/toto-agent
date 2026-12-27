"""python3 tests/test_lists.py - each method's 12 numbers start with the ticket it already had, on past draws and on the saved picks."""
import glob, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, 'agent'))
from lists import rival, with_votes
from recipes import CHECKS, META, STAT, rows
from checks import checked
from toto_agent import WARMUP, load, replay_ranked

with open(os.path.join(ROOT, 'agent', 'history_tickets.json')) as f: H = {int(k): v for k, v in json.load(f).items()}
rs = rows()[:WARMUP+150]; M = load(os.path.join(ROOT, 'toto', 'toto_results_clean.csv'))[1][:len(rs)]
for r, stat in zip(rs[WARMUP:], replay_ranked(M)):
    x = with_votes(stat, r['date'])
    for k, t in x.items(): assert len(t) == len(set(t)) == 12 and all(1 <= n <= 49 for n in t), (r['draw'], k, t)
    for k in STAT+META: assert sorted(x[k][:6]) == H[r['draw']][k], (r['draw'], k)
    for k in ('chinese_iching', 'chinese_bazi', 'combined_vote'):
        for c in ('plum_blossom', 'bazi_element'): assert sorted(x[f'{k}+{c}'][:6]) == checked(x[k][:6], r['date'], CHECKS[c])[0]
for path in glob.glob(os.path.join(ROOT, 'picks', '*.json')):
    with open(path) as f: x = json.load(f)
    extra = os.path.join(ROOT, 'picks', 'extra', os.path.basename(path)); lists = x.get('lists')
    if lists is None and os.path.exists(extra):
        with open(extra) as f: lists = json.load(f)['lists']
    assert sorted(rival(x['draw'])[:6]) == x['tickets']['random_rival']
    for k, t in (lists or {}).items(): assert len(set(t)) == 12 and sorted(t[:6]) == x['tickets'][k], (path, k)
print('lists: every one starts with its ticket')
