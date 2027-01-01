"""Starts the after-draw update when one is owed. clock.yml runs this every 10 minutes.

GitHub's timer often starts runs hours late or drops them, so the update can't rely on one exact minute. An update is owed
when none has worked, or is on its way, since the latest slot below. A missed slot is made up at the next chance.
Starting late is safe: the update saves picks only for a draw that hasn't closed (see check_picks.py).

Usage: python agent/clock.py      (in GitHub Actions; needs GH_TOKEN and GITHUB_REPOSITORY)
"""
import datetime as dt, json, os, urllib.request

SGT = dt.timezone(dt.timedelta(hours=8))
# Four times after a 6:30pm draw (TOTO's numbers are out at about 6:43pm, 4D's at 6:52pm and TOTO's prize amounts at 7:10pm; a 4D source can be late), after the evening's other results, the morning after in case one was late, and twice before a 6:30pm draw,
# so members' new methods have numbers in time.
SLOTS = [dt.time(9, 37), dt.time(15, 7), dt.time(17, 7), dt.time(18, 42), dt.time(18, 52), dt.time(19, 2), dt.time(19, 22), dt.time(19, 52), dt.time(20, 22), dt.time(22, 37)]
SPECIAL = [dt.time(21, 42), dt.time(21, 52), dt.time(22, 2), dt.time(22, 17)]      # more on the days in schedule.json: New Year and Hong Bao draws are at 9:30pm
TRIES = 3                       # failed runs for one slot before waiting for the next slot


def special():
    with open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'schedule.json')) as f: return set(json.load(f).values())


def slot(now):
    """The latest slot that has passed."""
    now = now.astimezone(SGT); days = [now.date()-dt.timedelta(days=d) for d in (0, 1)]
    return max(t for d in days for s in SLOTS+SPECIAL*(str(d) in special()) for t in [dt.datetime.combine(d, s, SGT)] if t <= now)


def owed(runs, now):
    since = [r for r in runs if dt.datetime.fromisoformat(r['created_at'].replace('Z', '+00:00')) >= slot(now)]
    if any(r['status'] != 'completed' or r['conclusion'] == 'success' for r in since): return False
    return sum(r['conclusion'] != 'cancelled' for r in since) < TRIES


def api(path, body=None):
    q = urllib.request.Request(f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}/actions/workflows/update.yml/{path}", body and json.dumps(body).encode(),
                               {'Authorization': f"Bearer {os.environ['GH_TOKEN']}", 'Accept': 'application/vnd.github+json'})
    with urllib.request.urlopen(q, timeout=60) as r: return json.loads(r.read() or 'null')


if __name__ == '__main__':
    now = dt.datetime.now(SGT)
    if owed(api('runs?branch=main&per_page=50')['workflow_runs'], now): api('dispatches', dict(ref='main')); print(f'started the update owed since {slot(now):%d %b %H:%M}')
    else: print(f'nothing owed since {slot(now):%d %b %H:%M}')
