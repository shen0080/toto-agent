"""The after-draw update. Safe to run as often as you like; it only acts when there is something new.

1. Fetch new results from two public sources and stop if they disagree.
2. Score every ticket saved before the draw: a win is 3 or more matches, and the score in S$ is the prize minus the S$1 bet.
3. Learn: update the methods' weights, try new recipes, promote one only if it has earned it.
4. Save the tickets for the next draw, before it happens.
5. Write site/data.json for the website.

Usage: python3 agent/update.py            (needs network)
       python3 agent/update.py --offline  (no new results; rebuild the website data only)
"""
import csv, datetime as dt, glob, json, math, os, subprocess, sys, tempfile, urllib.request
import numpy as np
import formula_draws
import recipes as R
from invented_picks import BEST, REST, next_lists
from lists import BETS, ranked_lists, rival
from methods import browser_parts
from money_score import NotPublished, cost, prize, score as money, shares_from_draw
from recipes import META, METHODS, P_WIN, ROOT, SKY, STAT, Record, rows
from toto_agent import load as load_draws
import upcoming
from winners import showcase
from checks import cast
from streams import TRIGRAMS, hexagram

p = lambda *a: os.path.join(ROOT, *a)
SGT = dt.timezone(dt.timedelta(hours=8))
SOURCES = dict(a='https://raw.githubusercontent.com/TheEverestLab/TOTO-SG-Data/HEAD/toto/draws-all.json',
               b='https://raw.githubusercontent.com/playingmeow/SingaporePools/HEAD/toto_prizes.csv',
               c='https://4dlivetoday.com/api/v1/games/sg_toto?limit=30',
               d='https://raw.githubusercontent.com/darrentan90/hobeh-draws/HEAD/latest.json',
               solar='https://kp.gfz.de/app/files/Kp_ap_Ap_SN_F107_since_1932.txt')
CSV = p('toto', 'toto_results_clean.csv')
MAX_CHALLENGERS = 5
MAX_FORMULAS = 5                    # own formulas on trial at the same time, one new one after each draw
FORMULA_TRIAL = 26                  # draws, about three months, before a formula that is behind can be replaced
score = lambda t, win: 1 if len(set(t) & set(win)) >= 3 else -1


def load(path):
    with open(path) as f: return json.load(f)


def save(path, x):
    with open(path, 'w') as f: json.dump(x, f, indent=1, ensure_ascii=False)


# ---------- 1. results ----------
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'toto-agent'}), timeout=60) as r: return r.read().decode()


def parse_a(text):
    return {d['drawNumber']: (d['drawDate'][:10], sorted(d['winningNumbers']), d['additionalNumber'])
            for d in json.loads(text)['draws'] if d.get('resultsStatus', 'final') in ('final', 'partial') and len(d['winningNumbers']) == 6 and d.get('additionalNumber')}      # partial: the numbers are out and the prize amounts aren't


def parse_b(text):
    out = {}
    for r in csv.DictReader(text.splitlines()):
        if r['number'] == 'NaN' or r['date'].startswith('0001'): continue
        n = [int(x.strip(" '[]")) for x in r['number'].split(',')]
        out[int(r['draw_number'])] = (r['date'].replace('/', '-'), sorted(n[:6]), n[6])
    return out


def parse_c(text):
    """4dlivetoday.com (CC BY 4.0, credited on the site) also follows special draws on other days. All of its 30 draws up to 4247 were right."""
    return {int(r['draw_no']): (r['date'], sorted(map(int, r['numbers'])), int(r['bonus'][0])) for r in json.loads(text)['data']['results'] if len(r['numbers']) == 6 and len(r['bonus']) == 1}


def parse_d(text):
    """hobeh-draws, credited on the site. All of its 115 draws up to 4247 were right."""
    return {d['draw_no']: (d['draw_date'], sorted(d['numbers']), d['additional']) for d in json.loads(text)['toto'] if len(d['numbers']) == 6 and d.get('additional')}


