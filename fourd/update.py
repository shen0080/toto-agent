"""The after-draw update for 4D. Safe to run as often as you like; it only acts when there is something new.

1. Fetch new results. A draw is used as soon as a fast source is sure of it, or when two agree on all 23 numbers.
2. Score every pick saved before the draw, for each bet type: the prize minus the cost.
3. Learn: try 20 new recipes, and promote a challenger only if it has earned it.
4. Save the picks for the next draw, before it happens.
5. Write site/4d.json for the website.

Usage: python fourd/update.py            (needs network)
       python fourd/update.py --offline  (no new results)
"""
import contextlib, csv, datetime as dt, json, os, sys, urllib.request
import agent as A, replay as R
from own_formula import formulas
import upcoming
from winners import showcase
from bets import BETS, SINGAPORE, chance, cost, prize
from methods import METHODS, VOTES, rival, sky
from extra import SOLAR_FILE, extras
from member_methods import reading, signs, ties

HERE = R.HERE
TRAINING = os.path.join(os.path.dirname(HERE), 'training-4d-singapore.json')      # the workflow copies it here from the training branch; without it the update goes on
SITE = os.path.join(os.path.dirname(HERE), 'site', '4d.json')
SGT = dt.timezone(dt.timedelta(hours=8))
SOLAR = 'https://kp.gfz.de/app/files/Kp_ap_Ap_SN_F107_since_1932.txt'
RAW = 'https://raw.githubusercontent.com/'
MAX_CHALLENGERS = 5
MAX_FORMULAS, FORMULA_TRIAL = 5, 26              # own formulas on trial at once, and the draws before one that is behind can be replaced, as in agent/update.py


def load(path):
    with open(path) as f: return json.load(f)


def save(path, x):
    with open(path+'.new', 'w') as f: json.dump(x, f, indent=1, ensure_ascii=False)
    os.replace(path+'.new', path)


# ---------- 1. results ----------
def entry(date, top, starter, consolation): return dict(date=date, first=top[0], second=top[1], third=top[2], starter=sorted(starter), consolation=sorted(consolation))


def from_archive(text):
    """One row for each number, first prize first. Rows after the top three are in order within each group."""
    out = {}
    for r in csv.DictReader(text.splitlines()): out.setdefault(int(r['draw_number']), (r['date'].replace('/', '-'), []))[1].append(r['number'])
    return {n: entry(d, x[:3], x[3:13], x[13:]) for n, (d, x) in out.items()}


class Fast(dict):
    """{draw: result} from a source that is quick and has been right. The draws in sure count on this source's word alone (Jerry, 30 December 2026: speed matters more than a second source)."""
    sure = frozenset()


def from_live(text):
    """4dlivetoday.com reads the operator's site and says when it has checked a result itself. Its last 30 draws, and the two below that hobeh-draws had wrong, were all right."""
    rows = [r for r in json.loads(text)['data']['results'] if r['operator'] == 'sg']
    out = Fast({int(r['draw_no']): entry(r['date'], [r['first'], r['second'], r['third']], r['special'], r['consolation']) for r in rows}); out.sure = {int(r['draw_no']) for r in rows if r['status'] in ('checked', 'history')}
    return out


def from_hobeh(text):
    """When the same number comes up twice it can put the year in its place (2 of 171 draws: 2014 in draw 5454, 2027 in 5543), so a draw with a number like a year isn't sure."""
    out = Fast({d['draw_no']: entry(d['draw_date'], [d['first'], d['second'], d['third']], d['starters'], d['consolations']) for d in json.loads(text)['fourD']})
    out.sure = {n for n, r in out.items() if not any('2000' <= x <= '2039' for x in A.flat(r))}
    return out


def from_everest(text):
    """The open data of the TOTO Results SG app, usually out by 6:52pm. Of its 624 draws up to 5581, 616 match results.csv. In the other 8 a number drawn twice is listed once, which leaves 9 in a group, so valid() turns them away."""
    out = Fast({d['drawNumber']: entry(d['drawDate'], [d['firstPrize'], d['secondPrize'], d['thirdPrize']], d['starterPrizes'], d['consolationPrizes']) for d in json.loads(text)['draws']}); out.sure = frozenset(out)
    return out


