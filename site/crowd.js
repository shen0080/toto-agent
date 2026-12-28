/* Crowd score: how many people a bet's top prizes would probably be shared with. 100 is an average pick, 80 is 20% fewer.
   W is each number's popularity with players, 1 to 49, learned from winner counts in draws 3832 to 4142 by
   toto/new-angles/crowd.py and scaled to the group 3 prize (5 matches): thousandths of a log ratio, 0 is average.
   It says nothing about which numbers come out. */
window.Crowd = (() => {
  const W = [59, 27, 61, 56, 102, 93, 105, 149, 143, 72, 128, 117, 23, -19, 31, -14, -5, 29, 62, -2, 0, 12, 57, -4, 24, -30, -12, 37, -18, -22, -20, -67, -56, -60, -62, -57, -71, -43, -82, -73, -101, -62, -69, -75, -67, -90, -87, -70, -50].map(x => Math.exp(x / 1000));
  // e[k] is the total popularity of every k-number combination of the given weights.
  const sums = w => { const e = [1, 0, 0, 0, 0, 0, 0]; for (const x of w) for (let k = 6; k; k--) e[k] += e[k - 1] * x; return e; };
  const C6 = n => n * (n - 1) * (n - 2) * (n - 3) * (n - 4) * (n - 5) / 720, average = sums(W)[6] / C6(49);
  // list: numbers ranked best first; type: a bet type of Bets. A system bet is the average of its combinations.
  function score(list, type) {
    const mine = list.slice(0, Bets.SIZE[type]).map(n => W[n - 1]), e = sums(mine), total = w => w.reduce((a, x) => a + x, 0);
    const each = type === 'roll' ? e[5] * (total(W) - total(mine)) / 44 : e[6] / C6(mine.length);
    return Math.round(100 * each / average);
  }
  const compare = s => s === 100 ? L('average', '平均') : s < 100 ? L(`${100 - s}% fewer people`, `少 ${100 - s}% 的人`) : L(`${s - 100}% more people`, `多 ${s - 100}% 的人`);
  const tag = (list, type) => { const s = score(list, type); return `<small class="crowd">${L('Crowd score ', '人气分 ')}<b>${s}</b>${L(', ', '，')}${compare(s)}</small>`; };
  // The same in a full sentence, for the agent's own pick.
  const line = (list, type) => { const s = score(list, type), d = Math.abs(s - 100); return `<span class="crowd">${L('Crowd score ', '人气分 ')}<b>${s}</b>${s === 100 ? L(": you'd probably share a top prize with about as many people as an average pick.", '：若中大奖，分奖人数与平均选号差不多。') : L(`: you'd probably share a top prize with about ${d}% ${s < 100 ? 'fewer' : 'more'} people than an average pick.`, `：若中大奖，分奖人数大约比平均选号${s < 100 ? '少' : '多'} ${d}%。`)}</span>`; };
  return {score, tag, line};
})();
