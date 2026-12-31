/* The 八字 luck index on the gut feeling pages: a member's saved pillars against a draw's own four pillars, out of 100.
   Worked out in the browser. It starts at 50 and each sign adds or takes away points. The signs are traditional; the points are
   our own and were fixed before looking at any draw. It isn't used by any method. Needs bazi.js; tests/test_luck_index.js. */
const LuckIndex = (() => {
  // The draw day counts most: three times the year, month or hour in the elements, and heavier for the member's own day branch.
  const WEIGHT = [1, 1, 3, 1], LUCKY = 60, UNLUCKY = 40, mod = (a, n) => (a % n + n) % n;
  const NOBLE = ['丑未', '子申', '亥酉', '亥酉', '丑未', '子申', '丑未', '午寅', '巳卯', '巳卯'];      // 天乙贵人, by day stem from 甲
  function branches(a, b) {
    if (mod(a - b, 12) === 6) return ['clash', -12, -18];                       // 六冲
    if ((a + b) % 12 === 1) return ['pair', 8, 12];                             // 六合
    if (mod(a - b, 4) === 0 && a !== b) return ['trio', 4, 6];                  // two of a 三合
    if ((a + b) % 12 === 7) return ['harm', -6, -10];                            // 六害
    return null;
  }
  function against(pillars, theirs) {
    const {strong, master} = Bazi.read(pillars), me = Bazi.CYCLE.indexOf(master), stem = pillars[2] % 10, day = theirs[2], signs = [];
    // A strong day master is helped by the three elements that drain it, a weak one by the two that support it.
    // The good and bad steps differ so that both kinds of chart average the same.
    const good = (strong ? [1, 2, 3] : [4, 0]).map(k => Bazi.CYCLE[(me + k) % 5]), [up, down] = strong ? [2, -3] : [3, -2];
    let sum = 0, helpful = 0;
    theirs.forEach((p, i) => { const c = Bazi.cell(p); for (const e of [c.stemEl, c.branchEl]) { const ok = good.includes(e); helpful += ok; sum += WEIGHT[i] * (ok ? up : down); } });
    signs.push({kind: 'elements', helpful, good, points: Math.round(sum * 8 / 12)});
    const gap = mod(day % 10 - stem, 10);
    if (gap === 5) signs.push({kind: 'bond', mine: stem, points: 8});          // 五合
    if (gap === 6) signs.push({kind: 'attack', mine: stem, points: -8});        // 七杀
    if (NOBLE[stem].includes(Bazi.cell(day).branch)) signs.push({kind: 'noble', points: 8});
    pillars.forEach((p, i) => { const x = branches(p % 12, day % 12); if (x) signs.push({kind: x[0], i, points: x[i === 2 ? 2 : 1]}); });
    const score = Math.max(0, Math.min(100, 50 + signs.reduce((s, x) => s + x.points, 0)));
    return {score, verdict: score >= LUCKY ? 'lucky' : score < UNLUCKY ? 'unlucky' : 'even', signs, theirs};
  }
  // date: the draw's day, '2027-01-01'. Draws start at 6.30pm.
  return {against, on: (pillars, date) => against(pillars, Bazi.chart(date, '18:30').pillars), LUCKY, UNLUCKY};
})();
window.LuckIndex = LuckIndex;
