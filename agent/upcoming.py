"""When the next Singapore draws are, and whether a source has a result this site doesn't have yet. Only the standard library, because clock.py runs without installing anything.

Most draws are at 6:30pm on fixed days. New Year, Hong Bao and other special draws aren't. Two of the result sources copy the next draw's date and time from
Singapore Pools, so the after-draw update reads them there and keeps the unusual ones in schedule.json, as {"4248": "2027-01-01 21:30"}. A line can also be added by hand.
"""
import csv, datetime as dt, json, os, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SGT = dt.timezone(dt.timedelta(hours=8)); USUAL = '18:30'
RAW = 'https://raw.githubusercontent.com/'; HOBEH = RAW+'darrentan90/hobeh-draws/HEAD/latest.json'; EVEREST = RAW+'TheEverestLab/TOTO-SG-Data/HEAD/toto/draws-all.json'; EVEREST_4D = RAW+'TheEverestLab/TOTO-SG-Data/HEAD/4d/latest.json'; LIVE = 'https://4dlivetoday.com/api/v1/'
at = lambda *a: os.path.join(ROOT, *a)


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'toto-agent'}), timeout=30) as r: return json.loads(r.read())


def load(path):
    with open(path) as f: return json.load(f)


def split(x): return x[:10], x[11:16] or USUAL
def moment(day, time=USUAL): return dt.datetime.fromisoformat(f'{day}T{time}:00+08:00')


def proper(day, time):
    try: moment(day, time); return day, time
    except (TypeError, ValueError): return None


def announced(get=get):
    """{'toto': (date, time), '4d': (date, time)}: the next draw as the sources last saw it, which may be one that is over. A game no source could be read for is left out."""
    seen = dict(toto=[], **{'4d': []})
    try:
        u = get(HOBEH)['upcoming']
        for g, k in (('toto', 'toto'), ('4d', 'fourD')): seen[g].append(proper(u[k]['drawDate'], u[k]['drawTime']))
    except Exception as e: print(f'no next draws from hobeh-draws: {e!r}')
    try:
        n = get(EVEREST)['nextDraw']; seen['toto'].append(proper(dt.datetime.strptime(n['nextDrawDate'], '%a, %d %b %Y').date().isoformat(), n['nextDrawTime']))
    except Exception as e: print(f'no next draw from TOTO-SG-Data: {e!r}')
    return {g: max(x) for g, l in seen.items() if (x := [y for y in l if y])}


def plan(path, n, last, usual, told, now):
    """(day, wait) for draw n. last: the day of the draw before it. usual: its day if nothing special is on. told: what announced() says, None if it couldn't be read.
    wait: the sources don't name a draw after the last one yet, so the picks are saved a little later, when the day is certain. They never wait longer than 3 hours."""
    kept = load(path); key = str(n); last, usual = str(last), str(usual)
    if told and last < told[0] and (dt.date.fromisoformat(told[0])-dt.date.fromisoformat(last)).days <= 14:
        new = ' '.join(told) if told != (usual, USUAL) else None
        if new != kept.get(key) and (new or split(kept[key]) != (usual, USUAL)):
            kept = {**{k: v for k, v in kept.items() if k != key}, **({key: new} if new else {})}
            with open(path, 'w') as f: json.dump(kept, f); f.write('\n')
        return dt.date.fromisoformat(told[0]), False
    if key in kept: return dt.date.fromisoformat(split(kept[key])[0]), False
    before = moment(*split(kept.get(str(n-1), last)))
    return dt.date.fromisoformat(usual), bool(told) and now < before+dt.timedelta(hours=3)


def when(path, n):
    """{'time': '21:30'} for a draw at an unusual time, for the site."""
    time = split(load(path).get(str(n), ''))[1]
    return dict(time=time) if time != USUAL else {}


def newest(path, column):
    with open(path, newline='') as f: return [r[column] for r in csv.DictReader(f)][-1]


def news(get=get, root=at):
    """The games for which a source has something the site still lacks: a new result, or the day of the next draw when its picks are still waiting for that."""
    out = []
    def look(name, check):
        try: out.extend([name]*bool(check()))
        except Exception as e: print(f'{name}: {e!r}')
    told = announced(get); files = {}
    def read(url):
        if url not in files: files[url] = get(url)
        return files[url]
    toto = int(newest(root('toto', 'toto_results_clean.csv'), 'draw_number')); day = newest(root('toto', 'toto_results_clean.csv'), 'date')
    four = int(newest(root('fourd', 'results.csv'), 'draw')); four_day = newest(root('fourd', 'results.csv'), 'date')
    look('TOTO', lambda: max(d['draw_no'] for d in read(HOBEH)['toto'] if d.get('additional')) > toto)
    look('TOTO', lambda: max(d['drawNumber'] for d in read(EVEREST)['draws'] if d.get('additionalNumber')) > toto)
    look('4D', lambda: max(d['draw_no'] for d in read(HOBEH)['fourD'] if d['draw_no']) > four)
    look('4D', lambda: max(d['drawNumber'] for d in read(EVEREST_4D)['draws']) > four)
    look('next TOTO', lambda: 'toto' in told and told['toto'][0] > day and not os.path.exists(root('picks', f'{toto+1}.json')))
    look('next 4D', lambda: '4d' in told and told['4d'][0] > four_day and not os.path.exists(root('fourd', 'picks', f'{four+1}.json')))
    ok = ('checked', 'history')
    look('4D', lambda: any(r['operator'] == 'sg' and r['status'] in ok and int(r['draw_no']) > four for r in read(LIVE+'latest')['data']['results']))
    mine = {g: newest(root('malaysia', 'results', g+'.csv'), 'date') for g in ('magnum', 'damacai', 'sportstoto', 'star', 'power', 'supreme')}
    for g, k in (('magnum', 'magnum'), ('damacai', 'damacai'), ('sportstoto', 'toto')):
        look(g, lambda: any(r['operator'] == k and r['status'] in ok and r['date'] > mine[g] for r in read(LIVE+'latest')['data']['results']))
    for g in ('star', 'power', 'supreme'): look(g, lambda: max(r['date'] for r in get(LIVE+f'games/toto_{g}?limit=1')['data']['results']) > mine[g])
    return sorted(set(out))
