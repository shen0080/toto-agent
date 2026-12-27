/* 八字, the Four Pillars of a birth date and time. Worked out in the browser, so the date and time are never sent anywhere.
   A pillar is a number from 0 (甲子) to 59 (癸亥). The year turns at 立春 and the month at each solar term, from the Sun's
   position. The day turns at midnight; from 11pm the hour pillar takes the next day's stem. Same calendar rules as the
   agent's own BaZi method (toto/metaphysical/streams.py); tests/test_bazi.py compares the two. */
window.Bazi = (() => {
  const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥', CYCLE = ['wood', 'fire', 'earth', 'metal', 'water'];
  const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4], mod = (a, n) => (a % n + n) % n, rad = Math.PI / 180;
  const DIGITS = {water: [1, 6], fire: [2, 7], wood: [3, 8], metal: [4, 9], earth: [0, 5]};         // the Hetu's number pairs
  // The Sun's apparent longitude in degrees, good to about 0.01, or 15 minutes of time (Meeus, chapter 25).
  function sun(ms) {
    const T = (ms / 864e5 + 2440587.5 - 2451545) / 36525, M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * rad;
    const C = (1.914602 - 0.004817 * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
    return mod(280.46646 + 36000.76983 * T + 0.0003032 * T * T + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * rad), 360);
  }
  // Singapore's clocks were not always 8 hours ahead of UTC, so ask the browser's time zone table.
  const zone = new Intl.DateTimeFormat('en-US', {timeZone: 'Asia/Singapore', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'});
  const clock = ms => { const p = Object.fromEntries(zone.formatToParts(ms).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); };
  const instant = (y, m, d, h, i) => { const wall = Date.UTC(y, m - 1, d, h, i); let t = wall - 8 * 36e5; for (let k = 0; k < 2; k++) t += wall - clock(t); return t; };
  function yearMonth(y, m, d, h, i) {
    const lon = sun(instant(y, m, d, h, i)), n = Math.floor(mod(lon - 315, 360) / 30), year = mod((m < 3 && n > 9 ? y - 1 : y) - 4, 60);
    const branch = (n + 2) % 12, stem = (year % 5 * 2 + 2 + n) % 10, past = mod(lon - 315, 30);
    return {year, month: pillar(stem, branch), edge: Math.min(past, 30 - past)};
  }
  const pillar = (s, b) => { let i = s; while (i % 12 !== b) i += 10; return i; };
  // date '1990-02-04', time '10:30' or '' if unknown. unsure: the birth is so close to a solar term that the month pillar could be the other one.
  function chart(date, time) {
    const [y, m, d] = date.split('-').map(Number), [h, i] = time ? time.split(':').map(Number) : [12, 0], a = yearMonth(y, m, d, h, i);
    const day = mod(Date.UTC(y, m - 1, d) / 864e5 + 17, 60), pillars = [a.year, a.month, day];
    if (time) { const b = Math.floor((h + 1) / 2) % 12; pillars.push(pillar(((day + (h > 22)) % 5 * 2 + b) % 10, b)); }
    const unsure = time ? a.edge < 0.03 : yearMonth(y, m, d, 0, 0).month !== yearMonth(y, m, d, 23, 59).month;
    return {pillars, unsure};
  }
  // 大运: ten-year pillars that step forwards or backwards from the month pillar. Every 3 days from the birth to the next
  // solar term (or back to the last one) is one year of life before the first begins. Returns [1 or -1, first month as YYYYMM].
  function luck(date, time, male) {
    const [y, m, d] = date.split('-').map(Number), [h, i] = time ? time.split(':').map(Number) : [12, 0], t = instant(y, m, d, h, i);
    const way = (yearMonth(y, m, d, h, i).year % 2 === 0) === male ? 1 : -1, past = mod(sun(t) - 315, 30);
    let gap = way > 0 ? 30 - past : past, term = t + way * gap * 1.0146 * 864e5;
    const target = mod(sun(t) + way * gap, 360);
    for (let k = 0; k < 4; k++) term += (mod(target - sun(term) + 180, 360) - 180) * 1.0146 * 864e5;
    const start = new Date(Date.UTC(y, m - 1, d, h, i) + Math.abs(term - t) * 365.25 / 3);
    return [way, start.getUTCFullYear() * 100 + start.getUTCMonth() + 1];
  }
  const months = ym => Math.floor(ym / 100) * 12 + ym % 100;
  // The 大运 running in month ym: its pillar, its number from 0 and its first month. Null before the first one.
  function era(pillars, luck, ym) {
    const n = luck ? Math.floor((months(ym) - months(luck[1])) / 120) : -1; if (n < 0) return null;
    return {n, pillar: mod(pillars[1] + luck[0] * (n + 1), 60), from: luck[1] + n * 1000};
  }
  // ---------- which element to favour; the same rule runs in agent/bazi.py ----------
  // Count the elements of the member's characters, the running 大运 and the draw's own 八字, whose year pillar is the 流年.
  // A branch of the member's that clashes (六冲) with one of the others is left out. If it combines instead (六合, or 五合 for
  // stems other than the day master), it counts as the element the pair makes. If the day master and the element that feeds it
  // make up half or more, it is strong, and the scarcest of the three elements that drain it is favoured. If not, the scarcer
  // of the two that support it. Our own simple version of the tradition, fixed before it was tried on any draw.
  const HE = [2, 2, 0, 1, 3, 4, 2, 2, 4, 3, 1, 0];
  function favour(pillars, others = []) {
    const count = [0, 0, 0, 0, 0], events = [], me = pillars[2] % 10 >> 1;
    pillars.forEach((p, i) => {
      const s = p % 10, b = p % 12, meet = f => others.findIndex(f);
      let j = i === 2 ? -1 : meet(o => Math.abs(o % 10 - s) === 5);
      if (j >= 0) events.push({kind: 'combine', part: 'stem', i, j, el: CYCLE[(s % 5 + 2) % 5]});
      count[j >= 0 ? (s % 5 + 2) % 5 : s >> 1]++;
      if ((j = meet(o => (o + b) % 12 === (2 * b + 6) % 12)) >= 0) return void events.push({kind: 'clash', part: 'branch', i, j});
      if ((j = meet(o => (o + b) % 12 === 1)) >= 0) events.push({kind: 'combine', part: 'branch', i, j, el: CYCLE[HE[b]]});
      count[j >= 0 ? HE[b] : BRANCH_EL[b]]++;
    });
    for (const o of others) { count[o % 10 >> 1]++; count[BRANCH_EL[o % 12]]++; }
    const strong = 2 * (count[me] + count[(me + 4) % 5]) >= count.reduce((a, b) => a + b);
    const pick = (strong ? [1, 2, 3] : [4, 0]).map(k => (me + k) % 5).reduce((a, b) => count[b] < count[a] ? b : a);
    return {lucky: CYCLE[pick], strong, events, count: Object.fromEntries(CYCLE.map((e, i) => [e, count[i]]))};
  }
  const cell = p => ({stem: STEMS[p % 10], branch: BRANCHES[p % 12], stemEl: CYCLE[p % 10 >> 1], branchEl: CYCLE[BRANCH_EL[p % 12]]});
  // The member's chart on its own, and against a draw (they start at 6.30pm).
  const read = pillars => ({cells: pillars.map(cell), master: CYCLE[pillars[2] % 10 >> 1], ...favour(pillars)});
  function draw(pillars, luck, date) {
    const theirs = chart(date, '18:30').pillars, now = era(pillars, luck, +date.slice(0, 7).replace('-', ''));
    return {era: now, theirs, ...favour(pillars, now ? [now.pillar, ...theirs] : theirs)};
  }
  return {chart, luck, era, favour, read, draw, cell, DIGITS, CYCLE};
})();
