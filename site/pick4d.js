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
