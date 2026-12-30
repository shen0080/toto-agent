"""Every method and bet type on past draws 3095-4142, each list made from earlier draws only. Writes toto/bet_scores.json.
Needs solar_activity.txt, and the prize amounts: python3 agent/past_bets.py DRAWS-ALL.json (TOTO-SG-Data).
Draws 4143-4246 stay reserved for the final check. toto/prize_shares.json adds amounts the source doesn't have:
until those are in, a bet that won one of the top four groups has no money total, and the draws it needs are listed.
best is the most money a method won on one draw, and tops how often it won the top prize: one such draw decides a total."""
import json, os, subprocess, sys, tempfile
import recipes as R
from lists import BETS, CSV, with_votes
from money_score import NotPublished, cost, prize, shares_from_draw, winning_shares
from toto_agent import WARMUP, load, replay_ranked


def past_lists():
    """(the draws, {method: 12 numbers} before each of them), from earlier draws only."""
    rs = [r for r in R.rows() if r['draw'] <= 4142]
    stat = replay_ranked(load(CSV)[1][:len(rs)]); rs = rs[WARMUP:]
    with tempfile.TemporaryDirectory() as t:
        f = os.path.join(t, 'x.json'); subprocess.run([sys.executable, os.path.join(R.ROOT, 'agent', 'sky_tickets.py'), 'past', f], check=True)
        with open(f) as g: sky = json.load(g)
    lists = [{**with_votes(s, r['date']), **sky[str(r['draw'])]} for s, r in zip(stat, rs)]
    rec = R.Record({r['draw']: {k: t[:6] for k, t in x.items()} for r, x in zip(rs, lists)}, {r['draw']: r for r in rs})
    w = R.weights(R.FIRST, rec.hits, rec.there)
    for i, (r, x) in enumerate(zip(rs, lists)): x['agent'] = R.make_ranked(R.FIRST, w[i], rec.X[i], r['draw'], r['date'])
    return rs, lists


def amounts(path):
    """{draw: {group: S$ for each winning share}}. path: draws-all.json."""
    with open(path) as f: shares = {d['drawNumber']: shares_from_draw(d) for d in json.load(f)['draws']}
    with open(os.path.join(R.ROOT, 'toto', 'prize_shares.json')) as f:
        for d, s in json.load(f).items(): shares.setdefault(int(d), {}).update({int(g): x for g, x in s.items()})
    return shares


def main():
    rs, lists = past_lists(); shares = amounts(sys.argv[1])
    bets, needs = {}, set()
    for b, size in BETS.items():
        bets[b] = {}
        for k in lists[0]:
            wins = money = waiting = best = tops = 0
            for r, x in zip(rs, lists):
                try: m = prize(x[k][:size], r['win'], r['extra'], shares.get(r['draw']))
                except NotPublished: wins += 1; waiting += 1; needs.add(r['draw'])
                else: wins += m > 0; money += m; best = max(best, m)
                tops += 1 in winning_shares(x[k][:size], r['win'], r['extra'])
            bets[b][k] = dict(wins=wins, prizes=None if waiting else money, waiting=waiting, best=best, tops=tops)
    with open(os.path.join(R.ROOT, 'toto', 'bet_scores.json'), 'w') as f:
        json.dump(dict(draws=len(rs), first=rs[0]['draw'], last=rs[-1]['draw'], bets=bets, needs_amounts_for=sorted(needs)), f, separators=(',', ':'))
    print(len(rs), 'draws;', len(needs), 'still need prize amounts')


if __name__ == '__main__': main()
