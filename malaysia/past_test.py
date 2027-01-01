"""Tests members' new methods on past draws of all eight games, for the result on their card and for the top 3. test-methods.yml runs this within
a minute of a method being saved, and update.yml runs it too in case that start was missed.

    python malaysia/past_test.py             tests every method that has no result yet. Needs SUPABASE_URL and SUPABASE_SECRET_KEY; does nothing without them
    python malaysia/past_test.py --amounts   writes toto/past_amounts.json again: the prize amounts of the past test's TOTO draws

A TOTO method is tested on Singapore's TOTO and the three Malaysian Toto games (one with its own formula on Singapore's only), a 4D method on the four 4D games. The numbers come from the rule that
makes a member's live numbers (members.py), and every ingredient's pick for a past draw was made from earlier draws only.
The draws set aside in each game are never used. Only method settings are read, and the 八字 of members whose methods use it, never names or email addresses.

beats is the score: the share of random pickers, playing the same bet type on the same draws, that a method does better than; an equal number of wins counts half.
So bet types with more numbers have no advantage. A method enters the top 3 only if its share is higher than that of every method on this site with
the same bet type in the same game: the bars below, which the database compares it with (migration past_ranking).
"""
import datetime as dt, gzip, itertools, json, os, sys
from math import comb
from urllib.request import urlopen
import numpy as np
import members as M                                                # puts the 4D and TOTO folders on the path
import build_results as B, lotto
import replay as R4
from bets import SINGAPORE, TIERS, orders, chance as chance_4d, cost as cost_4d, prize as prize_4d
from checks import day_values
from games import FOUR, PRIZES_4D, TOTO, toto_prize
from member_methods import history as history_4d, member_number, uses_bazi
from money_score import NotPublished, prize, shares_from_draw
from recipes import rows
import database as DB
import member_formula
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); AMOUNTS = os.path.join(ROOT, 'toto', 'past_amounts.json')
SIDES = {'methods': ['toto', *TOTO], 'methods_4d': ['4d', *FOUR]}; BEST = 3
SOURCE = 'https://raw.githubusercontent.com/TheEverestLab/TOTO-SG-Data/HEAD/toto/draws-all.json'       # as in agent/update.py
SEALED = range(4143, 4247)                                          # Singapore TOTO's draws set aside; the other games' files have none


def load(*a):
    with open(os.path.join(ROOT, *a)) as f: return json.load(f)


def beats(n, luck, wins):
    """The share of random pickers, in %, that win less often in n draws than this; those that win as often count half. luck is their average."""
    p = luck/n; k = np.arange(n+1); logs = np.concatenate([[0], np.cumsum(np.log(np.arange(1, n+1)))])
    x = np.exp(logs[n]-logs[k]-logs[n-k]+k*np.log(p)+(n-k)*np.log1p(-p))
    return round(float(min(100, 100*(x[:wins].sum()+x[wins]/2))), 4)


def toto_luck(balls, bet): return sum(comb(6, k)*comb(balls-6, bet-k) for k in range(3, 7))/comb(balls, bet)


# ---------- the past draws of one game ----------
def past(game):
    """{draw: every ingredient's pick}, {draw: result}"""
    if game == 'toto':
        h = {int(k): v for k, v in load('agent', 'history_tickets.json').items()}; r = {x['draw']: dict(x, date=str(x['date'])) for x in rows() if x['draw'] in h}
    elif game == '4d': h = history_4d(); r = R4.read()
    else:
        with gzip.open(os.path.join(HERE, 'history', game+'.json.gz'), 'rt') as f: x = json.load(f)
        h = {int(d): {m: t for m, t in zip(x['methods'], v) if t} for d, v in x['draws'].items()}; r = B.read(game)
    assert not (game == 'toto' and set(h) & set(SEALED)) and (game not in {**FOUR, **TOTO} or max(h) <= {**FOUR, **TOTO}[game]['tested_to'])
    return h, r


def parts_of(game, draw, day, rules):
    """What members.ranked needs for this draw; the slow pieces only if the method uses them."""
    if game != 'toto': seed = [draw, TOTO[game]['seed']]; n = TOTO[game]['balls']
    else: seed = draw; n = 49
    M.streams.BALLS = n; count, lucky = day_values(day) if rules['check'] != 'none' else (0, None)
    return dict(ties=[int(i)+1 for i in np.argsort(-np.random.default_rng(seed).random(n))], count=count, lucky=lucky,
                elements={e: lotto.element_ticket.__wrapped__(e, day) for e in M.streams.CYCLE} if uses_bazi(rules) else {})


def paid(game, t, bet, r, amounts):
    """The bet's prize, or None if an amount it needs hasn't been collected."""
    if game == '4d': return prize_4d(t, bet, r, SINGAPORE)
    if game in FOUR: return prize_4d(t, bet, r, PRIZES_4D)
    if game != 'toto': return sum(toto_prize(game, c, r) for c in itertools.combinations(t, 6))
    try: return prize(t, r['win'], r['extra'], amounts.get(r['draw']))
    except NotPublished: return None


def matched(game, t, bet, r):
    """What the bet matched, for its card. TOTO: [its winning numbers, the additional number or None]. 4D: [[prize, the number drawn], ...]."""
    if game != '4d' and game not in FOUR:
        extra = r['extra'] if game == 'toto' else r['bonus']
        return [[int(x) for x in t if x in r['win']], int(extra) if extra in t else None]
    tiers = TIERS[:3] if bet == 'small' else TIERS
    return [[k, y] for k in tiers for y in ([r[k]] if isinstance(r[k], str) else r[k]) if y == t or bet in ('ibet', 'system') and y in orders(t)]


