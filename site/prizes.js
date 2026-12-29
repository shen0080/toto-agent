/* What a bet costs and wins, in S$. The same rules as agent/money_score.py and fourd/bets.py; tests/test_prizes.py compares them.
   Results come from results.json. A prize is null while Singapore Pools' amount for its group isn't published yet. */
const Prizes = (() => {
  const C = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return Math.round(r); };
  const FIXED = {5: 50, 6: 25, 7: 10}, GROUP = {'6': 1, '5+': 2, '5': 3, '4+': 4, '4': 5, '3+': 6, '3': 7};
  // How many of a TOTO bet's six-number combinations win each prize group. Five numbers are a System Roll.
  function groups(t, win, extra) {
    const m = t.filter(n => win.includes(n)).length, a = t.includes(extra) ? 1 : 0, other = t.length - m - a, out = {};
    const add = (k, x, n) => { const g = GROUP[k + (x ? '+' : '')]; if (g && n > 0) out[g] = (out[g] || 0) + n; };
    if (t.length === 5) { add(m + 1, a, 6 - m); add(m, 1, 1 - a); add(m, a, 44 - (6 - m) - (1 - a)); }        // the rolling number: a winning one, the additional one, or neither
    else for (let k = 3; k <= 6; k++) for (let x = 0; x <= a; x++) add(k, x, C(m, k) * C(other, 6 - k - x));
    return out;
  }
  function toto(numbers, r) {
    const g = groups(numbers, r.win, r.extra); let prize = 0;
    for (const [k, n] of Object.entries(g)) { const each = FIXED[k] || r.shares?.[k]; prize = each && prize !== null ? prize + n * each : null; }
    return {groups: g, prize, matches: numbers.filter(n => r.win.includes(n)).length, extra: numbers.includes(r.extra)};
  }
  const TIERS = ['first', 'second', 'third', 'starter', 'consolation'], BIG = [2000, 1000, 490, 250, 60], SMALL = [3000, 2000, 800, 0, 0];
  const IBET = {24: [83, 41, 20, 10, 3], 12: [166, 83, 40, 20, 6], 6: [335, 168, 85, 41, 10], 4: [500, 250, 127, 62, 15]};
  const orders = s => s.length < 2 ? [s] : [...new Set([...s].flatMap((d, i) => orders(s.slice(0, i) + s.slice(i + 1)).map(r => d + r)))];
  function fourD(number, bet, r) {
    const all = orders(number), one = all.length === 1, exact = bet === 'big' || bet === 'small', covered = exact ? [number] : all;
    const pays = bet === 'small' ? SMALL : bet === 'ibet' && !one ? IBET[all.length] : BIG;
    const hits = TIERS.map(t => [r[t]].flat().filter(n => covered.includes(n)).length);
    return {prize: hits.reduce((s, h, i) => s + h * pays[i], 0), hits: Object.fromEntries(TIERS.map((t, i) => [t, pays[i] ? hits[i] : 0]).filter(x => x[1]))};
  }
  const cost = (game, bet, numbers) => game === 'toto' ? (bet === 'roll' ? 44 : C(+bet, 6)) : bet === 'system' ? orders(numbers[0]).length : 1;
  // One saved bet against its draw's result: {prize for all units, ...what it matched}
  function score(b, r) {
    const s = b.game === 'toto' ? toto(b.numbers.map(Number), r) : fourD(b.numbers[0], b.bet, r);
    return {...s, prize: s.prize === null ? null : s.prize * b.units};
  }
  return {toto, fourD, orders, cost, score};
})();
if (typeof module !== 'undefined') module.exports = Prizes;
