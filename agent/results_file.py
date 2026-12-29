"""Writes site/results.json (Singapore) and site/my/results.json (Malaysia): recent results with their prize amounts, for members' bet tracker.

Runs after all updates. Prize amounts can come out later than the numbers, so every run asks again, and amounts already in the file
are kept if the source can't be read. No draw is ever dropped, because someone may have a bet on it.
Usage: python agent/results_file.py
"""
import csv, json, os
from recipes import ROOT, rows
from update import prize_shares

FROM = {'toto': 4195, '4d': 5500}                     # about half a year before the tracker opened, so earlier bets can be added
OUT = os.path.join(ROOT, 'site', 'results.json')
ABROAD = os.path.join(ROOT, 'site', 'my', 'results.json')
FROM_ABROAD = '2026-07-01'


def abroad():
    """The six Malaysian games. A draw's number is its date, and the jackpots are the published ones in RM. special: draw days that aren't a Wednesday, Saturday or Sunday."""
    here = os.path.join(ROOT, 'malaysia'); out = {}
    for g in ('magnum', 'sportstoto', 'damacai', 'star', 'power', 'supreme'):
        with open(os.path.join(here, 'results', g+'.csv')) as f: new = [r for r in csv.DictReader(f) if r['date'] >= FROM_ABROAD]
        num = lambda x: float(x) if x else None
        out[g] = [dict(draw=int(r['date'].replace('-', '')), date=r['date'], **(dict(win=[int(x) for x in r['win'].split()], bonus=int(r['bonus']) if r['bonus'] else None, jackpot=num(r['jackpot']), jackpot2=num(r['jackpot2'])) if 'win' in r
                       else dict(first=r['first'], second=r['second'], third=r['third'], starter=r['starter'].split(), consolation=r['consolation'].split()))) for r in new]
    with open(os.path.join(here, 'special.json')) as f: return dict(out, special=json.load(f))


def build(old, shares):
    kept = {r['draw']: r['shares'] for r in old.get('toto', [])}
    toto = [dict(draw=r['draw'], date=str(r['date']), win=sorted(r['win']), extra=r['extra'],
                 shares={**kept.get(r['draw'], {}), **{str(g): x for g, x in sorted(shares.get(r['draw'], {}).items())}}) for r in rows() if r['draw'] >= FROM['toto']]
    with open(os.path.join(ROOT, 'fourd', 'results.csv')) as f:
        four = [dict(draw=int(r['draw']), date=r['date'], first=r['first'], second=r['second'], third=r['third'], starter=r['starter'].split(), consolation=r['consolation'].split())
                for r in csv.DictReader(f) if int(r['draw']) >= FROM['4d']]
    return {'toto': toto, '4d': four}


def write(path, new):
    text = json.dumps(new, separators=(',', ':'))
    if os.path.exists(path):
        with open(path) as f:
            if f.read() == text: return
    with open(path, 'w') as f: f.write(text)


if __name__ == '__main__':
    old = {}
    if os.path.exists(OUT):
        with open(OUT) as f: old = json.load(f)
    write(ABROAD, abroad())
    new = build(old, prize_shares()); write(OUT, new)
    print(f"{len(new['toto'])} TOTO and {len(new['4d'])} 4D results")
