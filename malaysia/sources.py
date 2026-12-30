"""Malaysian results, from public copies that were collected separately. A draw counts when two of them agree on every number,
or when livetoday alone has it and has checked it itself: all of its last 30 draws of each game were right (30 December 2026).

  official    github.com/deadboy18/malaysia-4d       reads the three operators' own sites; 4D only (MIT licence)
  fourdmoon   github.com/hackerworkingacc-glitch/4dnova   the results pages of 4dmoon.com, one file a month; all six games
              github.com/thehendrykhan/4d-analysis   also from 4dmoon.com, so it only stands in when the first one is missing a draw
  livetoday   4dlivetoday.com                        reads the operators' sites and checks them against another archive; all six games (CC BY 4.0)

4D result:   dict(date, first, second, third, starter, consolation), as in fourd/results.csv
Toto result: dict(date, win=[six numbers], bonus=number or None, jackpot=RM or None, jackpot2=RM or None)
"""
import csv, datetime as dt, json, re, urllib.request
from games import FOUR, TOTO

RAW, LIVE = 'https://raw.githubusercontent.com/', 'https://4dlivetoday.com/api/v1/'
MONTHS = {m: i+1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
OFFICIAL = dict(magnum='magnum', sportstoto='sportstoto', damacai='damacai')
MOON = dict(magnum=r'Magnum 4D', sportstoto=r'SportsToto 4D', damacai=r'Damacai 1\+3D')
ANALYSIS = dict(DMC='damacai', MAG='magnum', TOTO='sportstoto')
LIVE_ID = dict(magnum='operators/magnum', damacai='operators/damacai', sportstoto='operators/toto', star='games/toto_star', power='games/toto_power', supreme='games/toto_supreme')
key = lambda date: int(date.replace('-', ''))


def four(date, top, starter, consolation):
    fix = lambda x: re.sub(r'\.0$', '', str(x).strip()).zfill(4) if str(x).strip() else ''    # one source writes 0579 as 579, or as 579.0
    top, s, c = [[fix(x) for x in g] for g in (top, starter, consolation)]
    if len(top) != 3 or len(s) != 10 or len(c) != 10 or not all(re.fullmatch(r'\d{4}', x) for x in top+s+c): return None
    return dict(date=date, first=top[0], second=top[1], third=top[2], starter=sorted(s), consolation=sorted(c))


def money(x): return float(re.sub(r'[^\d.]', '', str(x))) if x and re.search(r'\d', str(x)) else None


def toto(game, date, win, bonus=None, jackpot=None, jackpot2=None):
    g = TOTO[game]; win = sorted(int(x) for x in win); bonus = int(bonus) if g['bonus'] and bonus not in (None, '') else None
    every = win+([bonus] if g['bonus'] else [])
    if len(win) != 6 or None in every or len(set(every)) != len(every) or not all(1 <= x <= g['balls'] for x in every): return None
    return dict(date=date, win=win, bonus=bonus, jackpot=money(jackpot), jackpot2=money(jackpot2) if g['bonus'] else None)


def same(a, b):
    """Jackpot amounts don't have to match: they are only used if a pick ever wins one."""
    return all(a[k] == b[k] for k in a if not k.startswith('jackpot') and k != 'sure')


# ---------- one parser for each source: {game: {date: result}} ----------
def official(text, game):
    out = {}
    for r in csv.DictReader(text.splitlines()):
        x = four(r['date'], [r[f'prize_{i}'] for i in (1, 2, 3)], [r[f'special_{i}'] for i in range(1, 11)], [r[f'consol_{i}'] for i in range(1, 11)])
        if x: out[r['date']] = x
    return {game: out}


def fourdmoon(text):
    out = {g: {} for g in (*MOON, *TOTO)}
    for day, h in json.loads(text).items():
        t = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>|&nbsp;', ' ', h.get('a') or ''))
        for g, name in MOON.items():
            m = re.search(name+r' \(\w+\) (\d+)-(\w+)-(\d+) #\S+ 1st Prize 2nd Prize 3rd Prize (\S+) (\S+) (\S+)(?: Zodiac \S+)? Special (.*?)Consolation ((?:\d{4}|---- ?| )+)', t)
            if not m or f'{m[3]}-{MONTHS.get(m[2], 0):02}-{int(m[1]):02}' != day: continue      # a page for a day without a draw shows an older one
            x = four(day, m.groups()[3:6], [n for n in m[7].split() if n != '----'], [n for n in m[8].split() if n != '----'][:10])
            if x: out[g][day] = x
        m = re.search(r'SportsToto Lotto \(\w+\) (\d+)-(\w+)-(\d+) #\S+ (.*)', t)
        if not m or f'{m[3]}-{MONTHS.get(m[2], 0):02}-{int(m[1]):02}' != day: continue
        for g, name in (('star', 'Star Toto 6/50'), ('power', 'Power Toto 6/55'), ('supreme', 'Supreme Toto 6/58')):
            q = re.search(name+r' ((?:\d+ ){6})(?:\+ ?(\d+) )?(?:Jackpot(?: 1)? RM ([\d,.]+))?(?: Jackpot 2 RM ([\d,.]+))?', m[4]+' ')
            x = q and toto(g, day, q[1].split(), q[2], q[3], q[4])
            if x: out[g][day] = x
    return out


def analysis(text):
    out = {g: {} for g in FOUR}
    for r in json.loads(text):
        x = four(r['d'], r['p'], r['s'], r['c'])
        if x: out[ANALYSIS[r['o']]][r['d']] = x
    return out


def livetoday(text, game):
    out = {}
    for r in json.loads(text)['data']['results']:
        if game in FOUR: x = four(r['date'], [r['first'], r['second'], r['third']], r['special'], r['consolation'])
        else:
            pots = {('2' in k): v for k, v in (r.get('jackpots') or {}).items()}
            x = toto(game, r['date'], r['numbers'], (r.get('bonus') or [None])[0], pots.get(False), pots.get(True))
        if x: out[r['date']] = {**x, 'sure': r.get('status', 'checked') in ('checked', 'history')}      # the Toto games come without a status
    return {game: out}


# ---------- fetching ----------
def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'toto-agent'}), timeout=60) as r: return r.read().decode()