def fetch():
    found = []
    for k, parse in (('a', parse_a), ('b', parse_b), ('c', parse_c), ('d', parse_d)):
        try: found.append(parse(get(SOURCES[k])))
        except Exception as e: print(f'source {k} failed: {e!r}')
    if not found: sys.exit('no results source could be read')
    return found


def prize_shares():
    """{draw: {group: S$ for each winning share}}. toto/prize_shares.json wins, for draws where the source is wrong."""
    try: out = {d['drawNumber']: shares_from_draw(d) for d in json.loads(get(SOURCES['a']))['draws']}
    except Exception as e: out = {}; print(f'no prize amounts this time: {e!r}')
    for d, s in load(p('toto', 'prize_shares.json')).items(): out.setdefault(int(d), {}).update({int(g): x for g, x in s.items()})
    return out


def new_results(found, known):
    """Consecutive new draws. Stops with an error if the sources disagree with each other or with a saved result."""
    last = max(known)
    for n in sorted(set().union(*found)):
        if n <= last-10: continue
        seen = [f[n] for f in found if n in f]+([known[n]] if n in known else [])
        if any(s != seen[0] for s in seen): sys.exit(f'draw {n}: results disagree: {seen}')
        d, w, x = seen[0]
        if len(set(w+[x])) != 7 or not all(1 <= v <= 49 for v in w+[x]): sys.exit(f'draw {n}: not a valid result: {seen[0]}')
    out, n = [], last+1
    while any(n in f for f in found):
        out.append((n, *next(f[n] for f in found if n in f), sum(n in f for f in found))); n += 1
    return out


def next_draw(last_draw, last_date, overrides):
    """Draws are on Mondays and Thursdays at 6:30pm. Special draws are in schedule.json (upcoming.py)."""
    n = last_draw+1
    if str(n) in overrides: return n, dt.date.fromisoformat(overrides[str(n)][:10])
    d = last_date+dt.timedelta(days=1)
    while d.weekday() not in (0, 3): d += dt.timedelta(days=1)
    return n, d


# Picks close at 6:30pm even if a special draw is later that evening.
def draw_time(d): return dt.datetime(d.year, d.month, d.day, 18, 30, tzinfo=SGT)


# ---------- 2. scoring ----------
def score_draw(state, saved, n, date, win, extra, sources):
    """Add one draw to the live record. Tickets saved after the draw don't count."""
    res = dict(draw=n, date=str(date), win=win, additional=extra, sources=sources, counted=False, scores={})
    if saved and dt.datetime.fromisoformat(saved['locked_at']) < draw_time(date):
        res['counted'] = True
        res['version'] = saved['version']
        res['scores'] = {k: score(t, win) for k, t in saved['tickets'].items()}
        won = res['scores']['agent'] == 1
        state['live']['draws'] += 1; state['live']['wins'] += won
        for c in state['challengers']:
            k = f"challenger_{c['id']}"
            if k not in res['scores']: continue
            w = res['scores'][k] == 1
            c['draws'] += 1; c['wins'] += w; c['champion_wins'] += won
            # Betting test against "wins at the random rate": fair on every draw if the draws are random, so
            # the chance of it ever reaching N is at most 1 in N however often we look.
            c['evidence'] *= 2 if w else (1-2*P_WIN)/(1-P_WIN)
    state['results'].append(res)
    return res


def add_money(state, shares):
    """Net S$ for each scored ticket. One that needs a prize amount that isn't published yet is tried again next run."""
    all_shares = None
    for r in state['results']:
        if not r['counted'] or len(r.get('money', {})) == len(r['scores']): continue
        if all_shares is None: all_shares = shares()
        m = r.setdefault('money', {})
        for k, t in load(p('picks', f"{r['draw']}.json"))['tickets'].items():
            try: m[k] = money(t, r['win'], r['additional'], all_shares.get(r['draw']))
            except NotPublished as e: print(f"draw {r['draw']}, {k}: {e}")


