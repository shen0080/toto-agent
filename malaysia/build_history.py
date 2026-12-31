"""Writes history/GAME.json.gz: every ingredient's pick on the draws of the past test, so past_test.py can try a member's method on them.
Never holds the draws set aside. Needs solar_activity.txt.

    python malaysia/build_history.py [GAME ...]     a few minutes; only needed again when a method is added or a rule changes
"""
import gzip, json, os, sys
import build_results as B, four, lotto
import extra
from games import FOUR, GAMES
HERE = os.path.dirname(os.path.abspath(__file__))


def history(game):
    """{draw: {method: its six numbers, or its 4D number}}"""
    if game in FOUR:
        g = four.Game(game, B.read(game)); T = extra.played({k: r for k, r in g.results.items() if k <= max(g.tested)}, g.picks, g.tested)
        return {d: {**{m: g.picks[d][m] for m in four.METHODS}, **{m: T[d][m] for m in extra.BEST+extra.SOLAR}} for d in g.tested}
    rec, T = lotto.Game(game, B.read(game)).played()
    return {d: {m: [int(x) for x in T[d][m]] for m in lotto.METHODS+lotto.BEST+lotto.KEPT if m in T[d]} for d in rec.draws}


if __name__ == '__main__':
    os.makedirs(os.path.join(HERE, 'history'), exist_ok=True)
    for game in sys.argv[1:] or GAMES:
        h = history(game); names = sorted({m for x in h.values() for m in x})
        with open(os.path.join(HERE, 'history', game+'.json.gz'), 'wb') as f:             # no time in the file, so the same picks always give the same bytes
            f.write(gzip.compress(json.dumps(dict(methods=names, draws={d: [x.get(m) for m in names] for d, x in h.items()}), separators=(',', ':')).encode(), mtime=0))
        print(game, len(h), 'draws', len(names), 'methods')
