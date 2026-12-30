/* A saved 4D method's number for the next draw, worked out in the member's browser. The same rule as member_number in fourd/member_methods.py;
   fourd/test_members.py compares the two. 4d.json brings every ingredient's number the order that settles equal votes, and what the checks need to know about the draw. */
window.Pick4D = (() => {
  const CYCLE = ['wood', 'fire', 'earth', 'metal', 'water'], TRIGRAM_EL = [3, 3, 1, 0, 0, 4, 2, 2];      // Plum Blossom order 1-8, as places in CYCLE
  const has = (n, e) => n.filter(d => Bazi.DIGITS[CYCLE[e % 5]].includes(d)).length;
  const MIXES = {odd_even: n => n.filter(d => d % 2).length === 2, low_high: n => n.filter(d => d <= 4).length === 2};
  const CHECKS = {
    plum_blossom([a, b, c, d], s) { const mod = (x, m) => (x - 1 + m) % m, up = mod(a + b, 8), low = mod(c + d, 8), first = mod(a + b + c + d + s.count, 6) < 3, [ti, yong] = first ? [up, low] : [low, up]; return [0, 4, 2].includes((TRIGRAM_EL[yong] - TRIGRAM_EL[ti] + 5) % 5); },
    bazi_element(n, s) { const e = CYCLE.indexOf(s.lucky); return has(n, e) >= 1 && has(n, e) >= has(n, e + 3); }
  };
  /* The number with the most votes among those that pass the mix and the check. If none can pass, the check is dropped, then the mix.
     Equal votes go to the earlier digit in ties, the first place before the second. */
  function best(rules, next, votes) {
    const left = [...rules.own].map((o, i) => o !== '_' ? [+o] : next.ties[i].filter(d => !rules.avoid.includes(d)));
    const mix = MIXES[rules.mix], check = CHECKS[rules.check]; let top = [null, null, null], most = [-1, -1, -1];
    for (const a of left[0]) for (const b of left[1]) for (const c of left[2]) for (const d of left[3]) {
      const n = [a, b, c, d], v = votes[0][a] + votes[1][b] + votes[2][c] + votes[3][d];
      if (v > most[2]) { most[2] = v; top[2] = n; }
      if (v <= most[0] || mix && !mix(n)) continue;
      if (v > most[1]) { most[1] = v; top[1] = n; }
      if (!check || check(n, next.signs)) { most[0] = v; top[0] = n; }
    }
    return top.find(x => x).join('');
  }
  function ticket(rules, next, birth) {
    const votes = Array.from({length: 4}, () => Array(10).fill(0));
    for (const [k, w] of Object.entries(rules.weights)) {
      if (k !== 'my_bazi') [...next.tickets[k] || ''].forEach((d, i) => { votes[i][d] += w; });
      else if (birth?.bazi) for (const d of Bazi.DIGITS[Bazi.draw(birth.bazi, birth.luck, next.date).lucky]) for (const v of votes) v[d] += w;
    }
    if (rules.own.includes('_') && !votes.some(v => v.some(x => x))) return null;
    if (rules.mix || rules.check) return best(rules, next, votes);
    return [...rules.own].map((o, i) => o !== '_' ? o : next.ties[i].filter(d => !rules.avoid.includes(d)).reduce((a, d) => votes[i][d] > votes[i][a] ? d : a)).join('');
  }
  const closes = next => Date.parse(next.date + 'T18:30:00+08:00');       // draws start at 6:30pm in Singapore
  return {ticket, closes, MIXES};
})();
