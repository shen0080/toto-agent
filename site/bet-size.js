/* How much to bet: reads bet-size.json, which toto/bet-size/bet_size.py works out. */
(async () => {
  const $ = id => document.getElementById(id), box = $('answer');
  let d; try { const r = await fetch('bet-size.json'); if (!r.ok) throw 0; d = await r.json(); } catch { box.innerHTML = `<div><dt>${L("The figures didn't load. Please reload the page.", '数据没有载入，请刷新页面。')}</dt></div>`; return; }
  const money = x => (x < 0 ? '−' : '') + 'S$' + Math.abs(x).toLocaleString('en-SG'), pct = p => (p * 100).toFixed(1) + '%', oneIn = p => { const n = Math.round(1 / p); return L(`1 in ${n}`, `${n} 分之 1`); };
  const system = b => b.bet[0] === 's', name = b => system(b) ? Bets.name(b.bet.slice(1)) : money(b.cost);
  const TIMES = [L('One draw', '一期'), L('10 draws', '10 期'), L('1 year', '1 年'), L('5 years', '5 年'), L('10 years', '10 年')];
  let bet = 0, time = 2;
  const tabs = (el, names, pick) => { el.innerHTML = names.map((n, i) => `<button type="button" data-i="${i}">${n}</button>`).join(''); el.onclick = e => { const i = e.target.dataset.i; if (i !== undefined) { pick(+i); show(); } }; };
  const press = (el, at) => { [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', i === at)); }, sure = p => p > .999 ? '>99.9%' : pct(p);
  const top = d.lengths.map((_, i) => d.bets.reduce((a, b) => b.ahead[i] > a.ahead[i] ? b : a));
  let mark = () => {};                                                        // puts the choice on the chart, once that is drawn
  // On a phone, S$675,374 is written S$675k, or S$67.5万 in Chinese, so the table fits.
  const phone = matchMedia('(max-width:560px)'), brief = x => !phone.matches || Math.abs(x) < 1e4 ? money(x) : (x < 0 ? '−' : '') + 'S$' + L(Math.round(Math.abs(x) / 1e3) + 'k', (Math.abs(x) / 1e4).toFixed(1) + '万');
  // Everything that depends on the chosen amount and length of play.
  function show() {
    const b = d.bets[bet], p = b.ahead[time], n = d.lengths[time], best = top[time], each = x => system(x) ? L(`${name(x)} (${money(x.cost)})`, `${name(x)}（${money(x.cost)}）`) : name(x);
    press($('time-tabs'), time);
    const rows = [[oneIn(p), L('to be ahead', '盈利机会'), 'main'], [sure(b.any[time]), L('any prize', '中任何奖'), ''], [brief(b.cost * n), L('spent', '投注总额'), ''], [brief(b.typical[time]), L('usual result', '通常结果'), '']];
    $('pick').textContent = L(`With ${each(b)} on each draw${n > 1 ? `, ${n.toLocaleString()} draws` : ''}`, `每期投注${each(b)}，共 ${n.toLocaleString()} 期`);
    box.innerHTML = rows.map(([v, t, c]) => `<div class="${c}"><dt>${t}</dt><dd>${v}</dd></div>`).join('');
    const few = b.bet === 'sroll' ? [L('Matching 2 of your 5 numbers', '所选 5 个号码对中 2 个时，滚动号码会补上第三个，'), L('Matching 2 of your 5 numbers, the most common win,', '最常见的是所选 5 个号码对中 2 个，由滚动号码补上第三个，')] : [L('Matching 3 numbers', '对中 3 个号码'), L('Matching 3 numbers, the most common win,', '最常见的是对中 3 个号码，')];
    // The commonest win, 3 matches, can pay less than the bet.
    const note = $('win-note'); note.hidden = b.three > b.cost;
    note.textContent = b.three === b.cost ? L(`Winning a prize doesn't always put you ahead. ${few[0]} pays ${money(b.three)}, exactly what this bet costs.`, `中奖不一定盈利。${few[0]}得 ${money(b.three)}，刚好等于这个投注额。`)
      : L(`Winning a prize doesn't always put you ahead. ${few[1]} pays ${money(b.three)}, but this bet costs ${money(b.cost)}. You'd still lose ${money(b.cost - b.three)}.`, `中奖不一定盈利。${few[1]}奖金 ${money(b.three)}，但这个投注要 ${money(b.cost)}，仍亏 ${money(b.cost - b.three)}。`);
    const why = time === 0 ? L(' Any prize then beats what you spent.', '任何奖金都超过这个投注额。') : L(` The usual result is still a loss of ${money(-best.typical[time])}.`, `但通常结果仍是亏损 ${money(-best.typical[time])}。`);
    $('best-text').textContent = (b === best ? L(`You chose the best amount: ${each(b)} has the highest chance of being ahead, ${pct(p)}.`, `您选了最佳投注额：${each(b)}的盈利机会最高，为 ${pct(p)}。`)
      : L(`Your ${each(b)} has a ${pct(p)} chance of being ahead. The best is ${each(best)}, at ${pct(best.ahead[time])}.`, `您选的${each(b)}盈利机会为 ${pct(p)}。最高的是${each(best)}，为 ${pct(best.ahead[time])}。`)) + why;
    $('best-table').innerHTML = `<table><thead><tr>${[L('Tap a bet', '点选投注'), L('Total spent', '投注总额'), L('Any prize', '中任何奖'), L('Ahead', '盈利'), L('Usual result', '通常结果')].map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${d.bets.map((x, i) => `<tr data-i="${i}"${i === bet ? ' class="yours"' : ''}><th scope="row"><button type="button" aria-pressed="${i === bet}">${name(x)}${system(x) ? `<small>${money(x.cost)}</small>` : ''}</button></th><td>${money(x.cost * n)}</td><td>${x.any[time] > .999 ? '>99.9%' : pct(x.any[time])}</td><td${x === best ? ' class="top-one"' : ''}><span>${pct(x.ahead[time])}</span></td><td>${brief(x.typical[time])}</td></tr>`).join('')}</tbody></table>`;
    mark();
  }
  tabs($('time-tabs'), TIMES, i => { time = i; });
  $('best-table').onclick = e => { const r = e.target.closest('tr[data-i]'); if (!r) return; bet = +r.dataset.i; show(); $('best-table').querySelector('.yours button').focus({preventScroll: true}); };
  show(); phone.onchange = show;
  const menu = document.querySelector('.site'); new ResizeObserver(() => document.documentElement.style.setProperty('--bar', menu.offsetHeight + 'px')).observe(menu);      // the pinned answer sits under the menu

  const c = d.curve, at = x => c.spent.reduce((a, s, k) => Math.abs(s - x) < Math.abs(c.spent[a] - x) ? k : a, 0), k1 = at(1000), plot = $('plot');
  $('plot-note').textContent = L(`At $1,000 in all, the chance was ${Math.round(c.winfall[k1] * 100)}% in the Selbees' game and is ${pct(c.toto[k1])} in TOTO.`, `投注总额 1,000 元时，Selbee 夫妇的彩票盈利机会为 ${Math.round(c.winfall[k1] * 100)}%，TOTO 为 ${pct(c.toto[k1])}。`);
  function draw() {
    const W = plot.clientWidth, H = W < 560 ? 270 : 340, l = 44, r = 14, t = 14, b = 34, x = s => l + Math.log10(s) / 4 * (W - l - r), y = p => t + (1 - p) * (H - t - b);
    const line = (v, cls) => `<path class="curve ${cls}" d="M${v.map((p, k) => `${x(c.spent[k]).toFixed(1)} ${y(p).toFixed(1)}`).join('L')}"/>`;
    plot.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L("Line chart. The chance of being ahead rises towards 100% in the Selbees' game and stays under 15% in TOTO, falling below 1% at large amounts.", '折线图：Selbee 夫妇的彩票盈利机会升至接近 100%，TOTO 始终低于 15%，投注额大时降至 1% 以下。')}">${[0, .25, .5, .75, 1].map(p => `<line class="rule" x1="${l}" x2="${W - r}" y1="${y(p)}" y2="${y(p)}"/><text x="${l - 8}" y="${y(p) + 5}" text-anchor="end">${p * 100}%</text>`).join('')}${[1, 10, 100, 1000, 10000].filter(s => W > 560 || s !== 1000).map(s => `<text x="${x(s)}" y="${H - 8}" text-anchor="${s === 1 ? 'start' : s === 10000 ? 'end' : 'middle'}">$${s.toLocaleString()}</text>`).join('')}${line(c.winfall, 'is-them')}${line(c.toto, 'is-toto')}<g></g><g></g></svg><div class="tip" hidden></div>`;
    const svg = plot.firstChild, [own, g] = svg.querySelectorAll('g'), tip = plot.lastChild;
    svg.onpointermove = svg.onpointerdown = e => { const px = e.clientX - svg.getBoundingClientRect().left, k = c.spent.reduce((a, s, j) => Math.abs(x(s) - px) < Math.abs(x(c.spent[a]) - px) ? j : a, 0), X = x(c.spent[k]);
      g.innerHTML = `<line class="hair" x1="${X}" x2="${X}" y1="${t}" y2="${H - b}"/><circle class="spot is-them" r="5" cx="${X}" cy="${y(c.winfall[k])}"/><circle class="spot is-toto" r="5" cx="${X}" cy="${y(c.toto[k])}"/>`;
      tip.innerHTML = `<b>$${c.spent[k].toLocaleString()}</b><br><i class="tag is-them"></i> ${L('Selbees', 'Selbee 夫妇')} ${pct(c.winfall[k])}<br><i class="tag is-toto"></i> TOTO ${pct(c.toto[k])}`; tip.hidden = false; tip.style.left = (X > W / 2 ? X - tip.offsetWidth - 12 : X + 12) + 'px'; };
    mark = () => { const b = d.bets[bet], spent = b.cost * d.lengths[time], p = b.ahead[time], X = x(spent), off = spent > 10000;
      own.innerHTML = off ? '' : `<line class="hair" x1="${X}" x2="${X}" y1="${y(p)}" y2="${H - b}"/><circle class="spot is-yours" r="6" cx="${X}" cy="${y(p)}"/>`;
      $('plot-yours').textContent = L(`Your choice spends ${money(spent)} in all, with a ${pct(p)} chance of being ahead.`, `您的选择共投注 ${money(spent)}，盈利机会为 ${pct(p)}。`) + (off ? L(' That is off the right edge of this chart.', '已超出此图右侧范围。') : ''); };
    mark();
    svg.onpointerleave = () => { g.innerHTML = ''; tip.hidden = true; };
  }
  let w = 0; new ResizeObserver(() => { if (plot.clientWidth !== w) { w = plot.clientWidth; draw(); } }).observe(plot);

  // The values .72 and .91 come from toto/new-angles/breakeven.py (413 draws, 3832-4247).
  const W = [[L('TOTO, an average draw', 'TOTO，一般期数'), d.back, 'is-toto', 'S$'], [L('TOTO, the fourth draw of a rollover', 'TOTO，累积至第四期'), .72, 'is-toto', 'S$'], [L('TOTO, the best draw so far with rarely played numbers', 'TOTO，至今最佳一期加上冷门号码'), .91, 'is-toto', 'S$'], [L("The Selbees' game, when the jackpot rolled down", 'Selbee 夫妇的彩票（头奖下分时）'), d.winfall_back, 'is-them', 'US$']];
  $('worth').innerHTML = `<p class="small">${L('What a $1 ticket paid back on average, by our estimate. The dashed line is $1, where a bet breaks even.', '我们估计一张 1 元彩票平均拿回多少。虚线是 1 元，即收支平衡。')}</p>` + W.map(([n, v, cls, m]) => `<div><span>${n}</span><span class="paid ${cls}"><i style="width:${v / 2 * 100}%"></i><em></em></span><b>${m}${v.toFixed(2)}</b></div>`).join('');
  const a = d.past.ahead, m = d.past.methods, n = d.past.draws.toLocaleString();
  $('methods-text').textContent = L(`We also tested every method with bigger bets on ${n} past draws. At S$1 a draw, ${a[6]} of ${m} ended ahead. At S$924, ${a[12]} of ${m} did, each through a single top prize.`, `我们也用较大的投注在 ${n} 期过往开彩上测试了每种方法。每期 S$1 时，${m} 种中有 ${a[6]} 种盈利；每期 S$924 时有 ${a[12]} 种，每种都只靠一次头奖。`);
})();
