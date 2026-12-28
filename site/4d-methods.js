/* The 4D side of the methods page: what methods.js needs to show, read and fill in a 4D method. */
window.Methods4D = ($, comma) => {
  const {BETS, title, cost, chance, odds} = Bets4D, places = [...document.querySelectorAll('#places input')];
  const num = n => `<b class="num">${String(n).replace(/\D/g, '')}</b>`, price = {system: L('S$1 to S$24', 'S$1 至 S$24')};
  // Typing a digit moves on to the next place.
  places.forEach((p, i) => p.addEventListener('input', () => { p.value = p.value.replace(/\D/g, ''); if (p.value) places[i + 1]?.focus(); }));
  return {
    data: '4d.json', groups: Names4D.GROUPS.map(([f, ks]) => [f, ks.filter(k => !k.endsWith('_vote'))]), about: Names4D.about, ready: next => !!next?.ties, pick: Pick4D, soon: L('usually by the next morning', '通常在次日早上'),
    bet: r => title(r.bet) + L(', ', '，') + L('', '每期 ') + (price[r.bet] || 'S$1') + L(' a draw', ''),
    recipe: r => [r.own !== '____' && L('own digits ', '自选数字 ') + r.own.replace(/_/g, '?'), r.avoid && L('avoids ', '避开 ') + [...r.avoid].join(comma)],
    show: num, saved: t => num(t.number), result: t => +t.prize ? L(`, won S$${(+t.prize).toLocaleString('en-SG')}`, `，中奖 S$${(+t.prize).toLocaleString('en-SG')}`) : L(', no prize', '，没有中奖'),
    past: m => L(`On 4,818 past draws it would have won ${+m.replay_wins} times. Luck averages ${+m.replay_luck}.`, `在 4,818 期过往开彩中，它会中奖 ${+m.replay_wins} 次，单凭运气平均 ${+m.replay_luck} 次。`),
    every(m, next, me) {
      const n = Pick4D.ticket(m.rules, next, me); if (!n) return null;
      return `<p>${num(n)}</p><div class="bet-table" role="table"><div class="bet-row head" role="row"><span role="columnheader">${L('Bet', '投注')}</span><span role="columnheader">${L('Cost', '费用')}</span><span role="columnheader">${L('Chance', '机会')}</span></div>${Object.keys(BETS).map(b =>
        `<div class="bet-row" role="row"><span role="cell">${title(b)}<small>${b === m.rules.bet ? L('Scored', '计分') : L('Not scored', '不计分')}</small></span><span role="cell">S$${cost(b, n)}</span><span role="cell">${L(`1 in ${odds(chance(b, n))}`, `${odds(chance(b, n))} 分之 1`)}</span></div>`).join('')}</div>`;
    },
    hetu: (p, q) => L(`the digits ${p} and ${q}`, `数字 ${p} 和 ${q}`),
    options: () => Object.keys(BETS).map(b => `<option value="${b}">${title(b)}${L(', ', '，')}${price[b] || 'S$1'}</option>`).join(''),
    read(weights) {
      const own = places.map(p => p.value.trim() || '_').join(''), typed = $('avoid').value.trim(), avoid = [...new Set(typed.replace(/[\s,，、]/g, ''))].sort().join('');
      if (/\D/.test(own.replace(/_/g, '')) || /\D/.test(avoid)) throw Error(L('Use digits from 0 to 9.', '请使用 0 至 9 的数字。'));
      if (avoid.length > 5) throw Error(L('Avoid 5 digits at most.', '最多避开 5 个数字。'));
      const both = [...avoid].filter(d => own.includes(d));
      if (both.length) throw Error(both.join(comma) + L(" can't be both your digit and one to avoid.", ' 不能既是您的数字，又是要避开的数字。'));
      if (own.includes('_') && !Object.keys(weights).length) throw Error(L('Add at least one ingredient, or fill in all four digits.', '请至少加入一种成分，或填满四个数字。'));
      return {weights, own, avoid, bet: $('bet').value};
    },
    fill(r) { places.forEach((p, i) => { p.value = r.own[i] === '_' ? '' : r.own[i]; }); $('avoid').value = [...r.avoid].join(', '); },
    blank: {weights: {}, own: '____', avoid: '', bet: 'big'},
    title: r => L('My ', '我的 ') + r.own, ending: r => r.bet === 'big' ? '' : ' ' + title(r.bet)
  };
};
