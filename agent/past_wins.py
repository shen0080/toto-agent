"""The prize-winning picks of the test on past draws, for the second part of the Winning picks pages. Writes site/past/GAME.json: for each bet type
and method, how many bets won, the money after costs and the TOP biggest wins. Only the draws of the past test: the ones set aside are never touched.
Every method's wins and prizes must equal the published scores, or nothing is written.

    python3 agent/past_wins.py GAME DRAWS-ALL.json     GAME: toto, 4d, magnum, sportstoto, damacai, star, power or supreme. DRAWS-ALL.json (TOTO-SG-Data)
                                                       is for toto only. Needs solar_activity.txt. A few minutes. Run it again when a method is added.
"""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); TOP = 5


def load(*a):
    with open(os.path.join(ROOT, *a)) as f: return json.load(f)


def table(plays, published, spent):
    """plays: {method: [(prize or None, what the page shows of the pick)]}, misses included. published: the scores to agree with. spent(method): what its bets cost."""
    out = {}
    for m, x in plays.items():
        wins = [(v, w) for v, w in x if v != 0]; waiting = any(v is None for v, _ in wins); total = None if waiting else sum(v for v, _ in wins); p = published[m]
        assert len(wins) == p['wins'] and (total is None) == (p['prizes'] is None) and (waiting or abs(total-p['prizes']) < .01), (m, len(wins), total, p)
        wins.sort(key=lambda x: (x[0] is None, -(x[0] or 0)))                    # an amount that isn't known goes last
        out[m] = dict(wins=len(wins), net=None if waiting else round(total-spent(m), 2), top=[[*w[:2], v, *w[2:]] for v, w in wins[:TOP]])
    return out


def write(name, first, last, draws, bets, results=None):
    os.makedirs(os.path.join(ROOT, 'site', 'past'), exist_ok=True)
    with open(os.path.join(ROOT, 'site', 'past', name+'.json'), 'w') as f: json.dump(dict(draws=draws, first_date=first, last_date=last, bets=bets, results=results), f, separators=(',', ':'))
    print(name, {b: sum(x['wins'] for x in m.values()) for b, m in bets.items()})


def toto(amounts_file):
    from invented_picks import BEST, REST, play
    from lists import BETS, CSV
    from money_score import NotPublished, cost, prize
    from past_bets import amounts, past_lists
    from toto_agent import WARMUP, load as load_draws
    rs, lists = past_lists(); shares = amounts(amounts_file); M = load_draws(CSV)[1][:WARMUP+len(rs)]; scores = load('toto', 'bet_scores.json'); assert scores['draws'] == len(rs)
    for k in BEST+REST:
        own = play(k, M)
        for i, x in enumerate(lists): x[k] = own[WARMUP+i]
    def amount(t, r):
        try: return prize(t, r['win'], r['extra'], shares.get(r['draw']))
        except NotPublished: return None
    bets = {b: table({k: [(amount(x[k][:n], r), (r['draw'], str(r['date']), sorted(int(v) for v in x[k][:n]))) for r, x in zip(rs, lists)] for k in lists[0]}, scores['bets'][b], lambda m: len(rs)*cost(list(range(1, n+1)))) for b, n in BETS.items()}
    used = {t[0] for m in bets.values() for x in m.values() for t in x['top']}
    write('toto', str(rs[0]['date']), str(rs[-1]['date']), len(rs), bets, {r['draw']: [[int(v) for v in r['win']], int(r['extra'])] for r in rs if r['draw'] in used})


def four_d(game):
    sys.path[:0] = [os.path.join(ROOT, 'malaysia'), os.path.join(ROOT, 'fourd')]
    import agent as A, build_results as B, extra, replay as R
    from bets import BETS, SINGAPORE, TIERS, cost, orders, prize
    from games import PRIZES_4D
    if game == '4d': results = R.read(); picks = R.walk(results)[0]; draws = R.tested(picks); prizes = SINGAPORE; scores = load('fourd', 'scores.json')
    else:
        import four
        g = four.Game(game, B.read(game)); results, picks, draws, prizes, scores = g.results, g.picks, g.tested, PRIZES_4D, load('malaysia', 'scores', game+'.json')
    T = extra.played({k: r for k, r in results.items() if k <= max(draws)}, picks, draws)
    for d, a in zip(draws, A.pick_all(A.FIRST, A.Record(draws, picks, results))): T[d] = {**picks[d], **{m: x for m, x in T[d].items() if '+' not in m}, 'agent': a}
    def matched(x, r, exact): return [[t, y] for t in TIERS for y in ([r[t]] if isinstance(r[t], str) else r[t]) if y == x or not exact and y in orders(x)]
    bets = {}
    for b in BETS:
        plays = {m: [(prize(T[d][m], b, results[d], prizes), (d, results[d]['date'], T[d][m])) for d in draws] for m in scores['bets'][b]}
        bets[b] = table(plays, scores['bets'][b], lambda m: sum(cost(T[d][m], b) for d in draws))
        for x in bets[b].values():
            for t in x['top']: t.append([y for y in matched(t[3], results[t[0]], b in ('big', 'small')) if b != 'small' or y[0] in TIERS[:3]])
    write(game, results[draws[0]]['date'], results[draws[-1]]['date'], len(draws), bets)


def malaysian_toto(game):
    sys.path.insert(0, os.path.join(ROOT, 'malaysia'))
    import lotto, build_results as B
    from games import TOTO, toto_prize
    g = lotto.Game(game, B.read(game)); rec, T = g.played(); scores = load('malaysia', 'scores', game+'.json'); r = g.results
    bets = {'6': table({m: [(toto_prize(game, T[d][m], r[d]), (d, r[d]['date'], sorted(int(v) for v in T[d][m]))) for d in rec.draws] for m in scores['methods']}, scores['methods'], lambda m: len(rec.draws)*TOTO[game]['cost'])}
    used = {t[0] for x in bets['6'].values() for t in x['top']}
    write(game, r[rec.draws[0]]['date'], r[rec.draws[-1]]['date'], len(rec.draws), bets, {d: [r[d]['win'], r[d]['bonus']] for d in rec.draws if d in used})


if __name__ == '__main__':
    game = sys.argv[1]
    if game == 'toto': toto(sys.argv[2])
    elif game in ('star', 'power', 'supreme'): malaysian_toto(game)
    else: four_d(game)
