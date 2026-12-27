/* 八字, the Four Pillars of a birth date and time. Worked out in the browser, so the date and time are never sent anywhere.
   A pillar is a number from 0 (甲子) to 59 (癸亥). The year turns at 立春 and the month at each solar term, from the Sun's
   position. The day turns at midnight; from 11pm the hour pillar takes the next day's stem. Same calendar rules as the
   agent's own BaZi method (toto/metaphysical/streams.py); tests/test_bazi.py compares the two. */
const Bazi = (() => {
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
  // What the pillars say: the element of each character, the day master, and the lucky element by the agent's own rule.
  function read(pillars) {
    const cells = pillars.map(p => ({stem: STEMS[p % 10], branch: BRANCHES[p % 12], stemEl: CYCLE[p % 10 >> 1], branchEl: CYCLE[BRANCH_EL[p % 12]]}));
    const els = cells.flatMap(c => [c.stemEl, c.branchEl]), me = CYCLE.indexOf(cells[2].stemEl), mother = CYCLE[mod(me - 1, 5)];
    const support = els.filter(e => e === CYCLE[me] || e === mother).length, strong = support >= els.length / 2;
    return {cells, count: Object.fromEntries(CYCLE.map(e => [e, els.filter(x => x === e).length])), master: CYCLE[me], strong, lucky: strong ? CYCLE[(me + 1) % 5] : mother};
  }
  return {chart, read, DIGITS, CYCLE};
})();
