/* The 盲派 luck index on the gut feeling pages: does the draw's day bring wealth (财) to the member's own side of the chart? Out of 100, beside
   the traditional index in bazi.js. The ideas are 盲派 ones: 宾主 (day and hour are the host's, year and month the guest's), 合 冲 穿 between
   branches, 财库, and 拱夹暗带 (a branch implied by two pillars). 盲派 reads a chart by judgment; this fixed rule and its points are our own simple
   version, set by its spread over made-up charts and never compared with a draw's result. Worked out in the browser, saved nowhere. Needs bazi.js; tests/test_blind_luck.js. */
var BlindLuck = (() => {
  const mod = (a, n) => (a % n + n) % n, EL = b => Bazi.CYCLE.indexOf(Bazi.cell(b).branchEl), START = 50;
  const LU = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0];                              // 禄, by day stem from 甲
  const STORE = [7, 10, 10, 1, 4];                                         // the 库 of wood, fire, earth (kept with fire), metal and water
  // 拱 and 夹 need two pillars with the same stem: 拱 implies the middle of a 三合 from its two ends, 夹 the branch between two that are one apart.
  // 暗带: two pillars two steps apart in the cycle of sixty carry the one between them, as 甲子 and 丙寅 carry 乙丑. Returns the implied branch, or -1.
  function implied(p, q) {
    const a = p % 12, b = q % 12, d = mod(b - a, 12);
    if (mod(q - p, 60) === 2 || mod(p - q, 60) === 2 || p % 10 === q % 10 && (d === 2 || d === 10)) return ((d === 2 ? a : b) + 1) % 12;
    if (p % 10 !== q % 10 || d !== 4 && d !== 8) return -1;
    const mid = ((d === 8 ? a : b) + 4) % 12; return mid % 3 === 0 ? mid : -1;
  }
  function against(pillars, theirs) {
    const stem = pillars[2] % 10, me = stem >> 1, day = theirs[2], s = day % 10 >> 1, b = day % 12, wealth = (me + 2) % 5, signs = [], add = (kind, points, more = {}) => signs.push({kind, points, ...more});
    // What the day itself brings: 财, 食伤 (which makes 财) or 比劫 (which takes it).
    [['stem', s], ['branch', EL(b)]].forEach(([part, e]) => { const k = mod(e - me, 5); if (k === 2) add('wealth', 10, {part}); if (k === 1) add('source', 3, {part}); if (k === 0) add('rival', -12, {part}); });
    if (stem % 2 === 0 && mod(day % 10 - stem, 10) === 5) add('take', 8);                      // the day master combines with the day's 财
    const branches = pillars.map(p => p % 12);
    branches.forEach((c, i) => {
      const host = i > 1, x = mod(c - b, 12);
      if (x === 6 && c === STORE[wealth]) add('open', host ? 14 : 7, {i, host});               // a clash opens the 财库
      else if (x === 6 && c === LU[stem]) add('hurt', host ? -14 : -7, {i, host});             // a clash on the member's own 禄
      else if (x === 6 && host) add('clash', -6, {i, host});
      if ((c + b) % 12 === 1) add('join', host ? 8 : 2, {i, host});                           // 六合
      if (mod(c - b, 4) === 0 && x && (c % 3 === 0 || b % 3 === 0)) add('half', host ? 6 : 2, {i, host});       // half a 三合, with its middle
      if ((c + b) % 12 === 7) add('pierce', host ? -16 : -6, {i, host});                       // 穿, also called 六害
    });
    // 拱夹暗带: the day and a pillar on the host's side imply a 财 branch that isn't in sight. Once at most.
    for (let i = pillars.length - 1; i > 1; i--) { const c = implied(pillars[i], day); if (c >= 0 && EL(c) === wealth && c !== b && !branches.includes(c)) { add('hidden', 8, {i, host: true, branch: c}); break; } }
    const score = Math.max(0, Math.min(100, START + signs.reduce((t, x) => t + x.points, 0)));
    return {score, verdict: score >= LuckIndex.LUCKY ? 'lucky' : score < LuckIndex.UNLUCKY ? 'unlucky' : 'even', signs, theirs, wealth: Bazi.CYCLE[wealth]};
  }
  return {against, implied, START, on: (pillars, date) => against(pillars, Bazi.chart(date, '18:30').pillars)};
})();
window.BlindLuck = BlindLuck;