def add_prizes(state, shares):
    """Prize money of the bigger bets, {bet type: {method: S$}}, for draws saved with their ranked lists. None waits for
    a prize amount, so it is a win already. The agent never learns from these."""
    all_shares = None
    for r in state['results']:
        if not r['counted'] or r.get('bets') and all(v is not None for m in r['bets'].values() for v in m.values()): continue
        lists = load(p('picks', f"{r['draw']}.json")).get('lists')
        if not lists: continue
        if all_shares is None: all_shares = shares()
        r['bets'] = {b: {k: prize_of(t[:size], r, all_shares.get(r['draw'])) for k, t in lists.items()} for b, size in BETS.items() if b != '6'}


def prize_of(numbers, r, shares):
    try: return prize(numbers, r['win'], r['additional'], shares)
    except NotPublished: return None


# ---------- 3. learning ----------
def bar(c):
    """Evidence needed. Rises with each new challenger so all of them together have at most a 5% chance of a lucky promotion."""
    return 20*c['id']*(c['id']+1)


def learn(state, rec, draw):
    notes = []
    ready = [c for c in state['challengers'] if c['evidence'] >= bar(c) and c['wins'] > c['champion_wins']]
    if ready:
        c = max(ready, key=lambda c: c['evidence']/bar(c)); v = state['champion']['version']+1
        state['retired'].append(dict(kind='version', version=v-1, recipe=state['champion']['recipe'], after_draw=draw))
        state['champion'] = dict(version=v, recipe=c['recipe'], since_draw=draw+1)
        state['challengers'].remove(c)
        notes.append(f"Challenger {c['id']} became version {v}: {c['wins']} wins in {c['draws']} unseen draws against {c['champion_wins']}.")
    known = [state['champion']['recipe']]+[c['recipe'] for c in state['challengers']]
    known += [c['recipe'] for c in state['retired']]
    best = max((r for r in R.ideas(draw) if r not in known), key=lambda r: R.replay(r, rec))
    w, m = R.replay(best, rec)
    current = [c for c in state['challengers'] if 'formula' not in c['recipe']]
    mark = max([R.replay(c['recipe'], rec) for c in current], default=(0, 0) if 'formula' in state['champion']['recipe'] else R.replay(state['champion']['recipe'], rec))
    if (w, m) > mark:
        i = state['next_challenger']; state['next_challenger'] += 1
        if len(current) >= MAX_CHALLENGERS:
            out = min(current, key=lambda c: c['evidence']); state['challengers'].remove(out)
            state['retired'].append(dict(kind='challenger', **out, after_draw=draw))
            notes.append(f"Challenger {out['id']} was dropped: {out['wins']} wins in {out['draws']} unseen draws.")
        state['challengers'].append(dict(id=i, recipe=best, from_draw=draw+1, replay_wins=w, replay_draws=len(rec.draws), draws=0, wins=0, champion_wins=0, evidence=1.0))
        notes.append(f'Tried 20 new recipes. The best became challenger {i} and now has to prove itself on future draws.')
    else: notes.append("Tried 20 new recipes. None beat the current challengers on past draws.")
    return notes


