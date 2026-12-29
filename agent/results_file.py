"""Writes site/results.json: recent TOTO and 4D results with their prize amounts, for members' bet tracker.

Runs after both updates. Prize amounts can come out later than the numbers, so every run asks again, and amounts already in the file
are kept if the source can't be read. No draw is ever dropped, because someone may have a bet on it.
Usage: python agent/results_file.py
"""
import csv, json, os
from recipes import ROOT, rows
from update import prize_shares

FROM = {'toto': 4195, '4d': 5500}                     # about half a year before the tracker opened, so earlier bets can be added
OUT = os.path.join(ROOT, 'site', 'results.json')


def build(old, shares):
    kept = {r['draw']: r['shares'] for r in old.get('toto', [])}
    toto = [dict(draw=r['draw'], date=str(r['date']), win=sorted(r['win']), extra=r['extra'],
                 shares={**kept.get(r['draw'], {}), **{str(g): x for g, x in sorted(shares.get(r['draw'], {}).items())}}) for r in rows() if r['draw'] >= FROM['toto']]
    with open(os.path.join(ROOT, 'fourd', 'results.csv')) as f:
        four = [dict(draw=int(r['draw']), date=r['date'], first=r['first'], second=r['second'], third=r['third'], starter=r['starter'].split(), consolation=r['consolation'].split())
                for r in csv.DictReader(f) if int(r['draw']) >= FROM['4d']]
    return {'toto': toto, '4d': four}


if __name__ == '__main__':
    old = {}
    if os.path.exists(OUT):
        with open(OUT) as f: old = json.load(f)
    new = build(old, prize_shares())
    if new != old:
        with open(OUT, 'w') as f: json.dump(new, f, separators=(',', ':'))
    print(f"{len(new['toto'])} TOTO and {len(new['4d'])} 4D results")
