"""Starts the after-draw update when one is owed. clock.yml runs this every 10 minutes.

GitHub's timer often starts runs hours late or drops them, so the update can't rely on one exact minute. An update is owed
when none has worked, or is on its way, since the latest slot below, or when a source has a result the site lacks.
A missed slot is made up at the next chance.
Starting late is safe: the update saves picks only for a draw that hasn't closed (see check_picks.py).

Usage: python agent/clock.py      (in GitHub Actions; needs GH_TOKEN and GITHUB_REPOSITORY)
"""
import datetime as dt, json, os, urllib.request
import upcoming

SGT = dt.timezone(dt.timedelta(hours=8))
# Four times after a 6:30pm draw (TOTO's numbers are out at about 6:43pm, 4D's at 6:52pm and TOTO's prize amounts at 7:10pm; a 4D source can be late), after the evening's other results, the morning after in case one was late, and twice before a 6:30pm draw,
# so members' new methods have numbers in time.
SLOTS = [dt.time(9, 37), dt.time(15, 7), dt.time(17, 7), dt.time(18, 42), dt.time(18, 52), dt.time(19, 2), dt.time(19, 22), dt.time(19, 52), dt.time(20, 22), dt.time(22, 37)]
TRIES = 3                       # failed runs for one slot before waiting for the next slot


def slot(now):
    """The latest slot that has passed."""
    now = now.astimezone(SGT); days = [now.date()-dt.timedelta(days=d) for d in (0, 1)]
    return max(t for d in days for s in SLOTS for t in [dt.datetime.combine(d, s, SGT)] if t <= now)


def owed(runs, now):
    since = [r for r in runs if dt.datetime.fromisoformat(r['created_at'].replace('Z', '+00:00')) >= slot(now)]
    if any(r['status'] != 'completed' or r['conclusion'] == 'success' for r in since): return False
    return sum(r['conclusion'] != 'cancelled' for r in since) < TRIES


def called_for(runs, now, news):
    """A source has a result the site lacks, whatever the hour, so special draws need no slots of their own. Not while an update runs, and at most 4 times in 45 minutes, in case an update can't use what it finds."""
    if any(r['status'] != 'completed' for r in runs): return []
    lately = [r for r in runs if r['conclusion'] != 'cancelled' and now-dt.datetime.fromisoformat(r['created_at'].replace('Z', '+00:00')) < dt.timedelta(minutes=45)]
    return news() if len(lately) < 4 else []


def api(path, body=None):
    q = urllib.request.Request(f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}/actions/workflows/update.yml/{path}", body and json.dumps(body).encode(),
                               {'Authorization': f"Bearer {os.environ['GH_TOKEN']}", 'Accept': 'application/vnd.github+json'})
    with urllib.request.urlopen(q, timeout=60) as r: return json.loads(r.read() or 'null')


if __name__ == '__main__':
    now = dt.datetime.now(SGT)
    runs = api('runs?branch=main&per_page=50')['workflow_runs']
    if owed(runs, now): api('dispatches', dict(ref='main')); print(f'started the update owed since {slot(now):%d %b %H:%M}')
    elif new := called_for(runs, now, upcoming.news): api('dispatches', dict(ref='main')); print('started an update, because there is something new for '+', '.join(new))
    else: print(f'nothing owed since {slot(now):%d %b %H:%M}')