def learn_formulas(state, draw):
    """One more round of the agent's own formula search, then one new formula goes on trial: the best from the hourly
    sandbox training (agent/train.py), or this round's best when there is none. With MAX_FORMULAS on trial, a new one has to
    wait until one of them is behind chance after FORMULA_TRIAL draws, because a formula swapped too often never gets tested."""
    try: x = R.formulas('search', draw, memory=state.get('formulas')); state['formulas'] = x['memory']; found = [x['found']]
    except Exception as e: print(f'no formula search this time: {e}'); found = []
    trained = training()
    if trained: found = trained['best']+found
    trial = [c for c in state['challengers'] if 'formula' in c['recipe']]; notes = []
    known = [state['champion']['recipe']]+[c['recipe'] for c in state['challengers']+state['retired']]
    b = next((b for b in found if dict(formula=b['formula']) not in known), None)
    if not b: return ['Tested more formulas of its own. None was new enough to try.']
    if len(trial) >= MAX_FORMULAS:
        behind = [c for c in trial if c['draws'] >= FORMULA_TRIAL and c['evidence'] < 1]
        if not behind: return ['Tested more formulas of its own. The ones on trial keep their places.']
        out = min(behind, key=lambda c: c['evidence']); state['challengers'].remove(out); state['retired'].append(dict(kind='challenger', **out, after_draw=draw))
        notes.append(f"Challenger {out['id']} was dropped: {out['wins']} wins in {out['draws']} unseen draws.")
    i = state['next_challenger']; state['next_challenger'] += 1
    state['challengers'].append(dict(id=i, recipe=dict(formula=b['formula']), from_draw=draw+1, replay_wins=b['wins'], replay_draws=b['draws'], draws=0, wins=0, champion_wins=0, evidence=1.0))
    return notes+[f'Tested more formulas of its own. The best became challenger {i} and now has to prove itself on future draws.']


def training():
    """What the hourly training has found so far. The workflow copies it here from the training branch; None without it."""
    try: return load(p('training.json'))
    except (OSError, ValueError): return None


def training_data():
    t = training()
    if not t: return None
    stage = lambda x: dict(updated=x['updated'], blocks=x.get('blocks', 51), formulas=x['formulas'], **{k: dict(replays=x[k]['replays'], average=x[k]['total']/x[k]['replays'], best=x[k]['best']) for k in ('real', 'fake')})
    return dict(stage(t), chance=36/49, earlier=[stage(x) for x in t.get('earlier', [])])


# ---------- 4. next tickets ----------
def run(*a, ok=False):
    r = subprocess.run([sys.executable, *a], capture_output=True, text=True, cwd=ROOT)
    if r.returncode and not ok: sys.exit(f'{a[0]} failed:\n{r.stderr or r.stdout}')
    return r


def make_tickets(n, day):
    """Run every method through the project's own scripts. They refuse to overwrite picks that are already saved."""
    s, m, d, a = (p('toto', *x.split('/')) for x in ('predictions', 'metaphysical/predictions', 'divination/predictions', 'astrophysics/predictions'))
    f = f'picks_draw_{n}.json'; out = {}
    if not os.path.exists(p(s, f)): run(p('toto', 'next_draw.py'), CSV, s)
    if not os.path.exists(p(m, f)): run(p('toto', 'metaphysical', 'run_all.py'), str(n), str(day), p(s, f), p(m, f))
    if not os.path.exists(p(d, f)): run(p('toto', 'divination', 'run_checked.py'), str(n), str(day), p(m, f), p(d, f))
    if not os.path.exists(p(a, f)): run(p('toto', 'astrophysics', 'next_draw.py'), CSV, str(day), a)
    for path in (p(s, f), p(m, f), p(a, f), p(d, f)): out.update(load(path)['picks'])
    out.update({k: sorted(t[:6]) for k, t in next_lists(load_draws(CSV)[1]).items()})
    if os.path.exists(p(a, 'solar_'+f)): out.update(load(p(a, 'solar_'+f))['picks'])
    else:
        try:
            with open(p('solar_activity.txt'), 'w') as g: g.write(get(SOURCES['solar']))
            with tempfile.TemporaryDirectory() as t:
                run(p('agent', 'sky_tickets.py'), 'solar', str(day), p(t, 'x.json')); out.update(load(p(t, 'x.json')))
        except (Exception, SystemExit) as e: print(f'no solar tickets for draw {n}: {e!r}')      # the other methods go on
    return out


def with_extra(x):
    """Saved picks plus picks/extra/DRAW.json: numbers worked out after the picks were saved but before the draw. The site shows them and
    members' methods can use them, but the agent's own record never scores them. A saved pick always wins over an extra one."""
    path = p('picks', 'extra', f"{x['draw']}.json")
    if not os.path.exists(path): return x
    e = load(path); return {**x, 'tickets': {**e.get('tickets', {}), **x['tickets']}, 'lists': {**e['lists'], **x.get('lists', {})}}


