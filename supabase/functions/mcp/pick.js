// Copies of site/pick.js and site/pick4d.js, so an agent hears a new method's numbers at once. tests/mcp_test.ts fails if they stop matching.
// Methods that use the member's 八字 never get here, so only the number pairs are needed from site/bazi.js.
const Bazi = {CYCLE: ['wood', 'fire', 'earth', 'metal', 'water'], DIGITS: {water: [1, 6], fire: [2, 7], wood: [3, 8], metal: [4, 9], earth: [0, 5]}}, window = {};
// ---------- site/pick.js ----------
/* A saved method's numbers for the next draw, worked out in the member's browser.
   The same rule as method_ranked and method_ticket in agent/methods.py; tests/test_pick.py compares the two. data.json brings what can't be
   worked out here: every ingredient's numbers, the order that settles ties, and the draw's date values for the checks. */
window.Pick = (() => {
  const {CYCLE, DIGITS} = Bazi, SIDE = {odd_even: n => n % 2 === 1, low_high: (n, balls) => n <= balls >> 1};
  const TRIGRAM_EL = [3, 3, 1, 0, 0, 4, 2, 2];                     // Plum Blossom order 1-8, as places in CYCLE
  const sum = a => a.reduce((x, y) => x + y, 0), has = (t, e) => t.filter(n => DIGITS[CYCLE[e]].includes(n % 10)).length;
  const cast = (t, d) => [(sum(t.slice(0, 3)) - 1) % 8, (sum(t.slice(3)) - 1) % 8, (sum(t) + d.count - 1) % 6];
  const CHECKS = {
    plum_blossom(t, d) { const [up, low, move] = cast(t, d), [ti, yong] = move < 3 ? [up, low] : [low, up]; return [0, 4, 2].includes((TRIGRAM_EL[yong] - TRIGRAM_EL[ti] + 5) % 5); },
    bazi_element(t, d) { const e = CYCLE.indexOf(d.lucky), n = has(t, e); return n >= 2 && n >= has(t, (e + 3) % 5); }
  };
  const sorted = t => [...t].sort((a, b) => a - b);
  function redraw(t, d, ok, balls) {                                     // t keeps its order, and a new ball takes the place of the old one
    const first = t;
    for (let k = 0; k <= 200; k++) {
      const s = sorted(t); if (ok(s)) return t;
      const old = s[cast(s, d)[2]]; let c = old % balls + 1; while (t.includes(c)) c = c % balls + 1;
      t = t.map(n => n === old ? c : n);
    }
    return first;
  }
  /* next: the next draw from data.json. birth: {bazi, luck}, for methods that use the member's 八字.
     keep: up to 3 numbers that must stay, such as a dream's, none of them on the method's avoid list.
     Returns 12 numbers, best first, or null if none of the ingredients has numbers for this draw. */
  function ranked(rules, next, birth, keep = []) {
    const d = next.parts;                                          // ties holds every ball once: 49 in Singapore, 50 to 58 in Malaysia
    const balls = d.ties.length, votes = Array(balls + 1).fill(0), add = (ns, w) => { for (const n of ns || []) votes[n] += w; };
    for (const [k, w] of Object.entries(rules.weights)) if (k !== 'my_bazi') add(next.tickets[k], w);
    if (rules.weights.my_bazi && birth?.bazi) add(d.elements[Bazi.draw(birth.bazi, birth.luck, next.date).lucky], rules.weights.my_bazi);
    add(rules.own, 5); add(keep, 1000);
    if (!votes.some(v => v)) return null;
    const order = d.ties.filter(n => !rules.avoid.includes(n)).sort((a, b) => votes[b] - votes[a]);      // equal votes stay in the order of ties
    const low = SIDE[rules.mix], side = low && (n => low(n, balls)), half = t => t.filter(side).length;
    let pick = side ? [...order.filter(side).slice(0, 3), ...order.filter(n => !side(n)).slice(0, 3)] : order.slice(0, 6);
    pick.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    if (rules.check !== 'none') pick = redraw(pick, d, t => CHECKS[rules.check](t, d) && !t.some(n => rules.avoid.includes(n)) && (!side || half(t) === 3) && keep.every(n => t.includes(n)), balls);
    while (pick.length < 12) {                                     // a System bet adds the next best numbers
      const h = side && 2 * half(pick), even = !side || h === pick.length;
      pick = [...pick, order.find(n => !pick.includes(n) && (even || side(n) === h < pick.length))];
    }
    return pick;
  }
  function ticket(rules, ...rest) { const t = ranked(rules, ...rest); return t && sorted(t.slice(0, rules.bet)); }
  const closes = next => Date.parse(next.date + 'T18:30:00+08:00');       // draws start at 6:30pm in Singapore
  return {ranked, ticket, closes};
})();
// ---------- site/pick4d.js ----------
/* A saved 4D method's number for the next draw, worked out in the member's browser. The same rule as member_number in fourd/member_methods.py;
   fourd/test_members.py compares the two. 4d.json brings every ingredient's number and the order that settles equal votes. */
window.Pick4D = (() => {
  function ticket(rules, next, birth) {
    const votes = Array.from({length: 4}, () => Array(10).fill(0));
    for (const [k, w] of Object.entries(rules.weights)) {
      if (k !== 'my_bazi') [...next.tickets[k] || ''].forEach((d, i) => { votes[i][d] += w; });
      else if (birth?.bazi) for (const d of Bazi.DIGITS[Bazi.draw(birth.bazi, birth.luck, next.date).lucky]) for (const v of votes) v[d] += w;
    }
    if (rules.own.includes('_') && !votes.some(v => v.some(x => x))) return null;
    return [...rules.own].map((o, i) => o !== '_' ? o : next.ties[i].filter(d => !rules.avoid.includes(d)).reduce((a, d) => votes[i][d] > votes[i][a] ? d : a)).join('');
  }
  const closes = next => Date.parse(next.date + 'T18:30:00+08:00');       // draws start at 6:30pm in Singapore
  return {ticket, closes};
})();
export const {Pick, Pick4D} = window;
