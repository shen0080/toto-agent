"""python3 tests/test_bazi.py - the pillars worked out in the browser against lunar_python and the agent's own rule. Needs node."""
import datetime as dt, json, os, random, subprocess, sys
from zoneinfo import ZoneInfo
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [os.path.join(ROOT, 'agent'), os.path.join(ROOT, 'toto', 'metaphysical')]
from lunar_python import Solar
from streams import BRANCHES, STEMS, HE_TU
from bazi import WAYS, draw_element, draw_parts, favour, luck_index, running_luck

rnd = random.Random(1); start = dt.datetime(1920, 1, 1); births = [start+dt.timedelta(minutes=rnd.randrange(106*365*1440)) for _ in range(3000)]
births += [dt.datetime(1990, 6, 1+i//60, 23 if i % 2 else 0, i % 60) for i in range(600)]        # around midnight
draws = [dt.date(2014, 10, 7)+dt.timedelta(days=rnd.randrange(4500)) for _ in births]
js = 'globalThis.window = globalThis;'+open(os.path.join(ROOT, 'site', 'bazi.js')).read()+'''
;const out = JSON.parse(require('fs').readFileSync(0)).map(([d, t, day], i) => {
  const c = Bazi.chart(d, t), luck = Bazi.luck(d, t, i % 2 === 0), p = i % 5 ? c.pillars : c.pillars.slice(0, 3), x = Bazi.draw(p, i % 7 ? luck : null, day);
  return [c.pillars, c.unsure, luck, x.theirs, x.era && x.era.pillar, x.lucky, Bazi.read(p).lucky, x.events.length, LuckIndex.on(p, day).score, Object.keys(Bazi.WAYS).map(w => Bazi.lucky(w, p, i % 7 ? luck : null, day))]; });
console.log(JSON.stringify({out, digits: Bazi.DIGITS}));'''
got = json.loads(subprocess.run(['node', '-e', js], input=json.dumps([[f'{b:%Y-%m-%d}', f'{b:%H:%M}', str(d)] for b, d in zip(births, draws)]), capture_output=True, text=True, check=True).stdout)
name = lambda i: STEMS[i % 10]+BRANCHES[i % 12]
unsure, moved, tight, turned = 0, 0, 0, [0]*len(WAYS)
for i, (b, day, (p, near, luck, theirs, era, el, own, events, score, ways)) in enumerate(zip(births, draws, got['out'])):
    c = b.replace(tzinfo=ZoneInfo('Asia/Singapore')).astimezone(dt.timezone(dt.timedelta(hours=8))).replace(tzinfo=None)   # the calendar's terms are in UTC+8
    term, here = (Solar.fromYmdHms(x.year, x.month, x.day, x.hour, x.minute, 0).getLunar() for x in (c, b))
    cells = [name(x) for x in p]; unsure += near
    assert cells[2:] == [here.getDayInGanZhi(), here.getTimeInGanZhi()], (b, cells)
    assert near or cells[:2] == [term.getYearInGanZhiExact(), term.getMonthInGanZhiExact()], (b, cells)
    if not near:                                                      # 大运: direction, first month and the pillars themselves
        yun = term.getEightChar().getYun(1 if i % 2 == 0 else 0, 2); s = yun.getStartSolar()
        assert luck[0] == (1 if yun.isForward() else -1), b
        gap = abs((dt.date(luck[1]//100, luck[1] % 100, 15)-dt.date(s.getYear(), s.getMonth(), s.getDay())).days)
        assert gap < 22, (b, luck, s.toYmd()); tight += luck[1] == s.getYear()*100+s.getMonth()
        if i % 20 == 0: assert [name((p[1]+luck[0]*k) % 60) for k in range(1, 9)] == [x.getGanZhi() for x in yun.getDaYun(9)[1:]], b
    q, l = p if i % 5 else p[:3], luck if i % 7 else None               # the same answer as the after-draw job
    assert theirs == draw_parts(day)[0] and era == running_luck(q, l, day) and el == draw_element(q, l, day) and own == favour(q), (b, day)
    assert score == luck_index(q, theirs) and ways == [f(q, l, day) for f in WAYS.values()], (b, day, score, ways)
    moved += el != own; turned = [t+(w != el) for t, w in zip(turned, ways)]
assert unsure < 25 and tight > .95*len(births), (unsure, tight)
assert {k: sorted(v) for k, v in got['digits'].items()} == {k: sorted(v) for k, v in HE_TU.items()}
print(f'bazi: {len(births)} births passed, {unsure} too close to a solar term to be sure; the first 大运 month is the same for {tight}, one month apart at most for the rest; the draw moved the element for {moved}; other than my_bazi: {dict(zip(WAYS, turned))}')
