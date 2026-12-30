/* The TOTO bet types, shared by the home, methods and dream pages. Every method ranks 12 numbers, best first:
   Ordinary takes the first 6, System 7 to 12 the first 7 to 12, and System Roll the first 5 plus a rolling number.
   The same table is BETS in agent/lists.py. */
window.Bets = (() => {
  const SIZE = {6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 11, 12: 12, roll: 5}, TYPES = ['6', '7', '8', '9', '10', '11', '12', 'roll'];
  const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  const name = t => t === 'roll' ? L('System Roll', '系统 Roll') : t === '6' ? L('Ordinary', '普通') : L('System ', '系统 ') + t;
  const cost = t => t === 'roll' ? 44 : C(SIZE[t], 6);
  // Chance of any prize: 3 or more matches, or 2 of System Roll's 5 numbers, because the rolling number then adds the third.
  const chance = t => { const n = SIZE[t]; let s = 0; for (let k = t === 'roll' ? 2 : 3; k <= Math.min(n, 6); k++) s += C(6, k) * C(43, n - k); return s / C(49, n); };
  const odds = t => { const x = 1 / chance(t); return x >= 20 ? Math.round(x) : +x.toFixed(1); };
  const sgd = x => 'S$' + x.toLocaleString('en-SG');
  const numbers = (list, t) => list.slice(0, SIZE[t]).sort((a, b) => a - b);
  const rolling = () => `<b class="roll" title="${L('Rolling number', '滚动号码')}">${L('Roll', '滚动')}</b>`;
  const balls = (list, t, win = []) => numbers(list, t).map(n => `<b class="${win.includes(n) ? 'hit' : ''}">${+n}</b>`).join('') + (t === 'roll' ? rolling() : '');
  // For a shared message: the numbers as text, and the chance in a sentence.
  const text = (list, t) => numbers(list, t).map(Number).join(', ') + (t === 'roll' ? ' + ' + L('Roll', '滚动') : ''), said = t => L(`About a 1 in ${odds(t)} chance of matching 3 or more.`, `对中 3 个或以上的机会约为 ${odds(t)} 分之 1。`);
  // A row of buttons, one for each bet type. pick(t) is called with the new type.
  function selector(box, at, pick) {
    box.innerHTML = `<span id="${box.id}-name">${L('Bet type', '投注类型')}</span><div class="tabs" role="group" aria-labelledby="${box.id}-name">${TYPES.map(t => `<button type="button" data-bet="${t}" aria-pressed="${t === at}">${name(t)}</button>`).join('')}</div>`;
    box.onclick = e => { const t = e.target.dataset.bet; if (!t) return; pick(t); box.querySelector(`[data-bet="${t}"]`).focus({preventScroll: true}); };
  }
  // Every bet type with its cost, numbers and chance. note(t) adds a line under a type's name.
  const table = (list, note = () => '') => `<div class="bet-table" role="table"><div class="bet-row head" role="row"><span role="columnheader">${L('Bet', '投注')}</span><span role="columnheader">${L('Cost', '费用')}</span><span role="columnheader">${L('Chance of 3+ matches', '对中 3 个或以上的机会')}</span><span role="columnheader">${L('Numbers', '号码')}</span></div>${TYPES.map(t =>
    `<div class="bet-row" role="row"><span role="cell">${name(t)}${note(t) ? `<small>${note(t)}</small>` : ''}</span><span role="cell">${sgd(cost(t))}</span><span role="cell">${L(`1 in ${odds(t)}`, `${odds(t)} 分之 1`)}</span><span class="mini" role="cell">${balls(list, t)}</span></div>`).join('')}</div>`;
  const ROLL = L("In System Roll you choose 5 numbers. The sixth rolls through the other 44, so it's 44 combinations.", '系统 Roll 由您选 5 个号码，第六个号码依次换成其余 44 个，共 44 组。');
  const WHY = L('Bigger bets win more often only because they buy more combinations. A System 12 that matches exactly 3 usually wins S$840 on a S$924 bet, so it still loses.', '较大的投注更常中奖，只因为买了更多组合。系统 12 若刚好对中 3 个，通常赢得 S$840，但投注额是 S$924，仍然亏损。');
  return {TYPES, SIZE, name, cost, chance, odds, sgd, numbers, balls, text, said, selector, table, ROLL, WHY};
})();
