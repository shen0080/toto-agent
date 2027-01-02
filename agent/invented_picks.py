"""The numbers of the twelve methods the agent invented itself (toto/rsi/invented.py, which holds their rules).

    python3 agent/invented_picks.py DRAWS-ALL.json    plays all twelve on past draws 3095-4142 and adds them to toto/bet_scores.json
                                                      and agent/history_tickets.json. DRAWS-ALL.json holds the prize amounts (TOTO-SG-Data).

BEST are the ten that won most often there, best first: a win is 3 or more matches, and average matches settle a tie. Members can use
those ten in their own methods, and the list stays at ten: a new invention takes a place only when it wins more often than the one in it, never
on a tie (Jerry, 30 Dec 2026). The one that loses its place moves to REST and to KEPT, so members' methods that already use it go on getting
numbers. To add an invention: put its class last in invented.py, add its name to REST, run this, and follow what it says. Then update
site/names.js, the names and prompt files in supabase/functions, and the database's rules_ok, which only ever gains names. A random picker wins about 19.5 times, so the order is mostly luck. The agent's own pick uses none of them.
The slime mould plays a refined rule since 2 Jan 2027 (REFINED in invented.py): the first one gave the last draw's numbers again every time.
Draws 4143 to 4246 count as history for later draws, but nothing here scores them.
"""
import functools, importlib.util, json, os, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location('invented_rules', os.path.join(ROOT, 'toto', 'rsi', 'invented.py')); rules = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(rules)

BEST = ['chord', 'quantum_walk', 'riemann', 'time_mirror', 'parallel_worlds', 'frozen_magnet', 'slime_mould', 'children', 'sandpile', 'ball_diary']
REST = ['wind', 'magic_deck']                                                     # tested too, so the luck check counts every one
KEPT = []                                                                         # those of REST that once were in BEST: they still get numbers
START = 5                                                                         # draws a method sees before its first pick


def play(name, M):
    """{t: 12 numbers for draw t, best first, from draws 0 to t-1 only}, for every t from START to len(M), which is the next draw."""
    n = M.shape[1]; k = [c.__name__ for c in rules.ALL].index(name); m = rules.REFINED.get(name, rules.ALL[k])(n); tie = np.random.default_rng([49, k, n]); out = {}
    for t in range(len(M)+1):
        if t >= START: out[t] = [int(i)+1 for i in np.argsort(-(m.score()+tie.random(n)*1e-9), kind='stable')[:12]]
        if t < len(M): m.learn(np.flatnonzero(M[t]), 0)
    return out


@functools.lru_cache(4)
def _next(shape, data): return {k: play(k, np.frombuffer(data, np.int8).reshape(shape))[shape[0]] for k in BEST+KEPT}


def next_lists(M):
    """{method: 12 numbers, best first} of the ten, and of KEPT, for the draw after the last row of M. M: draws x balls, 1 where a ball was drawn."""
    return {k: list(t) for k, t in _next(M.shape, M.astype(np.int8).tobytes()).items()}


def main(amounts):
    import recipes as R
    from lists import BETS, CSV
    from money_score import NotPublished, prize, shares_from_draw, winning_shares
    from toto_agent import WARMUP, load
    ids, M = load(CSV); T = ids.index(4142)+1; rs = [r for r in R.rows() if r['draw'] <= 4142]; assert [r['draw'] for r in rs] == ids[:T]
    lists = {k: play(k, M[:T]) for k in BEST+REST}
    with open(amounts) as f: shares = {d['drawNumber']: shares_from_draw(d) for d in json.load(f)['draws']}
    with open(os.path.join(ROOT, 'toto', 'prize_shares.json')) as f:
        for d, s in json.load(f).items(): shares.setdefault(int(d), {}).update({int(g): x for g, x in s.items()})
    path = os.path.join(ROOT, 'toto', 'bet_scores.json')
    with open(path) as f: scores = json.load(f)
    matches, needs = {}, set()

    def amount(numbers, r):
        try: return prize(numbers, r['win'], r['extra'], shares.get(r['draw']))
        except NotPublished as e: needs.add((r['draw'], str(e)))

    for k, x in lists.items():
        played = [(x[t], rs[t]) for t in range(WARMUP, T)]; matches[k] = sum(len(set(l[:6]) & set(r['win'])) for l, r in played)/len(played)
        for b, size in BETS.items():
            won = [amount(l[:size], r) for l, r in played]; known = [v for v in won if v is not None]
            scores['bets'][b][k] = dict(wins=sum(v != 0 for v in won), prizes=sum(won) if len(known) == len(won) else None, waiting=len(won)-len(known), best=max(known), tops=sum(1 in winning_shares(l[:size], r['win'], r['extra']) for l, r in played))
    order = sorted(lists, key=lambda k: (-scores['bets']['6'][k]['wins'], k not in BEST, -matches[k]))
    for k in order: print(f"{k:16s} {scores['bets']['6'][k]['wins']} wins, {matches[k]:.3f} matches, prizes S${scores['bets']['6'][k]['prizes']}")
    print('amounts not known:', sorted(needs) or 'none')
    assert order == BEST+REST and set(KEPT) <= set(REST), f'set BEST = {order[:10]}, REST = {order[10:]} and KEPT = {[k for k in order[10:] if k in BEST+KEPT]}, then run this again'
    with open(path, 'w') as f: json.dump(scores, f, separators=(',', ':'))
    path = os.path.join(ROOT, 'agent', 'history_tickets.json')
    with open(path) as f: history = json.load(f)
    for t in range(WARMUP, T): history[str(ids[t])].update({k: sorted(lists[k][t][:6]) for k in BEST+KEPT})
    with open(path, 'w') as f: json.dump(history, f, separators=(',', ':'))


if __name__ == '__main__': main(sys.argv[1])
