/* How much to bet: reads bet-size.json, which toto/bet-size/bet_size.py works out. */
(async () => {
  const $ = id => document.getElementById(id), box = $('answer');
  let d; try { const r = await fetch('bet-size.json'); if (!r.ok) throw 0; d = await r.json(); } catch { box.innerHTML = `<div><dt>${L("The figures didn't load. Please reload the page.", '数据没有载入，请刷新页面。')}</dt></div>`; return; }
  const money = x => (x < 0 ? '−' : '') + 'S$' + Math.abs(x).toLocaleString('en-SG'), pct = p => (p * 100).toFixed(1) + '%', oneIn = p => { const n = Math.round(1 / p); return L(`1 in ${n}`, `${n} 分之 1`); };
  const system = b => b.bet[0] === 's', name = b => system(b) ? Bets.name(b.bet.slice(1)) : money(b.cost);
  const TIMES = [L('One draw', '一期'), L('10 draws', '10 期'), L('1 year', '1 年'), L('5 years', '5 年'), L('10 years', '10 年')];
  let bet = 0, time = 2;
  const tabs = (el, names, at, pick) => { el.innerHTML = names.map((n, i) => `<button type="button" data-i="${i}" aria-pressed="${i === at}">${n}</button>`).join('');
    el.onclick = e => { const i = e.target.dataset.i; if (i === undefined) return; pick(+i); for (const b of el.children) b.setAttribute('aria-pressed', b === e.target); show(); }; };
  function show() {
    const b = d.bets[bet], p = b.ahead[time], n = d.lengths[time];
    const rows = [[oneIn(p), L(`chance of being ahead (${pct(p)})`, `盈利机会（${pct(p)}）`), 'main'], [money(b.cost * n), L(`spent on ${n === 1 ? 'one draw' : n.toLocaleString() + ' draws, two a week'}`, n === 1 ? '投注总额，共一期' : `投注总额，共 ${n.toLocaleString()} 期，每周两期`), ''], [money(b.typical[time]), L('the usual result', '通常结果'), '']];
    box.innerHTML = rows.map(([v, t, c]) => `<div class="${c}"><dt>${t}</dt><dd>${v}</dd></div>`).join('');
  }
  tabs($('bet-tabs'), d.bets.map(b => system(b) ? `${name(b)} (${money(b.cost)})` : name(b)), bet, i => { bet = i; }); tabs($('time-tabs'), TIMES, time, i => { time = i; }); show();

  const top = d.lengths.map((_, i) => d.bets.reduce((a, b) => b.ahead[i] > a.ahead[i] ? b : a)), once = top[0], long = top[4], i = 4;
  $('best-text').innerHTML = L(`For a single draw, ${money(once.cost)} on ${once.cost} different tickets has the best chance, ${pct(once.ahead[0])}, because any prize then beats what you spent. Over ten years the best is ${name(long)} at ${money(long.cost)} a draw, but that is still only ${pct(long.ahead[i])}. It rests on winning one of the biggest prizes, and the usual result is a loss of ${money(-long.typical[i])}.`,
    `只买一期时，用 ${money(once.cost)} 买 ${once.cost} 张不同的彩票机会最高，为 ${pct(once.ahead[0])}，因为任何奖金都超过投注额。买十年时，机会最高的是${name(long)}（每期 ${money(long.cost)}），但也只有 ${pct(long.ahead[i])}，全靠中得最大的几个奖之一，而通常结果是亏损 ${money(-long.typical[i])}。`);
  $('best-table').innerHTML = `<table><thead><tr><th scope="col">${L('Each draw', '每期')}</th>${TIMES.map(t => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${d.bets.map(b => `<tr><th scope="row">${name(b)}${system(b) ? `<small>${money(b.cost)}</small>` : ''}</th>${b.ahead.map((p, k) => `<td${top[k] === b ? ' class="top-one"' : ''}><span>${pct(p)}</span></td>`).join('')}</tr>`).join('')}</tbody></table>`;

  const c = d.curve, last = c.spent.length - 1, at = x => c.spent.reduce((a, s, k) => Math.abs(s - x) < Math.abs(c.spent[a] - x) ? k : a, 0), k1 = at(1000), plot = $('plot');
  $('plot-note').textContent = L(`At $1,000 in all, the chance was ${Math.round(c.winfall[k1] * 100)}% in the Selbees' game and is ${pct(c.toto[k1])} in TOTO.`, `投注总额 1,000 元时，Selbee 夫妇的彩票盈利机会为 ${Math.round(c.winfall[k1] * 100)}%，TOTO 为 ${pct(c.toto[k1])}。`);
  function draw() {
    const W = plot.clientWidth, H = W < 560 ? 270 : 340, l = 44, r = 14, t = 14, b = 34, x = s => l + Math.log10(s) / 4 * (W - l - r), y = p => t + (1 - p) * (H - t - b);
    const line = (v, cls) => `<path class="curve ${cls}" d="M${v.map((p, k) => `${x(c.spent[k]).toFixed(1)} ${y(p).toFixed(1)}`).join('L')}"/>`;
    plot.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L("Line chart. The chance of being ahead rises towards 100% in the Selbees' game and stays under 15% in TOTO, falling below 1% at large amounts.", '折线图：Selbee 夫妇的彩票盈利机会升至接近 100%，TOTO 始终低于 15%，投注额大时降至 1% 以下。')}">${[0, .25, .5, .75, 1].map(p => `<line class="rule" x1="${l}" x2="${W - r}" y1="${y(p)}" y2="${y(p)}"/><text x="${l - 8}" y="${y(p) + 5}" text-anchor="end">${p * 100}%</text>`).join('')}${[1, 10, 100, 1000, 10000].filter(s => W > 560 || s !== 1000).map(s => `<text x="${x(s)}" y="${H - 8}" text-anchor="${s === 1 ? 'start' : s === 10000 ? 'end' : 'middle'}">$${s.toLocaleString()}</text>`).join('')}${line(c.winfall, 'is-them')}${line(c.toto, 'is-toto')}<g></g></svg><div class="tip" hidden></div>`;
    const svg = plot.firstChild, g = svg.querySelector('g'), tip = plot.lastChild;
    svg.onpointermove = svg.onpointerdown = e => { const px = e.clientX - svg.getBoundingClientRect().left, k = c.spent.reduce((a, s, j) => Math.abs(x(s) - px) < Math.abs(x(c.spent[a]) - px) ? j : a, 0), X = x(c.spent[k]);
      g.innerHTML = `<line class="hair" x1="${X}" x2="${X}" y1="${t}" y2="${H - b}"/><circle class="spot is-them" r="5" cx="${X}" cy="${y(c.winfall[k])}"/><circle class="spot is-toto" r="5" cx="${X}" cy="${y(c.toto[k])}"/>`;
      tip.innerHTML = `<b>$${c.spent[k].toLocaleString()}</b><br><i class="tag is-them"></i> ${L('Selbees', 'Selbee 夫妇')} ${pct(c.winfall[k])}<br><i class="tag is-toto"></i> TOTO ${pct(c.toto[k])}`; tip.hidden = false; tip.style.left = (X > W / 2 ? X - tip.offsetWidth - 12 : X + 12) + 'px'; };
    svg.onpointerleave = () => { g.innerHTML = ''; tip.hidden = true; };
  }
  let w = 0; new ResizeObserver(() => { if (plot.clientWidth !== w) { w = plot.clientWidth; draw(); } }).observe(plot);

  // The values .72 and .91 come from toto/new-angles/breakeven.py (413 draws, 3832-4247).
  const W = [[L('TOTO, an average draw', 'TOTO，一般期数'), d.back, 'is-toto', 'S$'], [L('TOTO, the fourth draw of a rollover', 'TOTO，累积至第四期'), .72, 'is-toto', 'S$'], [L('TOTO, the best draw so far with rarely played numbers', 'TOTO，至今最佳一期加上冷门号码'), .91, 'is-toto', 'S$'], [L("The Selbees' game, when the jackpot rolled down", 'Selbee 夫妇的彩票（头奖下分时）'), d.winfall_back, 'is-them', 'US$']];
  $('worth').innerHTML = `<p class="small">${L('What a $1 ticket paid back on average, by our estimate. The dashed line is $1, where a bet breaks even.', '我们估计一张 1 元彩票平均拿回多少。虚线是 1 元，即收支平衡。')}</p>` + W.map(([n, v, cls, m]) => `<div><span>${n}</span><span class="paid ${cls}"><i style="width:${v / 2 * 100}%"></i><em></em></span><b>${m}${v.toFixed(2)}</b></div>`).join('');
  const a = d.past.ahead, m = d.past.methods, n = d.past.draws.toLocaleString();
  $('methods-text').textContent = L(`We also tested every method with bigger bets on ${n} past draws. At S$1 a draw, ${a[6]} of ${m} ended ahead. At S$924, ${a[12]} of ${m} did, each through a single top prize.`, `我们也用较大的投注在 ${n} 期过往开彩上测试了每种方法。每期 S$1 时，${m} 种中有 ${a[6]} 种盈利；每期 S$924 时有 ${a[12]} 种，每种都只靠一次头奖。`);
})();