def merge(into, new):
    for g, days in new.items():
        for d, x in days.items(): into.setdefault(g, {}).setdefault(d, x)


def fetch(today, get=get):
    """{source: {game: {date: result}}}. A source that can't be read is left out and the others go on."""
    out = dict(official={}, fourdmoon={}, livetoday={})
    def read(source, url, parse, *a):
        try: merge(out[source], parse(get(url), *a))
        except Exception as e: print(f'{url} failed: {e!r}')
    for g, f in OFFICIAL.items(): read('official', f'{RAW}deadboy18/malaysia-4d/HEAD/data/{f}_draws.csv', official, g)
    for day in (today.replace(day=1)-dt.timedelta(days=1), today): read('fourdmoon', f'{RAW}hackerworkingacc-glitch/4dnova/HEAD/public/data/past/{day:%Y-%m}.json', fourdmoon)
    read('fourdmoon', RAW+'thehendrykhan/4d-analysis/HEAD/data.json', analysis)
    for g, path in LIVE_ID.items(): read('livetoday', f'{LIVE}{path}?limit=30', livetoday, g)
    return out


def special_days(get=get):
    """Tuesdays with a special draw that are announced so far. special.json keeps them in case this can't be read."""
    try: return sorted(x['date'] for x in json.loads(get(LIVE+'schedule'))['data']['schedule'] if x['kind'] == 'special' and any(o['id'] == 'toto' for o in x['operators']))
    except Exception as e: print(f'no list of special draws this time: {e!r}'); return []


def agreed(found, game, date):
    """(result, number of sources that say so), or None while fewer than two agree and no source is sure by itself."""
    seen = [s[game][date] for s in found.values() if date in s.get(game, {})]
    best = max(seen, key=lambda x: sum(same(x, y) for y in seen), default=None)
    n = sum(same(best, y) for y in seen) if best else 0
    if n < 2 and not (len(seen) == 1 and best.get('sure')): return None
    if game in TOTO:                                                                  # the first source that knows a jackpot fills it in
        for k in ('jackpot', 'jackpot2'): best = {**best, k: next((y[k] for y in seen if same(best, y) and y[k]), None)}
    return {k: v for k, v in best.items() if k != 'sure'}, n