SOURCES = {
    RAW+'bernardsoh-cmyk/SG-4D/HEAD/data/history.json': lambda t: {d['draw']: entry(d['date'], [d['first'], d['second'], d['third']], d['starter'], d['consolation']) for d in json.loads(t)['fourd']},
    RAW+'darrentan90/hobeh-draws/HEAD/latest.json': from_hobeh,
    RAW+'TheEverestLab/TOTO-SG-Data/HEAD/4d/latest.json': from_everest,
    RAW+'playingmeow/SingaporePools/HEAD/4d_prizes.csv': from_archive,
    # The newest result only, soon after the draw, like hobeh-draws. The other two follow overnight or later. CC BY 4.0, credited on the site.
    'https://4dlivetoday.com/api/v1/latest': from_live}


def fetch():
    found = []
    for url, parse in SOURCES.items():
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': '4d-agent'}), timeout=60) as r: found.append(parse(r.read().decode()))
        except Exception as e: print(f'{url} failed: {e!r}')
    if not found: sys.exit('no results source could be read')
    return found


def valid(r): return len(r['starter']) == len(r['consolation']) == 10 and all(len(x) == 4 and x.isdigit() for x in A.flat(r))


def same(a, b): return {**a, 'starter': sorted(a['starter']), 'consolation': sorted(a['consolation'])} == {**b, 'starter': sorted(b['starter']), 'consolation': sorted(b['consolation'])}


def new_results(found, known):
    """Consecutive new draws, as (draw, result, number of sources). One counts when two sources agree on it, or when a fast source is sure and nobody says otherwise. The rest wait for the next run."""
    out, n = [], max(known)+1
    while True:
        seen = [f[n] for f in found if n in f and valid(f[n])]
        agreed = next((x for x in seen if sum(same(x, y) for y in seen) >= 2), None)
        if not agreed and len(seen) == 1 and any(n in f and valid(f[n]) and n in getattr(f, 'sure', ()) for f in found): agreed = seen[0]
        if not agreed:
            if seen: print(f'draw {n}: waiting for a sure result ({len(seen)} sources so far)')
            return out
        out.append((n, agreed, sum(same(agreed, y) for y in seen))); n += 1


def next_draw(last, date, overrides):
    """Draws are on Wednesdays, Saturdays and Sundays at 6:30pm. Special draws are in schedule.json (agent/upcoming.py)."""
    n = last+1
    if str(n) in overrides: return n, dt.date.fromisoformat(overrides[str(n)][:10])
    d = date+dt.timedelta(days=1)
    while d.weekday() not in (2, 5, 6): d += dt.timedelta(days=1)
    return n, d


# Picks close at 6:30pm even if a special draw is later that evening.
def draw_time(d): return dt.datetime(d.year, d.month, d.day, 18, 30, tzinfo=SGT)


# ---------- 2. scoring ----------
def fresh(): return dict(champion=dict(version=1, recipe=A.FIRST, since_draw=R.FIRST_LIVE), learned=0, next_challenger=1, challengers=[], retired=[], results=[])


def score_draw(state, saved, n, result, sources, prizes=SINGAPORE):
    """Add one draw to the live record. Picks saved after the draw don't count."""
    res = dict(draw=n, date=result['date'], sources=sources, counted=False)
    if saved and dt.datetime.fromisoformat(saved['locked_at']) < draw_time(dt.date.fromisoformat(result['date'])):
        T = saved['tickets']; res.update(counted=True, version=saved['version'], costs={b: {k: cost(x, b) for k, x in T.items()} for b in BETS}, prizes={b: {k: prize(x, b, result, prizes) for k, x in T.items()} for b in BETS})
        ours, p = A.won(T['agent'], result), chance(T['agent'], 'ibet')
        for c in state['challengers']:
            k = f"challenger_{c['id']}"
            if k not in T: continue
            w, q = A.won(T[k], result), chance(T[k], 'ibet')
            c['draws'] += 1; c['wins'] += w; c['expected'] += q; c['champion_wins'] += ours; c['champion_expected'] += p
            # Betting test against "wins at the random rate": fair on every draw if the draws are random, so the
            # chance of it ever reaching N is at most 1 in N, however often we look.
            c['evidence'] *= 2 if w else (1-2*q)/(1-q)
    state['results'].append(res)
    return res


# ---------- 3. learning ----------
def bar(c):
    """Evidence needed. Rises with each new challenger, so all of them together have at most a 5% chance of a lucky promotion."""
    return 20*c['id']*(c['id']+1)


def ready(state):
    """The challenger that has earned promotion, if any: enough evidence, and further above chance than the current revision."""
    ok = [c for c in state['challengers'] if c['evidence'] >= bar(c) and c['wins']-c['expected'] > c['champion_wins']-c['champion_expected']]
    return max(ok, key=lambda c: c['evidence']/bar(c), default=None)


