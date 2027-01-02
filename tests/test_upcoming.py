"""python tests/test_upcoming.py   Special draws: when the next draw is, and noticing new results."""
import datetime as dt, json, os, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'agent')); import upcoming as U

hobeh = lambda **k: dict(upcoming=dict(toto=dict(drawDate='2027-01-01', drawTime='21:30'), fourD=dict(drawDate='2027-01-02', drawTime='18:30')), toto=[dict(draw_no=4248, additional=38)], fourD=[dict(draw_no=5581)], **k)
everest = dict(nextDraw=dict(nextDrawDate='Mon, 04 Jan 2027', nextDrawTime='18:30'), draws=[dict(drawNumber=4248, additionalNumber=38)])
def web(pages):
    def get(url):
        for k, v in pages.items():
            if k in url: return v
        raise OSError('no network in the test')
    return get
told = U.announced(web(dict(hobeh=hobeh(), TheEverest=everest))); assert told == {'toto': ('2027-01-04', '18:30'), '4d': ('2027-01-02', '18:30')}      # the source that is further on
assert U.announced(web({})) == {} and U.announced(web(dict(hobeh=dict(upcoming=dict(toto=dict(drawDate='soon', drawTime='21:30'), fourD=dict(drawDate='2027-01-02', drawTime='18:30')))))) == {'4d': ('2027-01-02', '18:30')}

at = lambda d, h, m=0: dt.datetime(2027, 1, d, h, m, tzinfo=U.SGT)
with tempfile.TemporaryDirectory() as t:
    f = os.path.join(t, 's.json'); day = lambda d: dt.date(2027, 1, d); kept = lambda: U.load(f)
    def write(path, text):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w') as g: g.write(text)
    put = lambda x: write(f, json.dumps(x))
    put({}); assert U.plan(f, 4249, '2027-01-01', day(4), ('2027-01-04', '18:30'), at(1, 22)) == (day(4), False) and kept() == {}                       # a usual day needs no line
    assert U.plan(f, 4249, '2027-01-01', day(4), ('2027-01-05', '21:30'), at(1, 22)) == (day(5), False) and kept() == {'4249': '2027-01-05 21:30'} and U.when(f, 4249) == dict(time='21:30') and U.when(f, 4250) == {}
    assert U.plan(f, 4249, '2027-01-01', day(4), None, at(1, 22)) == (day(5), False)                                                                    # kept when no source can be read
    assert U.plan(f, 4249, '2027-01-01', day(4), ('2027-01-04', '18:30'), at(1, 23)) == (day(4), False) and kept() == {}                                 # a corrected day
    put({'4248': '2027-01-01 21:30'}); old = ('2027-01-01', '21:30')
    assert U.plan(f, 4249, '2027-01-01', day(4), old, at(1, 21, 50)) == (day(4), True) and U.plan(f, 4249, '2027-01-01', day(4), old, at(2, 0, 31)) == (day(4), False)      # not announced yet: wait, but not for ever
    assert U.plan(f, 4249, '2027-01-01', day(4), None, at(1, 21, 50)) == (day(4), False) and U.plan(f, 4249, '2027-01-01', day(4), ('2037-01-01', '21:30'), at(2, 9)) == (day(4), False)
    put({'4248': '2027-01-01'}); assert U.plan(f, 4248, '2026-12-28', dt.date(2026, 12, 31), None, at(1, 9)) == (day(1), False) and U.when(f, 4248) == {}   # a line by hand without a time

    root = lambda *a: os.path.join(t, *a); now = lambda **more: U.news(web({'hobeh': hobeh(), 'TheEverest': everest, **more}), root)
    def files(toto, four, my, *picks):
        write(root('toto', 'toto_results_clean.csv'), f'draw_number,date\n{toto}\n'); write(root('fourd', 'results.csv'), f'draw,date\n{four}\n')
        for g in ('magnum', 'damacai', 'sportstoto', 'star', 'power', 'supreme'): write(root('malaysia', 'results', g+'.csv'), f'date,win\n{my},x\n')
        for x in picks: write(root(*x.split('/')), '{}')
    files('4247,2026-12-28', '5581,2026-12-30', '2026-12-30', 'picks/4248.json', 'fourd/picks/5582.json'); assert now() == ['TOTO']
    files('4248,2027-01-01', '5581,2026-12-30', '2026-12-30'); assert now() == ['next TOTO']
    files('4248,2027-01-01', '5581,2026-12-30', '2026-12-30', 'picks/4249.json'); assert now() == []
    live = lambda status: {'v1/latest': dict(data=dict(results=[dict(operator='magnum', date='2027-01-02', status=status), dict(operator='sg', date='2027-01-02', draw_no='5582', status=status)]))}
    assert now(**live('checked')) == ['4D', 'magnum'] and now(**live('verifying')) == []
    app = lambda n: U.news(web({'SG-Data/HEAD/4d': dict(draws=[dict(drawNumber=n)]), 'hobeh': hobeh(), 'TheEverest': everest}), root); assert app(5582) == ['4D'] and app(5581) == []      # the results app's open data
    assert now(toto_star=dict(data=dict(results=[dict(date='2027-01-02')]))) == ['star'] and U.news(web({}), root) == []
print('upcoming: all passed')
