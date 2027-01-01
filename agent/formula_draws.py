"""Writes site/past-draws.json, what members' own formulas may know: every 6/49 TOTO draw as [draw, date, six numbers, additional], and the prize amounts
of the past test. Run it after a result is added to toto/toto_results_clean.csv."""
import json, os
from recipes import ROOT, rows


def write(path=os.path.join(ROOT, 'site', 'past-draws.json')):
    with open(os.path.join(ROOT, 'toto', 'past_amounts.json')) as f: amounts = json.load(f)
    with open(path, 'w') as f: json.dump(dict(rows=[[r['draw'], str(r['date']), r['win'], r['extra']] for r in rows()], amounts=amounts), f, separators=(',', ':'))


if __name__ == '__main__': write()
