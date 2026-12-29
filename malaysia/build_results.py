"""Made malaysia/results/*.csv once, on 29 December 2026. Kept as the record of how; the update adds new draws itself.

A past draw is kept only when two separate copies agree on every number. Besides the sources in sources.py it used:
  Jevalaggaan10/magnum-4d-analytics  data/magnum.csv, which really holds Sports Toto 4D results, not Magnum
  aleetreny/lotteries-of-the-world   web/data/d/my_sports_toto_*.tsv
  rouze-d/Malaysia-Lottery-Prediction   only as a third vote: it has copying mistakes
The two newest Toto draws, 26 and 27 December 2026, were confirmed with 4dlivetoday.com.

Usage: python malaysia/build_results.py FOLDER_WITH_CLONES
"""
import csv, glob, os, sys
import sources as S
from games import FOUR, GAMES
HERE = os.path.dirname(os.path.abspath(__file__))
START = dict(magnum='2003-02-08')                             # older Magnum results have gaps in one of the two copies
NEWEST = {'2026-12-26': dict(star=([17, 20, 23, 28, 38, 50], 24), power=([1, 6, 15, 19, 21, 53], None), supreme=([11, 18, 39, 44, 45, 46], None)),
          '2026-12-27': dict(star=([6, 18, 27, 40, 43, 46], 22), power=([23, 33, 35, 41, 44, 51], None), supreme=([2, 3, 15, 18, 21, 28], None))}


def main(root):
    at = lambda *p: open(os.path.join(root, *p)).read(); found = dict(official={}, fourdmoon={}, copy={}, archive={}, third={})
    for g in FOUR: S.merge(found['official'], S.official(at('deadboy18_malaysia-4d', 'data', g+'_draws.csv'), g))
    for f in sorted(glob.glob(os.path.join(root, '4dnova', 'public', 'data', 'past', '*.json'))): S.merge(found['fourdmoon'], S.fourdmoon(at(f)))
    rows = list(csv.reader(at('Jevalaggaan10_magnum-4d-analytics', 'data', 'magnum.csv').splitlines()))[1:]
    iso = lambda d: f'{d[:4]}-{d[4:6]}-{d[6:]}'
    found['copy']['sportstoto'] = {iso(r[1]): x for r in rows if len(r) > 24 for x in [S.four(iso(r[1]), r[2:5], r[5:15], r[15:25])] if x}
    # Before June 2011 the official copy has no Sports Toto consolation numbers. Where 4dmoon has no page either, its other 13 numbers confirm the draw.
    for r in csv.DictReader(at('deadboy18_malaysia-4d', 'data', 'sportstoto_draws.csv').splitlines()):
        x = found['copy']['sportstoto'].get(r['date']); part = S.four(r['date'], [r[f'prize_{i}'] for i in (1, 2, 3)], [r[f'special_{i}'] for i in range(1, 11)], x['consolation'] if x else [])
        if part and S.same(part, x): found['official']['sportstoto'].setdefault(r['date'], part)
    for g, n, old in (('star', 650, 'star_6-50'), ('power', 655, 'power_6-55'), ('supreme', 658, 'supreme_6-58')):
        table = [r for r in csv.reader(at('low_tsv', f'{n}.tsv').splitlines(), delimiter='\t')]
        found['archive'][g] = {r[0]: x for r in table for x in [S.toto(g, r[0], r[1].split(), r[2] if g == 'star' else None)] if x}
        if g != 'star': found['third'][g] = {iso(r[0]): x for r in list(csv.reader(at('rouze-d_Malaysia-Lottery-Prediction', old+'.csv').splitlines()))[1:] for x in [S.toto(g, iso(r[0]), r[1:7])] if x}
        for d, by in NEWEST.items(): found['archive'][g][d] = S.toto(g, d, *by[g])
    for g in GAMES:
        days = sorted(d for d in set().union(*(s.get(g, {}) for s in found.values())) if d >= START.get(g, '0'))
        good = {S.key(d): x[0] for d in days for x in [S.agreed(found, g, d)] if x}
        write(g, good); print(g, len(good), min(good), max(good), 'left out:', len(days)-len(good))


def write(game, results, folder=os.path.join(HERE, 'results')):
    with open(os.path.join(folder, game+'.csv'), 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(['date', 'first', 'second', 'third', 'starter', 'consolation'] if game in FOUR else ['date', 'win', 'bonus', 'jackpot', 'jackpot2'])
        for _, r in sorted(results.items()): w.writerow([r['date'], r['first'], r['second'], r['third'], ' '.join(r['starter']), ' '.join(r['consolation'])] if game in FOUR else [r['date'], ' '.join(map(str, r['win'])), r['bonus'], r['jackpot'], r['jackpot2']])


def read(game, folder=os.path.join(HERE, 'results')):
    with open(os.path.join(folder, game+'.csv')) as f: rows = list(csv.DictReader(f))
    num = lambda x: float(x) if x else None
    if game in FOUR: return {S.key(r['date']): dict(r, starter=r['starter'].split(), consolation=r['consolation'].split()) for r in rows}
    return {S.key(r['date']): dict(date=r['date'], win=[int(x) for x in r['win'].split()], bonus=int(r['bonus']) if r['bonus'] else None, jackpot=num(r['jackpot']), jackpot2=num(r['jackpot2'])) for r in rows}


if __name__ == '__main__': main(sys.argv[1])
