"""The after-draw update for the six Malaysian games. Safe to run as often as you like; it only acts when there is something new.

1. Fetch new results. A draw is used only when two separate sources agree on every number.
2. Score every pick saved before the draw: the prize minus the cost, in RM.
3. Learn, and save the picks for the next draw before it happens.
4. Write site/my/GAME.json for the website.
Each game also trains every hour (agent/train.py). The workflow copies what it found to training-GAME.json, or training-4d-GAME.json; without it the update goes on.
Each game has its own agent, record and revisions. One that fails doesn't stop the others.

Usage: python malaysia/run.py            (needs network)
       python malaysia/run.py --offline  (no new results)
       python malaysia/run.py --test     (the past test again, writes scores/; takes a few minutes. For the 4D games, run fourd/extra.py after it)
"""
import datetime as dt, json, os, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor
import build_results as B, sources as S
from games import FIRST_LIVE, FOUR, GAMES, TOTO
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SGT = dt.timezone(dt.timedelta(hours=8))                       # Malaysia keeps the same time as Singapore
SOLAR = 'https://kp.gfz.de/app/files/Kp_ap_Ap_SN_F107_since_1932.txt'
at = lambda *p: os.path.join(HERE, *p)


def load(path):
    with open(path) as f: return json.load(f)


def save(path, x):
    with open(path+'.new', 'w') as f: json.dump(x, f, indent=1, ensure_ascii=False)
    os.replace(path+'.new', path)


def closes(day): return dt.datetime(day.year, day.month, day.day, 18, 30, tzinfo=SGT)      # half an hour before the 7pm draw


def next_day(last, now, special):
    """The next draw: Wednesdays, Saturdays and Sundays, and the special Tuesdays. One that never got a result is given up after 3 days."""
    draws = lambda d: d.weekday() in (2, 5, 6) or str(d) in special; today = now.date()
    if draws(today) and today > last and now.hour >= 16 and now < closes(today): return today      # don't miss today's draw while an older result is still being checked
    d = max(last, today-dt.timedelta(days=3))
    while True:
        d += dt.timedelta(days=1)
        if draws(d): return d


def new_draws(found, game, known, now):
    """(new draws in order, past draws that two sources now agree on and were missing). New draws stop at one that isn't agreed yet."""
    days = sorted({d for s in found.values() for d in s.get(game, {})}); last = max(known); fresh, late = [], []
    for d in days:
        k = S.key(d)
        if k in known or k <= last and (now.date()-dt.date.fromisoformat(d)).days > 400: continue
        x = S.agreed(found, game, d)
        if k <= last:
            if x: late.append((k, *x))
        elif x: fresh.append((k, *x))
        else: print(f'{game} {d}: waiting for two sources to agree'); break
    return fresh, late


def training(game):
    """What the hourly training of this game has saved, or None."""
    from update import training as saved
    return saved(os.path.join(ROOT, f"training-{'4d-' if game in FOUR else ''}{game}.json"))


def training_data(game):
    from update import training_data as short
    return short(training(game), .4 if game in FOUR else 36/TOTO[game]['balls'])


def site_data(game, E, state, results, now):
    last = max(results); picks = lambda k: load(at('picks', game, f'{k}.json')); four = game in FOUR; live, history = {}, []
    done = [r for r in state['results'] if r['counted']]
    for r in done:
        for b in (E.BET_NAMES if four else ['one']):
            won, spent = (r['prizes'][b], r['costs'][b]) if four else (r['prizes'], dict.fromkeys(r['prizes'], r['cost']))
            for k, v in won.items():
                a = live.setdefault(b, {}).setdefault(k, dict(draws=0, wins=0, spent=0, prizes=0)); a['draws'] += 1; a['wins'] += v > 0; a['spent'] += spent[k]; a['prizes'] += v
    for r in state['results'][:-31:-1]:
        x = dict(date=r['date'], sources=r['sources'], counted=r['counted'], notes=r['notes'], result=results[r['draw']], draw=r['draw'])
        if r['counted']:
            won = lambda m: {k: v for k, v in m.items() if v}
            x.update(version=r['version'], agent=picks(r['draw'])['tickets']['agent'], picks=len(r['prizes']['big'] if four else r['prizes']))
            x.update(dict(bets={b: dict(prize=r['prizes'][b]['agent'], cost=r['costs'][b]['agent'], winners=won(r['prizes'][b])) for b in E.BET_NAMES}) if four else dict(prize=r['prizes']['agent'], winners=won(r['prizes'])))
        history.append(x)
    files = [int(f[:-5]) for f in os.listdir(at('picks', game)) if f.endswith('.json')] if os.path.isdir(at('picks', game)) else []
    nxt = picks(max(files)) if files and max(files) > last else None
    if nxt and four: nxt = E.with_extra(at('picks', game), nxt); nxt.update(E.Game.extra(game, nxt))
    elif nxt: nxt.update(E.Game.extra(game, nxt['draw']), any_win=E.any_win(game, nxt['tickets'].values()))
    who = lambda c: {**c, 'recipe': E.describe(c['recipe'])}; bar = lambda c: 20*c['id']*(c['id']+1)
    return dict(game=game, updated=now.isoformat(timespec='seconds'), last_draw=last, last=results[last], next=nxt, replay=E.tested_for_site(load(at('scores', game+'.json'))),
                training=training_data(game), live={b: live.get(b, {}) for b in E.BET_NAMES} if four else live.get('one', {}), history=history, winners=E.winners(done, lambda k: picks(k)['tickets'], results, game), champion=who(state['champion']), challengers=[{**who(c), 'needed': bar(c)} for c in state['challengers']])


