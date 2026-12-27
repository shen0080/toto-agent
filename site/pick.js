/* A saved method's numbers for the next draw, worked out in the member's browser.
   The same rule as method_ticket in agent/methods.py; tests/test_pick.py compares the two. data.json brings what can't be
   worked out here: every ingredient's numbers, the order that settles ties, and the draw's date values for the checks. */
window.Pick = (() => {
  const {CYCLE, DIGITS} = Bazi, SIDE = {odd_even: n => n % 2 === 1, low_high: n => n <= 24};
  const TRIGRAM_EL = [3, 3, 1, 0, 0, 4, 2, 2];                     // Plum Blossom order 1-8, as places in CYCLE
  const sum = a => a.reduce((x, y) => x + y, 0), has = (t, e) => t.filter(n => DIGITS[CYCLE[e]].includes(n % 10)).length;
  const cast = (t, d) => [(sum(t.slice(0, 3)) - 1) % 8, (sum(t.slice(3)) - 1) % 8, (sum(t) + d.count - 1) % 6];
  const CHECKS = {
    plum_blossom(t, d) { const [up, low, move] = cast(t, d), [ti, yong] = move < 3 ? [up, low] : [low, up]; return [0, 4, 2].includes((TRIGRAM_EL[yong] - TRIGRAM_EL[ti] + 5) % 5); },
    bazi_element(t, d) { const e = CYCLE.indexOf(d.lucky), n = has(t, e); return n >= 2 && n >= has(t, (e + 3) % 5); }
  };
  const sorted = t => [...t].sort((a, b) => a - b);
  function checked(t, d, ok) {
    const first = t = sorted(t);
    for (let k = 0; k <= 200; k++) {
      if (ok(t)) return t;
      const i = cast(t, d)[2]; let c = t[i] % 49 + 1; while (t.includes(c)) c = c % 49 + 1;
      t = sorted(t.map((n, j) => j === i ? c : n));
    }
    return first;
  }
  /* next: the next draw from data.json. birth: {bazi, luck}, for methods that use the member's 八字.
     keep: up to 3 numbers that must stay, such as a dream's, none of them on the method's avoid list.
     Returns null if none of the ingredients has numbers for this draw. */
  function ticket(rules, next, birth, keep = []) {
    const votes = Array(50).fill(0), add = (ns, w) => { for (const n of ns || []) votes[n] += w; }, d = next.parts;
    for (const [k, w] of Object.entries(rules.weights)) if (k !== 'my_bazi') add(next.tickets[k], w);
    if (rules.weights.my_bazi && birth?.bazi) add(d.elements[Bazi.draw(birth.bazi, birth.luck, next.date).lucky], rules.weights.my_bazi);
    add(rules.own, 5); add(keep, 1000);
    if (!votes.some(v => v)) return null;
    const order = d.ties.filter(n => !rules.avoid.includes(n)).sort((a, b) => votes[b] - votes[a]);      // equal votes stay in the order of ties
    const side = SIDE[rules.mix], half = t => t.filter(side).length;
    let pick = side ? [...order.filter(side).slice(0, 3), ...order.filter(n => !side(n)).slice(0, 3)] : order.slice(0, 6);
    if (rules.check !== 'none') pick = checked(pick, d, t => CHECKS[rules.check](t, d) && !t.some(n => rules.avoid.includes(n)) && (!side || half(t) === 3) && keep.every(n => t.includes(n)));
    while (pick.length < rules.bet) {                              // a System bet adds the next best numbers
      const h = side && 2 * half(pick), even = !side || h === pick.length;
      pick = [...pick, order.find(n => !pick.includes(n) && (even || side(n) === h < pick.length))];
    }
    return sorted(pick);
  }
  const closes = next => Date.parse(next.date + 'T18:30:00+08:00');       // draws start at 6:30pm in Singapore
  return {ticket, closes};
})();
