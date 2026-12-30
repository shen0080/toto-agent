"""The winning numbers shown on every game's Winning picks page: saved picks that won a prize in a real draw.

Only picks saved before the draw are here, never the test on past draws or the training. The random rival is left out, because
it is luck's stand-in and not a method. Used by agent/update.py, fourd/update.py and malaysia/run.py; site/winners.js shows it.
"""
RECENT, BIGGEST = 30, 10             # draws kept in full, and the biggest prizes of each bet type kept however old they are
RIVAL = 'random_rival'


def showcase(draws):
    """draws, oldest first: dict(draw, date, result, bets={bet type: {method: prize}}, luck={bet type: {method: chance of a prize}}, tickets={method: numbers}).
    A prize is 0 for a miss, and None for a win whose amount isn't published yet.

    Gives totals={bet type: dict(draws, picks, luck, wins, paid, waiting)} over every draw, with 'any' for picks that won with at least one
    bet type, and draws=[...] newest first, each with the picks that won."""
    totals, out = {}, []
    for d in draws:
        won = {}
        for b, m in d['bets'].items():
            t = totals.setdefault(b, dict(draws=0, picks=0, luck=0, wins=0, paid=0, waiting=0)); t['draws'] += 1
            for k, v in m.items():
                if k == RIVAL: continue
                t['picks'] += 1; t['luck'] += d['luck'][b][k]
                if v == 0: continue
                t['wins'] += 1; t['paid'] += v or 0; t['waiting'] += v is None; won.setdefault(k, {})[b] = v
        out.append(dict(draw=d['draw'], date=d['date'], result=d['result'], picks=[dict(method=k, numbers=d['tickets'][k], prizes=p) for k, p in won.items()]))
    top = {(d['draw'], p['method']) for b in totals for _, d, p in sorted(((p['prizes'][b] or 0, d, p) for d in out for p in d['picks'] if b in p['prizes']), key=lambda x: -x[0])[:BIGGEST]}
    recent = {d['draw'] for d in out[-RECENT:]}
    for d in out: d['picks'] = [p for p in d['picks'] if d['draw'] in recent or (d['draw'], p['method']) in top]
    for t in totals.values(): t['luck'] = round(t['luck'], 2)
    return dict(totals=totals, draws=[d for d in reversed(out) if d['picks']])