def recipes_of(state): return {'agent': state['champion']['recipe'], **{f"challenger_{c['id']}": c['recipe'] for c in state['challengers']}}


def lock(state, rec, n, day, now):
    methods = make_tickets(n, day); recipes = recipes_of(state); t = {}
    for k, r in list(recipes.items()):
        try: t[k] = sorted(R.next_ranked(r, rec, methods, n, day)[:6])
        except RuntimeError as e:                              # a challenger's formula that fails must not stop the other picks
            if k == 'agent': raise
            print(f'no ticket for {k}: {e}'); del recipes[k]
    t['random_rival'] = sorted(rival(n)[:6])
    version = f"{state['champion']['version']}.{state['learned']}"
    up, low, move = cast(t['agent'], day)
    main = TRIGRAMS[low]+TRIGRAMS[up]; changed = tuple(x ^ (i == move) for i, x in enumerate(main))
    pb, bz = (bool(R.CHECKS[k](t['agent'], day)) for k in ('plum_blossom', 'bazi_element'))
    x = dict(draw=n, date=str(day), locked_at=now.isoformat(timespec='seconds'), version=version, tickets={**t, **methods}, lists=ranked_lists(n, day, recipes, rec, {**t, **methods}),
             reading=dict(lines=list(main), hexagram=hexagram(main), changed=hexagram(changed), moving_line=move+1, plum_blossom=pb, bazi=bz))
    save(p('picks', f'{n}.json'), x)
    return x


# ---------- 5. website ----------
def chance_of(size):
    """Chance that a bet wins anything: 3 or more matches, or 2 of the 5 numbers in System Roll."""
    return sum(math.comb(6, k)*math.comb(43, size-k) for k in range(2 if size == 5 else 3, min(size, 6)+1))/math.comb(49, size)


