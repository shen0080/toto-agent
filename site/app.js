/* Fills the page from data.json, which the agent rewrites after every draw. */
{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const name = k => { if (NAMES[k]) return NAMES[k][0]; const c = k.match(/^challenger_(\d+)$/); if (c) return L('Challenger ', '挑战者 ') + c[1]; const [a, b] = k.split('+'); return b ? `${name(a)}${L(' + ', '＋')}${CHECK[b] || b}` : k; };
const LOCALE = L('en-SG', 'zh-CN'), end = L('.', '。');
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Intl.DateTimeFormat(LOCALE, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(Date.UTC(y, m - 1, d)); };
const time = s => new Intl.DateTimeFormat(LOCALE, {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
const mini = (t, win = []) => `<span class="mini">${t.map(n => `<b class="${win.includes(n) ? 'hit' : ''}">${+n}</b>`).join('')}</span>`;
const pick = (k, t) => `<div class="pick"><span>${esc(name(k))}</span>${mini(t)}</div>`;

// Top 3 members. Hidden until member accounts are switched on in config.js.
const cash = x => x == null ? '–' : (x < 0 ? '−' : x > 0 ? '+' : '') + 'S$' + Math.abs(x).toLocaleString('en-SG', {maximumFractionDigits: 2});
const bet = b => b > 6 ? L('System ', '系统 ') + +b : L('Ordinary bet', '普通投注');
if (window.Members) {
  $('top3').hidden = false;
  Members.top().then(rows => {
    $('top3-list').innerHTML = [0, 1, 2].map(i => { const r = rows[i]; return r
      ? `<li><i>${i + 1}</i><div><b>${esc(r.display_name)}</b><span>${esc(r.method)}</span><small>${bet(r.bet)}${L(`, ${+r.wins} ${r.wins == 1 ? 'win' : 'wins'} in ${+r.draws} draws`, `，${+r.draws} 期中 ${+r.wins} 次`)}</small></div><strong>${cash(+r.net)}</strong></li>`
      : `<li class="open"><i>${i + 1}</i><div><b>${L('Open place', '虚位以待')}</b><small>${L('Needs 5 scored draws and a win', '须有 5 期得分并至少中一次')}</small></div></li>`; }).join('');
  }).catch(e => { console.error(e); $('top3-list').innerHTML = `<li class="open"><div><small>${L("The ranking didn't load. Please refresh the page.", '排名未能载入，请刷新页面。')}</small></div></li>`; });
}

$('hetu').innerHTML = ART.hetu();
// One group at a time, with a button for each group and one for all of them.
function tabs(box, groups, head = '') {
  const draw = at => {
    box.innerHTML = `<div class="tabs" role="group" aria-label="${L('Show', '显示')}">${[...groups.map(g => g[0]), L('All', '全部')].map((t, i) => `<button type="button" aria-pressed="${i === at}">${esc(t)}</button>`).join('')}</div>${head}<div class="panes${at === groups.length ? ' all' : ''}">${groups.filter((g, i) => i === at || at === groups.length).map(g => `<div class="pane"><h3>${esc(g[0])}</h3>${g[1]}</div>`).join('')}</div>`;
    box.querySelectorAll('.tabs button').forEach((b, i) => b.addEventListener('click', () => { draw(i); box.querySelectorAll('.tabs button')[i].focus(); }));
  };
  draw(0);
}
function show(d) {
  const n = d.next, r = d.replay, by = Object.fromEntries(r.methods.map(m => [m.method, m.wins])), net = Object.fromEntries(r.methods.map(m => [m.method, m.net]));
  if (n) {
    const past = Date.now() > new Date(n.date + 'T18:30:00+08:00');
    $('tray').innerHTML = `<h3>${L(`${past ? 'The' : "Agent's pick for the"} ${esc(day(n.date))} draw`, `${esc(day(n.date))}开彩${past ? '' : '的智能体选号'}`)}</h3><div class="balls">${n.tickets.agent.map(x => `<b>${+x}</b>`).join('')}</div>
      <p>${L(`Draw ${+n.draw}. Version ${esc(n.version)}. Saved ${esc(time(n.locked_at))}, Singapore time.${past ? ' The result is scored here once it is published.' : ''}`,
        `第 ${+n.draw} 期。版本 ${esc(n.version)}。新加坡时间 ${esc(time(n.locked_at))}保存。${past ? '开彩结果公布后会在此计分。' : ''}`)}</p>`;
    const g = n.reading; $('luoshu').innerHTML = ART.luoshu(n.tickets.agent); $('hex').innerHTML = ART.hexagram(g.lines, g.moving_line);
    $('hex-text').textContent = L(`The agent's pick casts hexagram ${g.hexagram}, changing to ${g.changed} through line ${g.moving_line}, shown in red. The Plum Blossom reading is ${g.plum_blossom ? 'favourable' : 'unfavourable'} and the BaZi reading is ${g.bazi ? 'favourable' : 'unfavourable'}. In our test, favourable picks won no more often.`,
      `智能体的选号起得第 ${g.hexagram} 卦，第 ${g.moving_line} 爻动（红色），变为第 ${g.changed} 卦。梅花易数断为${g.plum_blossom ? '吉' : '不吉'}，八字断为${g.bazi ? '吉' : '不吉'}。在我们的测试中，断为吉的选号并没有更常中奖。`);
  } else document.querySelectorAll('[data-view=reading]').forEach(e => e.hidden = true), document.querySelectorAll('a[href$="#reading"]').forEach(a => a.remove()), $('tray').innerHTML = L('<h3>The next picks are on their way</h3><p>They appear here after the latest result is scored.</p>', '<h3>下一期选号即将出炉</h3><p>最新结果计分后便会显示在这里。</p>');

  const top = r.methods.reduce((a, b) => b.wins > a.wins ? b : a), max = 32, at = w => `${w / max * 100}%`;
  $('test-title').textContent = L(`On ${r.draws.toLocaleString('en-SG')} past draws, no method clearly beat random picks`, `过往 ${r.draws.toLocaleString('en-SG')} 期开彩中，没有方法明显胜过随机选号`);
  $('test-text').textContent = L(`An average random picker would win ${r.expected.toFixed(1)} times. The best method, ${name(top.method)}, won ${top.wins} times. With ${r.methods.length} methods tried, the luckiest of ${r.methods.length} random pickers does that well about ${Math.round(r.best_by_luck * 100)}% of the time, so it isn't evidence of skill.`,
    `随机选号平均会中 ${r.expected.toFixed(1)} 次。最好的方法“${name(top.method)}”中了 ${top.wins} 次。我们试了 ${r.methods.length} 种方法，而 ${r.methods.length} 个随机选号者中最幸运的一个，约有 ${Math.round(r.best_by_luck * 100)}% 的机会达到同样成绩，所以这不能证明方法有效。`);
  const paid = r.methods.filter(m => m.net != null), rich = paid.reduce((a, b) => b.net > a.net ? b : a), lost = paid.filter(m => m.net < 0).length;
  $('money-text').textContent = L(`With S$1 on every draw, ${lost} of ${paid.length} methods would have lost money, and a typical random picker would have lost S$${Math.abs(Math.round(r.money.typical))}. ${name(rich.method)} did best at ${cash(rich.net)}, and the best of ${r.money.compared} random pickers does that well about ${Math.round(r.money.best_by_luck * 100)}% of the time.`,
    `若每期投注 S$1，${paid.length} 种方法中有 ${lost} 种会亏钱，一般随机选号会亏 S$${Math.abs(Math.round(r.money.typical))}。“${name(rich.method)}”成绩最好，为 ${cash(rich.net)}，而 ${r.money.compared} 个随机选号者中最好的一个，约有 ${Math.round(r.money.best_by_luck * 100)}% 的机会达到同样成绩。`);
  const line = k => k in by ? `<div class="row ${k}"><div class="n">${esc(name(k))}<small>${esc(NAMES[k]?.[1] || '')}</small></div><div class="plot"><i class="zone" style="left:${at(r.low)};width:${at(r.high - r.low)}"></i><i class="mid" style="left:${at(r.expected)}"></i><i class="dot" style="left:${at(by[k])}"></i></div><div>${by[k]}</div><div>${cash(net[k])}</div></div>` : '';
  tabs($('chart'), FAMILIES.map(([f, ks]) => [f, ks.filter(k => k in by).sort((a, b) => by[b] - by[a]).map(line).join('')]),
    `<div class="row head"><div>${L('Method', '方法')}</div><div class="plot"></div><div>${L('Wins', '次数')}</div><div>${L('Money', '盈亏')}</div></div>` + line('agent'));
  $('test-note').textContent = L(`Draws ${r.first} to ${r.last}. The agent row is version 1, which gives every method one equal vote. The next 104 draws are set aside for one final check and haven't been scored. Money is prizes minus S$1 a draw; one big prize can decide it. A dash means it wasn't worked out for that vote. Entering all ${r.draws.toLocaleString('en-SG')} draws with one S$1 ticket would have cost S$${r.draws.toLocaleString('en-SG')}.`,
    `第 ${r.first} 至 ${r.last} 期。智能体一行是第 1 版，每种方法各有一票。之后的 104 期留作最后一次检验，尚未计分。盈亏为奖金减去每期 S$1，一次大奖就足以左右结果。短横线表示该项投票没有计算。${r.draws.toLocaleString('en-SG')} 期每期买一注 S$1，共需 S$${r.draws.toLocaleString('en-SG')}。`);

  const c = Object.entries(r.checks), b0 = c[0][1];
  $('div-text').textContent = L(`No. We checked the picks of ${r.checked_methods} methods with traditional Chinese readings and changed any pick the reading rejected. The checked picks won slightly less often than the originals, and none did better than chance.`,
    `没有。我们用传统中国占卜检验了 ${r.checked_methods} 种方法的选号，凡断为不吉的便更换。检验后的选号中奖次数比原来略少，也没有一种胜过运气。`);
  const bars = [[L('Average by chance', '纯凭运气的平均'), Math.round(b0.chance), 1], [L('No check', '不检验'), b0.before], ...c.map(([k, v]) => [CHECK[k] || k, v.after])];
  $('div-bars').innerHTML = bars.map(([l, v, ref]) => `<div class="bar ${ref ? 'ref' : ''}"><span>${esc(l)}</span><i style="width:${v / 330 * 100}%"></i><span>${v}</span></div>`).join('') + `<p class="small">${L(`Total wins for the ${r.checked_methods} methods over ${r.draws.toLocaleString('en-SG')} draws.`, `${r.checked_methods} 种方法在 ${r.draws.toLocaleString('en-SG')} 期中的总中奖次数。`)}</p>`;

  const a = d.live.agent, rr = d.live.random_rival;
  $('live-body').innerHTML = a ? `<div class="stats"><div><b>${a.draws}</b>${L('draws scored', '期已计分')}</div><div><b>${a.wins}</b>${L('agent wins', '次智能体中奖')}</div><div><b>${cash(a.net)}</b>${L('agent, prizes minus bets', '智能体，奖金减投注')}</div><div><b>${rr ? cash(rr.net) : '–'}</b>${L('random rival, prizes minus bets', '随机对手，奖金减投注')}</div></div>${a.waiting ? `<p class="small">${L(`${a.waiting} ${a.waiting === 1 ? 'result is' : 'results are'} waiting for the published prize amount.`, `${a.waiting} 期正等待公布奖金数额。`)}</p>` : ''}` +
    d.history.map(h => `<div class="draw"><h3>${esc(day(h.date))}${L(`, draw ${+h.draw}`, `，第 ${+h.draw} 期`)}</h3><div class="pair"><div><small>${L('Winning numbers, additional ', '中奖号码，附加号码 ')}${+h.additional}</small>${mini(h.win)}</div>${h.agent ? `<div><small>${L("Agent's pick, version ", '智能体选号，版本 ')}${esc(h.version)}${h.net == null ? '' : `${L(', ', '，')}${cash(h.net)}`}</small>${mini(h.agent, h.win)}</div>` : ''}</div>
      ${h.counted ? `<p>${h.winners.length ? L(`${h.winners.length} of ${h.tickets} picks matched 3 or more: ${esc(h.winners.map(name).join(', '))}.`, `${h.tickets} 组选号中有 ${h.winners.length} 组对中 3 个或以上：${esc(h.winners.map(name).join('、'))}。`) : L(`None of the ${h.tickets} picks matched 3 or more.`, `${h.tickets} 组选号都没有对中 3 个或以上。`)}</p>` : ''}<p class="small">${esc(h.notes.map(Lang.tr).join(L(' ', '')))} ${h.sources > 1 ? L('Result confirmed by two sources.', '开彩结果已由两个来源核实。') : L('Result from one source so far.', '开彩结果目前只有一个来源。')}</p></div>`).join('')
    : L(`<p>No draws scored yet.${n ? ` The first is draw ${+n.draw} on ${esc(day(n.date))}, and the result should appear here by the next morning.` : ''} Every draw stays on this list, win or lose.</p>`,
      `<p>尚未有开彩计分。${n ? `第一期是${esc(day(n.date))}的第 ${+n.draw} 期，结果应会在次日早上显示在这里。` : ''}无论输赢，每一期都会留在这份记录中。</p>`);

  if (n) {
    const T = n.tickets, used = new Set(['agent', ...FAMILIES.flatMap(f => f[1])]);
    $('picks-title').textContent = L(`Every pick for draw ${n.draw}`, `第 ${n.draw} 期的全部选号`);
    $('picks-text').textContent = L(`There are ${n.any_win.different} different picks here, so there is about a ${Math.round(n.any_win.chance * 100)}% chance that at least one matches 3 or more by luck alone. One winner on this list is not proof that a method works.`,
      `这里有 ${n.any_win.different} 组不同的选号，单凭运气，至少一组对中 3 个或以上的机会约为 ${Math.round(n.any_win.chance * 100)}%。其中一组中奖，并不证明那种方法有效。`);
    const list = (t, ks) => `<div><h3>${t}</h3>${ks.filter(k => k in T).map(k => pick(k, T[k])).join('')}</div>`, rest = Object.keys(T).filter(k => !used.has(k));
    const group = (f, ks) => [f, `<div class="picks">${ks.filter(k => n.tickets[k]).map(k => pick(k, n.tickets[k])).join('')}</div>`];
    tabs($('families'), [...FAMILIES.map(([f, ks]) => group(f, ks)), group(L('Divination checked', '占卜检验'), rest.filter(k => k.includes('+'))), group(L('Challengers', '挑战者'), rest.filter(k => !k.includes('+')))]);
  } else $('picks-text').hidden = $('families').hidden = true;

  $('recipes').innerHTML = `<div class="recipe"><h3>${L('Current version: ', '现有版本：')}${esc(d.champion.version)}</h3><p>${esc(Lang.tr(d.champion.recipe))}${end}</p></div>` + d.challengers.map(c => `<div class="recipe"><h3>${name('challenger_' + +c.id)}</h3><p>${esc(Lang.tr(c.recipe))}${end} ${L(`${c.replay_wins} wins on ${c.replay_draws.toLocaleString('en-SG')} past draws, but it was picked because of those, so they don't count.`, `它在过往 ${c.replay_draws.toLocaleString('en-SG')} 期中赢了 ${c.replay_wins} 次，但它正是因此被选中，所以不算数。`)}
    ${c.draws ? L(`Since draw ${+c.from_draw}: ${c.wins} wins in ${c.draws} draws, against ${c.champion_wins} for the current version. Evidence ${c.evidence.toFixed(1)} of the ${+c.needed} it needs.`, `自第 ${+c.from_draw} 期起：${c.draws} 期中赢 ${c.wins} 次，现有版本赢 ${c.champion_wins} 次。证据值 ${c.evidence.toFixed(1)}，需达到 ${+c.needed}。`) : L(`Its real test starts with draw ${+c.from_draw}.`, `真正的考验从第 ${+c.from_draw} 期开始。`)}</p></div>`).join('') +
    `<p class="small">${L('The second part of the version number goes up after every draw the agent learns from. The first goes up only when a challenger earns its place.', '智能体每从一期开彩中学习，版本号的第二部分便会增加。只有挑战者赢得位置时，第一部分才会增加。')}</p>`;
  $('updated').textContent = L(`Last updated ${time(d.updated)}, Singapore time.`, `最后更新：新加坡时间 ${time(d.updated)}。`);
}
fetch('data.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(show).catch(e => { console.error(e); $('tray').innerHTML = L("<h3>The picks didn't load</h3><p>Please refresh the page.</p>", '<h3>选号未能载入</h3><p>请刷新页面。</p>'); });
}