def challenger(i, recipe, draw, wins, draws):
    return dict(id=i, recipe=recipe, from_draw=draw+1, replay_wins=wins, replay_draws=draws, draws=0, wins=0, expected=0.0, champion_wins=0, champion_expected=0.0, evidence=1.0)


def try_formula(state, draw, trained):
    """After a scored draw, the best new formula from this game's hourly training (agent/train.py) goes on trial. trained is
    what that training has saved, or None. The rules are those of learn_formulas in agent/update.py. All Malaysian games use this too."""
    if not trained: return []
    trial = [c for c in state['challengers'] if 'formula' in c['recipe']]; notes = []
    known = [state['champion']['recipe']]+[c['recipe'] for c in state['challengers']+state['retired']]
    b = next((b for b in trained['best'] if dict(formula=b['formula']) not in known), None)
    if not b: return ['Tested more formulas of its own. None was new enough to try.']
    if len(trial) >= MAX_FORMULAS:
        behind = [c for c in trial if c['draws'] >= FORMULA_TRIAL and c['evidence'] < 1]
        if not behind: return ['Tested more formulas of its own. The ones on trial keep their places.']
        out = min(behind, key=lambda c: c['evidence']); state['challengers'].remove(out); state['retired'].append(dict(kind='challenger', **out, after_draw=draw))
        notes.append(f"Challenger {out['id']} was dropped: {out['wins']} wins in {out['draws']} unseen draws.")
    i = state['next_challenger']; state['next_challenger'] += 1
    state['challengers'].append(challenger(i, dict(formula=b['formula']), draw, b['wins'], b['draws']))
    return notes+[f'Tested more formulas of its own. The best became challenger {i} and now has to prove itself on future draws.']


def training(path):
    try: return load(path)
    except (OSError, ValueError): return None


def training_data(t, chance):
    """The hourly training in short, for the Revisions page. t: what training() read, or None."""
    return t and dict(updated=t['updated'], blocks=t['blocks'], formulas=t['formulas'], chance=chance, **{k: dict(replays=t[k]['replays'], average=t[k]['total']/t[k]['replays']) for k in ('real', 'fake')})


def lock_picks(state, combined, own, game):
    """The agent's and the challengers' numbers. combined(recipe): from the methods; own(formula): from a formula of its own."""
    mine = lambda r: own(r['formula']) if 'formula' in r else combined(r); out = {'agent': mine(state['champion']['recipe'])}
    for c in state['challengers']:
        try: out[f"challenger_{c['id']}"] = mine(c['recipe'])
        except RuntimeError as e: print(f"{game}: no pick for challenger {c['id']}: {e}")       # one formula that fails must not stop the other picks
    return out


def learn(state, rec, draw):
    notes, c = [], ready(state)
    if c:
        v = state['champion']['version']+1; state['retired'].append(dict(kind='version', version=v-1, recipe=state['champion']['recipe'], after_draw=draw))
        state['champion'] = dict(version=v, recipe=c['recipe'], since_draw=draw+1); state['challengers'].remove(c)
        notes.append(f"Challenger {c['id']} became version {v}: {c['wins']} wins in {c['draws']} unseen draws against {c['champion_wins']}.")
    known = [state['champion']['recipe']]+[x['recipe'] for x in state['challengers']+state['retired']]
    key, wins, recipe = max(((*A.replay(r, rec), r) for r in A.ideas(draw) if r not in known), key=lambda x: x[0])
    now = [c for c in state['challengers'] if 'formula' not in c['recipe']]; mark = max([A.replay(x['recipe'], rec)[0] for x in now or [state['champion']] if 'formula' not in x['recipe']], default=(0, 0))
    if key <= mark: return notes+['Tried 20 new recipes. None beat the current challengers on past draws.']
    if len(now) >= MAX_CHALLENGERS:
        out = min(now, key=lambda c: c['evidence']); state['challengers'].remove(out); state['retired'].append(dict(kind='challenger', **out, after_draw=draw))
        notes.append(f"Challenger {out['id']} was dropped: {out['wins']} wins in {out['draws']} unseen draws.")
    i = state['next_challenger']; state['next_challenger'] += 1
    state['challengers'].append(challenger(i, recipe, draw, wins, len(rec.draws)))
    return notes+[f'Tried 20 new recipes. The best became challenger {i} and now has to prove itself on future draws.']


