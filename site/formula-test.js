/* Tries a member's formula on past Singapore TOTO draws. Each pick sees only the draws before it, and the draws set aside (4143 to 4246) are never scored.
   The sums are the ones in malaysia/past_test.py; tests/test_formula.js compares them. As a worker (new Worker('formula-test.js')) it does the slow part off the page:
     in {code, rows, methods, ties}, out {done, of} while it runs, then {lists} or {error}. methods: {draw: {name: its six numbers}}. ties: {draw: the balls in the order that settles equal scores}. */
const FormulaTest = (() => {
  const FIRST = 3095, LAST = 4142;
  const C = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  /** Every ball, best first, for every past draw of the test, as [draw, [49 balls]]. */
  function lists(code, rows, methods = {}, step = () => {}, ties = {}) {
    const all = Formula.past(rows), at = rows.findIndex(r => r[0] === FIRST), end = rows.findIndex(r => r[0] === LAST) + 1, out = [];
    for (let i = at; i < end; i++) { out.push([rows[i][0], Formula.pick(code, {draws: Object.freeze(all.slice(0, i)), next: Formula.coming(rows[i][0], rows[i][1]), methods: methods[rows[i][0]], ties: ties[rows[i][0]]})]); if (!(out.length % 20)) step(out.length, end - at); }
    return out;
  }
  // The share of random pickers, in %, that win less often than this in n draws; those that win as often count half.
  function beats(n, luck, wins) {
    const p = luck / n, log = [0]; for (let i = 1; i <= n; i++) log.push(log[i - 1] + Math.log(i));
    const x = k => Math.exp(log[n] - log[k] - log[n - k] + k * Math.log(p) + (n - k) * Math.log1p(-p)); let s = 0; for (let k = 0; k < wins; k++) s += x(k);
    return Math.round(Math.min(100, 100 * (s + x(wins) / 2)) * 1e4) / 1e4;
  }
  /** The same result as past_test.py gives for a saved method. amounts: {draw: {prize group: dollars}} for groups 1 to 4. */
  function score(found, rows, bet, amounts) {
    const by = new Map(rows.map(r => [r[0], r])), won = []; let chance = 0; for (let k = 3; k <= 6; k++) chance += C(6, k) * C(43, bet - k) / C(49, bet);
    for (const [d, list] of found) {
      const [, date, win, extra] = by.get(d), t = list.slice(0, bet).sort((a, b) => a - b), hit = t.filter(n => win.includes(n)); if (hit.length < 3) continue;
      won.push([d, date, t, Prizes.toto(t, {win, extra, shares: amounts[d]}).prize, [hit, t.includes(extra) ? extra : null]]);
    }
    const n = found.length, luck = Math.round(n * chance * 10) / 10, waiting = won.filter(w => w[3] === null).length;
    return {draws: n, first: by.get(found[0][0])[1], last: by.get(found[n - 1][0])[1], wins: won.length, luck, beats: beats(n, luck, won.length), spent: n * C(bet, 6), waiting,
      won: waiting ? null : won.reduce((s, w) => s + w[3], 0), best: [...won].sort((a, b) => (a[3] === null) - (b[3] === null) || b[3] - a[3]).slice(0, 3)};
  }
  return {lists, score, beats};
})();
if (typeof importScripts === 'function') {
  importScripts('formula.js');
  onmessage = e => { try { postMessage({lists: FormulaTest.lists(e.data.code, e.data.rows, e.data.methods, (done, of) => postMessage({done, of}), e.data.ties)}); } catch (x) { postMessage({error: x.message}); } };
} else if (typeof module !== 'undefined') { global.Formula = require('./formula.js'); global.Prizes = require('./prizes.js'); module.exports = FormulaTest; }