def luck(wins, n, methods, p=P_WIN):
    """Range that 95% of random pickers fall in, and the chance that the best of this many random pickers gets this many wins."""
    c = np.cumsum(np.cumprod([(1-p)**n]+[(n-k+1)/k*p/(1-p) for k in range(1, n//2)]))
    return dict(low=int((c < .025).sum()), high=int((c < .975).sum()), best_by_luck=float(1-c[wins-1]**methods))


def any_win(tickets, sims=200000):
    """Chance that at least one of these tickets matches 3 or more (2 or more for System Roll's five numbers), by simulation."""
    need = 2 if len(next(iter(tickets))) == 5 else 3
    X = np.array([R.marks(t) for t in {tuple(sorted(t)) for t in tickets}], np.float32); r = np.random.default_rng(1); hit = 0
    for _ in range(sims//20000):
        D = np.zeros((20000, 49), np.float32); np.put_along_axis(D, r.random((20000, 49)).argpartition(6, 1)[:, :6], 1, 1)
        hit += ((D @ X.T) >= need).any(1).sum()
    return dict(chance=round(hit/sims, 3), different=len(X))


def site_data(state, known, now):
    f = lambda *a: load(p('toto', *a))
    replayed = {**f('replay_scores.json')['predictors'], **f('metaphysical', 'metaphysical_scores.json')['streams'],
                **f('astrophysics', 'astrophysics_scores.json')['streams'], **f('astrophysics', 'solar_scores.json')['streams']}
    div = f('divination', 'divination_scores.json')
    cash = f('money_scores.json')
    replay = [dict(method='agent', wins=state['agent_replay_wins'])]+[dict(method=k, wins=v['wins']) for k, v in replayed.items()]
    for x in replay: x['net'] = cash['methods'].get(x['method'], {}).get('net_money')
    past = f('bet_scores.json'); n_past = past['draws']; mine = {k: past['bets']['6'][k] for k in BEST+REST}
    replay += [dict(method=k, wins=v['wins'], net=v['prizes']-n_past) for k, v in mine.items()]
    picks = [load(x) for x in glob.glob(p('picks', '*.json'))]
    nxt = max(picks, key=lambda x: x['draw']) if picks else None
    if nxt and nxt['draw'] <= max(known): nxt = None
    if nxt:
        saved = 'lists' in nxt; nxt = with_extra(nxt)          # a draw saved before a bet type or method was added can still show it, unscored
        lists = nxt.get('lists', {})
        nxt = {**nxt, 'lists_saved': saved, 'any_wins': {b: any_win([t[:size] for t in lists.values()], 100000) for b, size in BETS.items() if lists and b != '6'}}
        nxt = {**nxt, **upcoming.when(p('schedule.json'), nxt['draw']), 'any_win': any_win(nxt['tickets'].values()), 'parts': browser_parts(nxt['draw'], dt.date.fromisoformat(nxt['date']))}
    live = {}
    for r in state['results']:
        for k, s in r['scores'].items():
            a = live.setdefault(k, dict(draws=0, wins=0, net=0, waiting=0)); a['draws'] += 1; a['wins'] += s == 1
            v = r.get('money', {}).get(k); a['net'] += v or 0; a['waiting'] += v is None
    live_bets = {}
    for r in state['results']:
        for b, m in r.get('bets', {}).items():
            for k, v in m.items():
                a = live_bets.setdefault(b, {}).setdefault(k, dict(draws=0, wins=0, prizes=0, waiting=0)); a['draws'] += 1; a['wins'] += v != 0; a['prizes'] += v or 0; a['waiting'] += v is None
    replay_bets = {b: dict(methods=m, expected=n_past*chance_of(BETS[b]), **luck(max(x['wins'] for x in m.values()), n_past, len(m), chance_of(BETS[b]))) for b, m in past['bets'].items() if b != '6'}
    by = {x['draw']: x for x in picks}
    history = [dict(draw=r['draw'], date=r['date'], win=r['win'], additional=r['additional'], sources=r['sources'], counted=r['counted'], version=r.get('version'),
                    agent=by[r['draw']]['tickets']['agent'] if r['counted'] else None, agent_list=by[r['draw']].get('lists', {}).get('agent') if r['counted'] else None,
                    bets={b: dict(prize=m['agent'], winners=[k for k, v in m.items() if v != 0], tickets=len(m)) for b, m in r.get('bets', {}).items() if 'agent' in m}, winners=[k for k, s in r['scores'].items() if s == 1],
                    net=r.get('money', {}).get('agent'), tickets=len(r['scores']), notes=r.get('notes', [])) for r in reversed(state['results'])]
    rich = max(cash['methods'].values(), key=lambda v: v['net_money']); tried = len(cash['methods'])+len(mine)          # none of the invented ones made more than rich
    money_test = dict(typical=cash['random_net_low_mid_high'][1], best_by_luck=1-(1-rich['random_pickers_at_least_as_good'])**tried, compared=tried)
    return dict(updated=now.isoformat(timespec='seconds'), chance=P_WIN, last_draw=max(known), next=nxt,
                champion=dict(version=f"{state['champion']['version']}.{state['learned']}", recipe=R.describe(state['champion']['recipe'])),
                challengers=[dict(id=c['id'], recipe=R.describe(c['recipe']), from_draw=c['from_draw'], replay_wins=c['replay_wins'], replay_draws=c['replay_draws'], draws=c['draws'], wins=c['wins'],
                                  champion_wins=c['champion_wins'], evidence=c['evidence'], needed=bar(c)) for c in state['challengers']],
                training=training_data(), live=live, live_bets=live_bets, history=history, winners=winners(state, by), replay=dict(draws=1048, first=3095, last=4142, methods=replay, money=money_test, bets=replay_bets, expected=1048*P_WIN, **luck(max(x['wins'] for x in replay), 1048, len(replay)),
                checks={k: dict(before=v['wins_without'], after=v['wins_with'], chance=v['chance_wins']) for k, v in div['checks'].items()}, checked_methods=div['generators']))


def winners(state, by):
    """Real wins of the saved picks, for site/winners.js. by: {draw: saved picks}. Numbers are the ranked list when there is one, as in site/bets.js."""
    draws = []
    for r in state['results']:
        if not r['counted']: continue
        x = by[r['draw']]; cash = r.get('money', {})
        bets = {'6': {k: 0 if s != 1 else cash[k]+1 if k in cash else None for k, s in r['scores'].items()}, **r.get('bets', {})}      # money is after the S$1 bet
        draws.append(dict(draw=r['draw'], date=r['date'], result=dict(win=r['win'], extra=r['additional']), bets=bets, luck={b: dict.fromkeys(m, chance_of(BETS[b])) for b, m in bets.items()}, tickets={**x['tickets'], **x.get('lists', {})}))
    return showcase(draws)


def record(state, known):
    tickets = {int(k): v for k, v in load(p('agent', 'history_tickets.json')).items()}
    for r in state['results']:
        if r['counted']: tickets[r['draw']] = load(p('picks', f"{r['draw']}.json"))['tickets']
    return Record(tickets, {r['draw']: r for r in rows()})


def read_known():
    return {int(r['draw_number']): (r['date'], [int(r[f'n{k}']) for k in range(1, 7)], int(r['additional'])) for r in csv.DictReader(open(CSV))}


def update(found, now, shares=dict, told=None):
    """found: list of {draw: (date, numbers, additional)}, one per source. shares: function giving the prize amounts. told: the next draw as upcoming.announced() read it."""
    path = p('state.json'); known = read_known()
    if os.path.exists(path): state = load(path)
    else:
        state = dict(champion=dict(version=1, recipe=R.FIRST, since_draw=max(known)+1), learned=0, next_challenger=1, challengers=[], retired=[],
                     live=dict(draws=0, wins=0), results=[])
        rec = record(state, known); state['agent_replay_wins'] = R.replay(R.FIRST, rec)[0]; learn(state, rec, max(known))
    for r in state['results']:                                                     # a morning run confirms last night's result
        r['sources'] = max(r['sources'], sum(r['draw'] in f for f in found))
    for n, d, w, x, k in new_results(found, known) if found else []:
        with open(CSV, 'a', newline='') as f: csv.writer(f).writerow([n, d, *w, x, 'yes'])
        known[n] = (d, w, x); s = p('picks', f'{n}.json')
        res = score_draw(state, load(s) if os.path.exists(s) else None, n, dt.date.fromisoformat(d), w, x, k)
        if res['counted']:
            state['learned'] += 1; res['notes'] = learn(state, record(state, known), n)+learn_formulas(state, n)
        else: res['notes'] = ['No ticket was saved before this draw, so it was not scored.']
        print(f"draw {n}: agent {'scored' if res['counted'] else 'not scored'} {res['scores'].get('agent')}")
    add_money(state, shares); add_prizes(state, shares)
    last = max(known); n, usual = next_draw(last, dt.date.fromisoformat(known[last][0]), {}); day, wait = upcoming.plan(p('schedule.json'), n, known[last][0], usual, told, now)
    if wait: print(f'draw {n}: its day is not announced yet, so the picks wait')
    if not wait and not os.path.exists(p('picks', f'{n}.json')) and now < draw_time(day):
        x = lock(state, record(state, known), n, day, now); print(f"saved tickets for draw {n} on {day}: agent {x['tickets']['agent']}")
    save(path, state); formula_draws.write()                                         # the draws members' formulas may use in the browser
    data = site_data(state, known, now); old = p('site', 'data.json')
    if os.path.exists(old) and {**load(old), 'updated': 0} == json.loads(json.dumps({**data, 'updated': 0})): return print('nothing new')
    save(old, data)


if __name__ == '__main__':
    update([] if '--offline' in sys.argv else fetch(), dt.datetime.now(SGT), dict if '--offline' in sys.argv else prize_shares, None if '--offline' in sys.argv else upcoming.announced().get('toto'))
