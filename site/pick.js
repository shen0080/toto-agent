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
    if (rules.code) {                                              // a method with its own formula (formula.js), for Singapore's TOTO only
      if (typeof Formula === 'undefined' || !Formula.known || next.parts.ties.length !== 49) return null;
      try { const o = Formula.pick(rules.code, at(next, birth)).filter(n => !rules.avoid.includes(n)); return choose([...o.filter(n => keep.includes(n)), ...o.filter(n => !keep.includes(n))], rules, next.parts, keep); } catch { return null; }
    }
    const d = next.parts;                                          // ties holds every ball once: 49 in Singapore, 50 to 58 in Malaysia
    const balls = d.ties.length, votes = Array(balls + 1).fill(0), add = (ns, w) => { for (const n of ns || []) votes[n] += w; };
    for (const [k, w] of Object.entries(rules.weights)) { if (!Bazi.WAYS[k]) add(next.tickets[k], w); else if (birth?.bazi) add(d.elements[Bazi.lucky(k, birth.bazi, birth.luck, next.date)], w); }
    add(rules.own, 5); add(keep, 1000);
    if (!votes.some(v => v)) return null;
    return choose(d.ties.filter(n => !rules.avoid.includes(n)).sort((a, b) => votes[b] - votes[a]), rules, d, keep);      // equal votes stay in the order of ties
  }
  /* What a formula may know for one draw: the draws before it, its date, the site's own picks for it, and the order that settles ties. Needs formula.js and load(). */
  function at(next, birth) {
    const methods = Object.fromEntries(Object.entries(next.tickets).map(([k, t]) => [k, t || []]));
    for (const k in Bazi.WAYS) methods[k] = birth?.bazi ? next.parts.elements[Bazi.lucky(k, birth.bazi, birth.luck, next.date)] || [] : [];
    const draws = Formula.known.filter(d => d.draw < next.draw); if (draws.at(-1).draw !== next.draw - 1) throw Error('The past draws are out of date.');
    return {draws: Object.freeze(draws), next: Formula.coming(next.draw, next.date), methods, ties: next.parts.ties};
  }
  let past; const load = () => past ||= fetch('past-draws.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => { Formula.known = Object.freeze(Formula.past(d.rows)); return d; }).catch(e => { past = null; throw e; });
  /* 12 numbers from the balls in order, best first, with the method's balance and check. d: {count, lucky}, the draw's date values. */
  function choose(order, rules, d, keep = []) {
    const balls = d.balls || d.ties.length;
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
  return {ranked, choose, ticket, closes, at, load};
})();
