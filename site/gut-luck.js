/* The luck side of the gut feeling test: how often fair draws would do as well. Used by gut.js and tests/test_gut.js. */
const GutLuck = (() => {
  const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  // ONE: the chance of 0, 1, 2... matches with one pick in one draw.
  const game = (ONE, MEAN) => {
    // Exact chance of this many matches or more in this many draws, for one person.
    function person(draws, matches) {
      let p = [1];
      for (let d = 0; d < draws; d++) { const q = Array(p.length + ONE.length - 1).fill(0); p.forEach((x, i) => ONE.forEach((y, k) => { q[i + k] += x * y; })); p = q; }
      return Math.min(1, p.slice(matches).reduce((a, x) => a + x, 0));
    }
    // The same for everyone's picks added up. spread is their variance, worked out by the database from who chose the same numbers.
    function group(picks, matches, spread) {
      if (!(spread > 0)) return 1;
      const z = (matches - picks * MEAN) / Math.sqrt(spread), t = 1 / (1 + .2316419 * Math.abs(z)), tail = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
      return z >= 0 ? tail : 1 - tail;
    }
    return {MEAN, ONE, person, group, ENOUGH: 20, BAR: .01};
  };
  return {...game([0, 1, 2, 3, 4, 5, 6].map(k => C(6, k) * C(43, 6 - k) / C(49, 6)), 36 / 49),
    FOUR: game([0, 1, 2, 3, 4].map(k => C(4, k) * .1 ** k * .9 ** (4 - k)), .4)};      // 4D: digits in the right place of the 1st prize
})();
if (typeof module !== 'undefined') module.exports = GutLuck; else self.GutLuck = GutLuck;       // the second for the agents' connector (supabase/functions/mcp/site.ts)