# ---------- 4. next picks ----------
def with_extra(folder, x):
    """Saved picks plus extra/DRAW.json: numbers of methods added after the picks were saved but before the draw. The site shows them and members'
    methods can use them, but the agent's own record never scores them. A saved pick always wins over an extra one."""
    path = os.path.join(folder, 'extra', f"{x['draw']}.json")
    return {**x, 'tickets': {**load(path)['tickets'], **x['tickets']}} if os.path.exists(path) else x


def add_extra(folder, x, results, now):
    """Writes extra/DRAW.json when the saved picks x are from before the methods in extra.py."""
    os.makedirs(os.path.join(folder, 'extra'), exist_ok=True); before = {k: r for k, r in results.items() if k < x['draw']}
    save(os.path.join(folder, 'extra', f"{x['draw']}.json"), dict(draw=x['draw'], saved_at=now.isoformat(timespec='seconds'), tickets=extras(before, x['tickets'], x['draw'], dt.date.fromisoformat(x['date']))))


def lacks_extra(folder, x): return 'all_streams_vote' not in x['tickets'] and not os.path.exists(os.path.join(folder, 'extra', f"{x['draw']}.json"))


def solar():
    """The sunspot file for the solar methods. agent/update.py may have fetched it already in the same run."""
    if os.path.exists(SOLAR_FILE): return
    try:
        with urllib.request.urlopen(urllib.request.Request(SOLAR, headers={'User-Agent': '4d-agent'}), timeout=60) as r: text = r.read()
        with open(SOLAR_FILE, 'wb') as f: f.write(text)
    except Exception as e: print(f'no solar readings: {e!r}')                         # the other methods go on


def site_extra(x):
    """What the site needs beside the numbers: what settles equal votes and the checks for a member's method, and the reading of the agent's pick."""
    day = dt.date.fromisoformat(x['date'])
    return dict(ties=ties(x['draw']), signs=signs(day), reading=reading(x['tickets']['agent'], day))


def lock(state, rec, past, n, day, now, results):
    methods = past.picks(day, sky(day)); X = A.onehot(methods)
    mine = lambda r: A.combine(A.weights(r, rec.good)[-1], X, n)
    t = {**lock_picks(state, mine, lambda f: formulas('ticket', n, day, '4d-singapore', formula=f), '4D'), 'random_rival': rival(n)}
    x = dict(draw=n, date=str(day), locked_at=now.isoformat(timespec='seconds'), version=f"{state['champion']['version']}.{state['learned']}", tickets={**t, **methods, **extras(results, methods, n, day)})
    save(os.path.join(HERE, 'picks', f'{n}.json'), x)
    return x


# ---------- 5. website ----------
def winners(done, saved, results):
    """Real wins of the saved picks, for site/winners.js. done: scored draws; saved(draw): its picks; results: {draw: result}.
    'any' counts a pick once, however many bet types it won with: that is a win in any order of its digits."""
    draws = []
    for r in done:
        T = saved(r['draw']); draws.append(dict(draw=r['draw'], date=r['date'], result=results[r['draw']], tickets=T, luck={**{b: {k: chance(x, b) for k, x in T.items()} for b in BETS}, 'any': {k: chance(x, 'ibet') for k, x in T.items()}},
                                                bets={**r['prizes'], 'any': {k: max(r['prizes'][b][k] for b in BETS) for k in T}}))
    return showcase(draws)


