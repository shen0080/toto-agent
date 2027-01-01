"""What members' methods may know in the browser, written after a result is added to toto/toto_results_clean.csv:

site/past-draws.json    every 6/49 TOTO draw as [draw, date, six numbers, additional], and the prize amounts of the past test
site/past-methods.json  for each draw of the past test, the picks of the site's own methods (history_tickets.json), the He Tu numbers of each element
                        for members' own 八字, the date values of the divination checks, and the 49 balls in the order that settles ties. Each number is one letter: its code less 35. Only needed again
                        when a method is added (build_history.py)."""
import json, os
import numpy as np
from bazi import element_ticket
from checks import day_values
from recipes import ROOT, rows
from streams import CYCLE


def save(name, x):
    with open(os.path.join(ROOT, 'site', name), 'w') as f: json.dump(x, f, separators=(',', ':'))


def write(methods=False):
    with open(os.path.join(ROOT, 'toto', 'past_amounts.json')) as f: amounts = json.load(f)
    save('past-draws.json', dict(rows=[[r['draw'], str(r['date']), r['win'], r['extra']] for r in rows()], amounts=amounts))
    if not methods: return
    with open(os.path.join(ROOT, 'agent', 'history_tickets.json')) as f: past = {int(d): t for d, t in json.load(f).items()}
    names = sorted({k for t in past.values() for k in t}); day = {r['draw']: r['date'] for r in rows()}; pack = lambda t: ''.join(chr(int(n)+35) for n in t) if t else ' '*6
    save('past-methods.json', dict(names=names, elements=list(CYCLE), draws={d: [''.join(pack(t.get(k)) for k in names)+''.join(pack(element_ticket(e, day[d])) for e in CYCLE), *day_values(day[d]), ''.join(chr(int(i)+36) for i in np.argsort(-np.random.default_rng(d).random(49)))] for d, t in past.items()}))


if __name__ == '__main__': write(methods=True)
