/* What a bet costs and wins, in the game's own currency. The same rules as agent/money_score.py, fourd/bets.py and malaysia/games.py; tests/test_prizes.py compares them.
   Results come from results.json and my/results.json. A prize is null while the amount for its group or jackpot isn't published yet. */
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
  // The three Malaysian operators pay the same, in RM.
  const MY = {BIG: [2500, 1000, 500, 180, 60], SMALL: [3500, 2000, 1000, 0, 0], ANY: {24: [105, 42, 21, 8, 3], 12: [209, 84, 42, 15, 5], 6: [417, 167, 84, 30, 10], 4: [625, 250, 125, 45, 15]}};
  function fourD(number, bet, r, my) {
    const all = orders(number), one = all.length === 1, exact = bet === 'big' || bet === 'small', covered = exact ? [number] : all;
    const pays = bet === 'small' ? (my ? MY.SMALL : SMALL) : bet === 'ibet' && !one ? (my ? MY.ANY : IBET)[all.length] : my ? MY.BIG : BIG;
    const hits = TIERS.map(t => [r[t]].flat().filter(n => covered.includes(n)).length);
    return {prize: hits.reduce((s, h, i) => s + h * pays[i], 0), hits: Object.fromEntries(TIERS.map((t, i) => [t, pays[i] ? hits[i] : 0]).filter(x => x[1]))};
  }
  // Malaysian Toto: RM for each kind of match, with the bonus number (+) in Star only. A jackpot is each draw's published amount.
  const LOTTO = {star: {cost: 1, pays: {'6': 'jackpot', '5+': 'jackpot2', '5': 2008, '4+': 788, '4': 28, '3+': 18, '3': 8}}, power: {cost: 1, pays: {'6': 'jackpot', '5': 3300, '4': 40, '3': 3}}, supreme: {cost: 2, pays: {'6': 'jackpot', '5': 6888, '4': 80, '3': 8}}};
  function lotto(game, t, r) {
    const m = t.filter(n => r.win.includes(n)).length, a = r.bonus && t.includes(r.bonus) ? 1 : 0, other = t.length - m - a; let prize = 0;
    for (let k = 3; k <= 6; k++) for (let x = 0; x <= a; x++) {                // a System bet is every six-number combination of its numbers
      const n = C(m, k) * C(other, 6 - k - x), p = LOTTO[game].pays[k + (x ? '+' : '')], each = typeof p === 'string' ? r[p] : p;
      if (n) prize = each && prize !== null ? prize + n * each : null;
    }
    return {prize, matches: m, extra: !!a};
  }
  const cost = (game, bet, numbers) => LOTTO[game] ? C(+bet, 6) * LOTTO[game].cost : game === 'toto' ? (bet === 'roll' ? 44 : C(+bet, 6)) : bet === 'system' ? orders(numbers[0]).length : 1;
  // One saved bet against its draw's result: {prize for all units, ...what it matched}
  function score(b, r) {
    const n = b.numbers.map(Number), s = b.game === 'toto' ? toto(n, r) : LOTTO[b.game] ? lotto(b.game, n, r) : fourD(b.numbers[0], b.bet, r, b.game !== '4d');
    return {...s, prize: s.prize === null ? null : s.prize * b.units};
  }
  return {toto, fourD, orders, cost, score};
})();
if (typeof module !== 'undefined') module.exports = Prizes; else self.Prizes = Prizes;       // the second for the agents' connector (supabase/functions/mcp/games.ts)
