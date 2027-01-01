"""python tests/test_clock.py   The clock that makes up missed updates, and the last check before picks are saved."""
import datetime as dt, os, subprocess, sys, tempfile, json
AGENT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'agent'); sys.path.insert(0, AGENT)
from clock import SGT, TRIES, called_for, owed, slot
from check_picks import problems

at = lambda h, m=0, d=30: dt.datetime(2026, 12, d, h, m, tzinfo=SGT)
def run(t, status='completed', conclusion='success'): return dict(created_at=t.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), status=status, conclusion=conclusion)

# the latest slot, also across midnight and from a clock in another time zone
assert slot(at(17, 6)) == at(15, 7) and slot(at(17, 7)) == at(17, 7) and slot(at(18, 53)) == at(18, 52) and slot(at(19, 21)) == at(19, 2) and slot(at(0, 30)) == at(22, 37, 29) and slot(at(18).astimezone(dt.timezone.utc)) == at(17, 7)
# a new result starts an update at any hour, but not while one runs and not without end
new = lambda: ['TOTO']; assert called_for([run(at(20, 30))], at(21, 45), new) == new() and not called_for([run(at(20, 30))], at(21, 45), list)
assert not called_for([run(at(21, 40), 'in_progress', None)], at(21, 45), new) and called_for([run(at(21, 20))]*3, at(21, 45), new) and not called_for([run(at(21, 20))]*4, at(21, 45), new) and called_for([run(at(20, 50))]*4, at(21, 45), new)
# owed until a run works, however late the chance comes
assert owed([], at(18)) and owed([run(at(16))], at(17, 10)) and not owed([run(at(16))], at(17)) and owed([run(at(17, 30, 29))], at(2, 0))
assert not owed([run(at(17, 10))], at(18, 20)) and not owed([run(at(17, 10), 'in_progress', None)], at(17, 20)) and not owed([run(at(17, 10), 'queued', None)], at(17, 20))
# a cancelled run is made up; a failing one is tried again, but not all evening
assert owed([run(at(17, 10), conclusion='cancelled')]*5, at(17, 30)) and owed([run(at(17, 10), conclusion='failure')]*(TRIES-1), at(17, 30))
assert not owed([run(at(17, 10), conclusion='failure')]*TRIES, at(17, 50)) and owed([run(at(17, 10), conclusion='failure')]*TRIES, at(22, 40))

picks = lambda f: dict(date='2026-12-30')
assert not problems(['A\tpicks/4248.json', 'A\tfourd/picks/5581.json', 'M\tstate.json', 'M\tpicks/extra/4247.json'], picks, at(18, 29))
assert len(problems(['A\tpicks/4248.json', 'A\tfourd/picks/5581.json'], picks, at(18, 30))) == 2
assert len(problems(['A\tmalaysia/picks/star/20261230.json', 'A\tmalaysia/picks/magnum/20261230.json', 'A\tmalaysia/results/star.csv'], picks, at(18, 30))) == 2 and problems(['M\tmalaysia/picks/star/20261230.json'], picks, at(9))
assert problems(['M\tpicks/4247.json'], picks, at(9)) and problems(['D\tfourd/picks/5581.json'], picks, at(9))

# the same on a real repository
with tempfile.TemporaryDirectory() as t:
    go = lambda *a: subprocess.run(a, cwd=t, capture_output=True, text=True)
    def write(f, day):
        with open(os.path.join(t, f), 'w') as g: json.dump(dict(date=day), g)
        go('git', 'add', '-A'); return go(sys.executable, os.path.join(AGENT, 'check_picks.py'))
    go('git', 'init'); os.makedirs(os.path.join(t, 'picks'))
    assert write('picks/2.json', '2999-01-01').returncode == 0
    go('git', '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-m', 'x')
    r = write('picks/2.json', '2999-01-02'); assert r.returncode == 1 and 'must not change' in r.stderr, r
    go('git', 'reset', '--hard'); r = write('picks/3.json', '2020-01-01'); assert r.returncode == 1 and 'closed' in r.stderr, r
print('clock: all passed')
