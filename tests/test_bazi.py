"""python3 tests/test_bazi.py - the pillars worked out in the browser against lunar_python and the agent's own rule. Needs node."""
import datetime as dt, json, os, random, subprocess, sys
from zoneinfo import ZoneInfo
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(ROOT, 'agent'), os.path.join(ROOT, 'toto', 'metaphysical')]
from lunar_python import Solar
from streams import BRANCHES, STEMS, HE_TU
from methods import lucky_element

rnd = random.Random(1); start = dt.datetime(1920, 1, 1); births = [start+dt.timedelta(minutes=rnd.randrange(106*365*1440)) for _ in range(6000)]
births += [dt.datetime(1990, 6, 1+i//60, 23 if i % 2 else 0, i % 60) for i in range(600)]        # around midnight
js = open(os.path.join(ROOT, 'site', 'bazi.js')).read()+'''
;const out = JSON.parse(require('fs').readFileSync(0)).map(([d, t]) => { const c = Bazi.chart(d, t), r = Bazi.read(c.pillars), s = Bazi.read(c.pillars.slice(0, 3)); return [c.pillars, c.unsure, r.lucky, s.lucky, r.cells.map(x => x.stem + x.branch)]; });
console.log(JSON.stringify({out, digits: Bazi.DIGITS}));'''
got = json.loads(subprocess.run(['node', '-e', js], input=json.dumps([[f'{b:%Y-%m-%d}', f'{b:%H:%M}'] for b in births]), capture_output=True, text=True, check=True).stdout)
name = lambda i: STEMS[i % 10]+BRANCHES[i % 12]
unsure = 0
for b, (p, near, lucky, lucky3, cells) in zip(births, got['out']):
    c = b.replace(tzinfo=ZoneInfo('Asia/Singapore')).astimezone(dt.timezone(dt.timedelta(hours=8)))   # the calendar's terms are in UTC+8
    term, here = (Solar.fromYmdHms(x.year, x.month, x.day, x.hour, x.minute, 0).getLunar() for x in (c, b))
    assert cells == [name(i) for i in p] and cells[2:] == [here.getDayInGanZhi(), here.getTimeInGanZhi()], (b, cells)
    unsure += near
    assert near or cells[:2] == [term.getYearInGanZhiExact(), term.getMonthInGanZhiExact()], (b, cells, term.getYearInGanZhiExact(), term.getMonthInGanZhiExact())
    assert lucky == lucky_element(cells) and lucky3 == lucky_element(cells[:3]), b
assert unsure < 40, unsure
assert {k: sorted(v) for k, v in got['digits'].items()} == {k: sorted(v) for k, v in HE_TU.items()}
print(f'bazi: {len(births)} births passed, {unsure} too close to a solar term to be sure')