def update_game(game, found, now, special):
    E = __import__('four' if game in FOUR else 'lotto')
    path = at('state', game+'.json'); new = not os.path.exists(path); state = E.fresh() if new else load(path)
    known = B.read(game); fresh, late = new_draws(found, game, known, now)
    for r in state['results']:                                                   # a later run may confirm a draw with one more source
        r['sources'] = max(r['sources'], sum(S.same(s[game][r['date']], known[r['draw']]) for s in found.values() if r['date'] in s.get(game, {})))
    before = max(known); known.update({k: x for k, x, _ in fresh+late}); day = next_day(dt.date.fromisoformat(known[max(known)]['date']), now, special); key = S.key(str(day))
    pick = at('picks', game, f'{key}.json'); due = not os.path.exists(pick) and now < closes(day) and key >= FIRST_LIVE
    from update import early
    with early(at('results', game+'.csv'), lambda: (fresh or late) and B.write(game, known, at('results'))):
        if fresh or late or due or new:
            G = E.Game(game, known)
            if new: G.learn(state, before)
            for k, x, n in fresh:
                f = at('picks', game, f'{k}.json'); res = E.score_draw(game, state, load(f) if os.path.exists(f) else None, k, x, n)
                if res['counted']: state['learned'] += 1; res['notes'] = G.learn(state, k)+E.try_formula(state, k, training(game))
                else: res['notes'] = ['No pick was saved before this draw, so it was not scored.']
                print(f"{game} {k}: {'scored' if res['counted'] else 'not scored'}")
            if due:
                T = G.tickets(state, key, day); os.makedirs(os.path.dirname(pick), exist_ok=True)
                if dt.datetime.now(SGT) < closes(day) or now < closes(day) and '--offline' in sys.argv:            # the methods take a minute, and the draw may have closed meanwhile
                    save(pick, dict(game=game, draw=key, date=str(day), locked_at=now.isoformat(timespec='seconds'), version=f"{state['champion']['version']}.{state['learned']}", tickets=T)); print(f"{game}: saved picks for {day}, agent {T['agent']}")
        if game in FOUR and os.path.exists(pick) and now < closes(day) and E.lacks_extra(at('picks', game), load(pick)): E.add_extra(at('picks', game), load(pick), known, now)      # saved before the newest methods were added
        data = site_data(game, E, state, known, now)                                 # everything else is worked out before it is written
    save(path, state); site = os.path.join(ROOT, 'site', 'my', game+'.json')
    if not os.path.exists(site) or {**load(site), 'updated': 0} != json.loads(json.dumps({**data, 'updated': 0})): save(site, data)


def test_game(game):
    E = __import__('four' if game in FOUR else 'lotto'); save(at('scores', game+'.json'), E.Game(game, B.read(game)).test())


def solar():
    """The sunspot file for the solar methods. agent/update.py may have fetched it already in the same run."""
    path = os.path.join(ROOT, 'solar_activity.txt')
    if os.path.exists(path): return
    try:
        with urllib.request.urlopen(urllib.request.Request(SOLAR, headers={'User-Agent': 'toto-agent'}), timeout=60) as r: text = r.read().decode()
        with open(path, 'w') as f: f.write(text)
    except Exception as e: print(f'no solar readings this time: {e!r}')


def main():
    now = dt.datetime.now(SGT); offline = '--offline' in sys.argv; found = {} if offline else S.fetch(now.date()); solar()
    if not offline and sum(bool(s) for s in found.values()) < 2: print('fewer than two results sources could be read, so no new results this time')
    path = at('special.json'); special = load(path); more = [] if offline else S.special_days()
    if set(more)-set(special): special = sorted({*special, *more}); save(path, special)
    failed = []
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as pool:
        jobs = {g: pool.submit(test_game, g) if '--test' in sys.argv else pool.submit(update_game, g, found, now, special) for g in GAMES}
        for g, j in jobs.items():
            try: j.result()
            except BaseException as e: print(f'{g} FAILED: {e!r}'); failed.append(g)
    if failed: sys.exit('failed: '+', '.join(failed))


if __name__ == '__main__': main()