def site_data(state, known, now):
    s = load(os.path.join(HERE, 'scores.json'))
    for b, m in s['bets'].items():
        k = len(m); s['bets'][b] = dict(methods=m, best_by_luck=1-(1-min(x['luck'] for x in m.values()))**k, rich_by_luck=1-(1-min(x['money_luck'] for x in m.values()))**k)
    path = os.path.join(HERE, 'picks', f'{max(known)+1}.json'); live = {b: {} for b in BETS}; history = []
    for r in state['results']:
        if r['counted']:
            for b in BETS:
                for k, v in r['prizes'][b].items():
                    a = live[b].setdefault(k, dict(draws=0, wins=0, spent=0, prizes=0)); a['draws'] += 1; a['wins'] += v > 0; a['spent'] += r['costs'][b][k]; a['prizes'] += v
    for r in state['results'][:-31:-1]:
        x = {k: r[k] for k in ('draw', 'date', 'sources', 'counted', 'notes')}; x['result'] = known[r['draw']]
        if r['counted']:
            T = load(os.path.join(HERE, 'picks', f"{r['draw']}.json"))['tickets']
            x.update(version=r['version'], agent=T['agent'], picks=len(T), bets={b: dict(prize=r['prizes'][b]['agent'], cost=r['costs'][b]['agent'], winners={k: v for k, v in r['prizes'][b].items() if v}) for b in BETS})
        history.append(x)
    who = lambda c: {**c, 'recipe': A.describe(c['recipe'])}
    last = max(known)
    return dict(updated=now.isoformat(timespec='seconds'), last_draw=last, last=known[last], next={**(x := with_extra(os.path.join(HERE, 'picks'), load(path))), **site_extra(x), **upcoming.when(os.path.join(HERE, 'schedule.json'), x['draw'])} if os.path.exists(path) else None, replay=s, training=training_data(training(TRAINING), .4), live=live, history=history, winners=winners([r for r in state['results'] if r['counted']], lambda n: load(os.path.join(HERE, 'picks', f'{n}.json'))['tickets'], known),
                champion=who(state['champion']), challengers=[{**who(c), 'needed': bar(c)} for c in state['challengers']])


@contextlib.contextmanager
def early(path, write):
    """Write new results at once, because a trained formula reads them from the file. If the update then fails, the old file comes back and the next run starts over."""
    with open(path, 'rb') as f: old = f.read()
    try: write(); yield
    except BaseException:
        with open(path, 'wb') as f: f.write(old)
        raise


def update(found, now, told=None):
    path, csv_path = os.path.join(HERE, 'state.json'), os.path.join(HERE, 'results.csv'); known = R.read(csv_path); new = os.path.exists(path)
    state = load(path) if new else fresh()
    for r in state['results']: r['sources'] = max(r['sources'], sum(r['draw'] in f and same(f[r['draw']], known[r['draw']]) for f in found))       # a later run may confirm it with a third source
    fresh_draws = new_results(found, known) if found else []; last = max(known)
    known.update({n: r for n, r, _ in fresh_draws})
    def write():
        if not fresh_draws: return
        with open(csv_path, 'a', newline='') as f:
            w = csv.writer(f, lineterminator='\n')
            for d, r, _ in fresh_draws: w.writerow([d, r['date'], r['first'], r['second'], r['third'], ' '.join(r['starter']), ' '.join(r['consolation'])])
    with early(csv_path, write):
        before = known[max(known)]['date']; n, usual = next_draw(max(known), dt.date.fromisoformat(before), {}); day, wait = upcoming.plan(os.path.join(HERE, 'schedule.json'), n, before, usual, told, now)
        if wait: print(f'draw {n}: its day is not announced yet, so the picks wait')
        due = not wait and not os.path.exists(os.path.join(HERE, 'picks', f'{n}.json')) and now < draw_time(day)
        if fresh_draws or due or not new:
            picks, past = R.walk(known); record = lambda upto: A.Record([d for d in R.learnable(picks) if d <= upto], picks, known)
            if not new: learn(state, record(last), last)
            for d, r, k in fresh_draws:
                s = os.path.join(HERE, 'picks', f'{d}.json'); res = score_draw(state, load(s) if os.path.exists(s) else None, d, r, k)
                if res['counted']: state['learned'] += 1; res['notes'] = learn(state, record(d), d)+try_formula(state, d, training(TRAINING))
                else: res['notes'] = ['No pick was saved before this draw, so it was not scored.']
                print(f"draw {d}: {'scored' if res['counted'] else 'not scored'}")
            if due: print(f"saved picks for draw {n} on {day}: agent {lock(state, record(max(known)), past, n, day, now, known)['tickets']['agent']}")
        waiting = os.path.join(HERE, 'picks', f'{n}.json')                          # a pick saved before the newest methods were added
        if os.path.exists(waiting) and now < draw_time(day) and lacks_extra(os.path.join(HERE, 'picks'), load(waiting)): add_extra(os.path.join(HERE, 'picks'), load(waiting), known, now)
        data = site_data(state, known, now)                                        # everything else is worked out before it is written
    save(path, state)
    if os.path.exists(SITE) and {**load(SITE), 'updated': 0} == json.loads(json.dumps({**data, 'updated': 0})): return print('nothing new')
    save(SITE, data)


if __name__ == '__main__': '--offline' in sys.argv or solar(); update([] if '--offline' in sys.argv else fetch(), dt.datetime.now(SGT), None if '--offline' in sys.argv else upcoming.announced().get('4d'))