def test(game, rules, birth=None, data=None, amounts=None):
    """How the method would have done, or None if it never had numbers. birth is (pillars, luck), for bazi.WAYS only."""
    if rules.get('code') and game != 'toto': return None                 # a formula plays Singapore's TOTO only
    h, results = data or past(game); four = game == '4d' or game in FOUR; bet = rules['bet']; played, luck, spent, won = [], 0., 0, []
    made = rules.get('code') and dict(zip(h, member_formula.tickets(rules, [dict(draw=d, date=results[d]['date'], tickets=t, parts=parts_of(game, d, dt.date.fromisoformat(results[d]['date']), rules)) for d, t in h.items()], birth)))
    for d, tickets in h.items():
        r = results[d]; day = dt.date.fromisoformat(r['date'])
        t = made[d] if made else member_number(rules, tickets, d, day, birth) if four else M.ticket(rules, tickets, parts_of(game, d, day, rules), day, birth)
        if not t: continue
        played.append(d); spent += cost_4d(t, bet) if four else comb(bet, 6)*(1 if game == 'toto' else TOTO[game]['cost'])
        if four: luck += chance_4d(t, bet)
        elif len(set(t) & set(r['win'])) < 3: continue
        p = paid(game, t, bet, r, amounts or {})
        if p != 0: won.append([d, r['date'], t, p, matched(game, t, bet, r)])
    if not played: return None
    n = len(played); luck = round(luck, 1) if four else round(n*toto_luck(49 if game == 'toto' else TOTO[game]['balls'], bet), 1); wait = sum(w[3] is None for w in won)
    return dict(draws=n, first=results[played[0]]['date'], last=results[played[-1]]['date'], wins=len(won), luck=luck, beats=beats(n, luck, len(won)), spent=spent,
                won=None if wait else round(sum(w[3] for w in won), 2), waiting=wait, best=sorted(won, key=lambda w: (w[3] is None, -(w[3] or 0)))[:BEST])


# ---------- the bars ----------
def bars():
    """The best of the site's own methods in each game, for each bet type its past test covers. The top 3 uses a game's ordinary bet for the others."""
    out = []
    def add(game, bet, n, methods):                                   # methods: {name: (wins, luck)}
        s = {m: beats(n, round(l, 1), w) for m, (w, l) in methods.items()}; m = max(s, key=s.get)
        out.append(dict(game=game, bet=str(bet), method=m, wins=methods[m][0], luck=round(methods[m][1], 1), beats=s[m]))
    s = load('toto', 'bet_scores.json'); n = s['draws']
    for b, x in s['bets'].items():
        if b != 'roll': add('toto', b, n, {m: (v['wins'], n*toto_luck(49, int(b))) for m, v in x.items()})
    for g in ('4d', *FOUR):
        s = load('fourd', 'scores.json') if g == '4d' else load('malaysia', 'scores', g+'.json')
        for b, x in s['bets'].items(): add(g, b, s['draws'], {m: (v['wins'], v['expected']) for m, v in x.items()})
    for g in TOTO:
        s = load('malaysia', 'scores', g+'.json'); add(g, 6, s['draws'], {m: (v['wins'], s['expected']) for m, v in s['methods'].items()})
    return out


# ---------- the job ----------
def sync():
    DB.api('past_bars?on_conflict=game,bet', bars(), prefer='resolution=merge-duplicates')
    data, amounts, broken, tried = {}, {int(d): {int(g): x for g, x in s.items()} for d, s in load('toto', 'past_amounts.json').items()}, [], set()
    while True:                                                      # again until none is left, so a method saved meanwhile doesn't wait for the next run
        todo = [(t, m) for t in SIDES for m in DB.every(f'{t}?select=id,user_id,rules&retired_at=is.null&past=is.null&order=id') if (t, m['id']) not in tried]
        if not todo: break
        born = {}
        if any(uses_bazi(m['rules']) for _, m in todo):
            born = {p['id']: (tuple(p['bazi']), p['luck'] and tuple(p['luck'])) for p in DB.every('profiles?select=id,bazi,luck&bazi=not.is.null&order=id')}
        for t, m in todo:
            tried.add((t, m['id'])); out = {}
            for g in SIDES[t]:
                try:
                    if g not in data: data[g] = past(g)
                    x = test(g, m['rules'], born.get(m['user_id']), data[g], amounts)
                    if x: out[g] = x
                except Exception as e: print(f"{t} {m['id']}, {g} FAILED: {e!r}"); broken.append(g)      # the other games still count
            DB.api(f"{t}?id=eq.{m['id']}", dict(past=out, tested_at=dt.datetime.now(dt.timezone.utc).isoformat()), 'PATCH'); print(f"{t} {m['id']}: tested on {', '.join(out)}")
    if broken: sys.exit('failed: '+', '.join(broken))


def write_amounts():
    with urlopen(SOURCE, timeout=60) as f: known = {d['drawNumber']: shares_from_draw(d) for d in json.load(f)['draws']}
    for d, s in load('toto', 'prize_shares.json').items(): known.setdefault(int(d), {}).update({int(g): x for g, x in s.items()})
    with open(AMOUNTS, 'w') as f: json.dump({d: known[d] for d in sorted(past('toto')[0]) if known.get(d)}, f, separators=(',', ':'))


if __name__ == '__main__':
    if '--amounts' in sys.argv: sys.exit(write_amounts())
    if not os.environ.get('SUPABASE_URL') or not os.environ.get('SUPABASE_SECRET_KEY'): sys.exit(print('member accounts are not set up yet'))
    sync()
