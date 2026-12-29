/* Fills the page from data.json, which the agent rewrites after every draw. */
{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
// Revision 1 is version 1.x in the data: the part after the dot only counts the draws it has learned from.
const revision = v => parseInt(v);
const name = k => { if (NAMES[k]) return NAMES[k][0]; const c = k.match(/^challenger_(\d+)$/); if (c) return L('Challenger ', '挑战者 ') + c[1]; const [a, b] = k.split('+'); return b ? `${name(a)}${L(' + ', '＋')}${CHECK[b] || b}` : k; };
const LOCALE = L('en-SG', 'zh-CN'), end = L('.', '。');
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Intl.DateTimeFormat(LOCALE, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(Date.UTC(y, m - 1, d)); };
const time = s => new Intl.DateTimeFormat(LOCALE, {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
const mini = (t, win = []) => `<span class="mini">${t.map(n => `<b class="${win.includes(n) ? 'hit' : ''}">${+n}</b>`).join('')}</span>`;
const big = (list, t, win) => `<span class="mini">${Bets.balls(list, t, win)}</span>`;

// Top 3 members. Hidden until member accounts are switched on in config.js.
const cash = x => x == null ? '–' : (x < 0 ? '−' : x > 0 ? '+' : '') + 'S$' + Math.abs(x).toLocaleString('en-SG', {maximumFractionDigits: 2});
const betName = b => b > 6 ? L('System ', '系统 ') + +b : L('Ordinary bet', '普通投注');
if (window.Members) {
  $('top3').hidden = false;
  Members.top().then(rows => {
    $('top3-list').innerHTML = [0, 1, 2].map(i => { const r = rows[i]; return r
      ? `<li><i>${i + 1}</i><div><b>${esc(r.display_name)}</b><span>${esc(r.method)}</span><small>${betName(r.bet)}${L(`, ${+r.wins} ${r.wins == 1 ? 'win' : 'wins'} in ${+r.draws} draws`, `，${+r.draws} 期中 ${+r.wins} 次`)}</small></div><strong>${cash(+r.net)}</strong></li>`
      : `<li class="open"><i>${i + 1}</i><div><b>${L('Open place', '虚位以待')}</b><small>${L('Needs 5 scored draws and a win', '须有 5 期得分并至少中一次')}</small></div></li>`; }).join('');
  }).catch(e => { console.error(e); $('top3-list').innerHTML = `<li class="open"><div><small>${L("The ranking didn't load. Please refresh the page.", '排名未能载入，请刷新页面。')}</small></div></li>`; });
}

$('hetu').innerHTML = ART.hetu();
const often = x => x > .99 ? L('nearly all', '99% 以上') : Math.round(x * 100) + '%';
// One group at a time, with a button for each group and one for all of them.
function tabs(box, groups, head = '') {
  const draw = at => {
    box.dataset.at = at; box.innerHTML = `<div class="tabs" role="group" aria-label="${L('Show', '显示')}">${[...groups.map(g => g[0]), L('All', '全部')].map((t, i) => `<button type="button" aria-pressed="${i === at}">${esc(t)}</button>`).join('')}</div>${head}<div class="panes${at === groups.length ? ' all' : ''}">${groups.filter((g, i) => i === at || at === groups.length).map(g => `<div class="pane"><h3>${esc(g[0])}</h3>${g[1]}</div>`).join('')}</div>`;
    box.querySelectorAll('.tabs button').forEach((b, i) => b.addEventListener('click', () => { draw(i); box.querySelectorAll('.tabs button')[i].focus(); }));
  };
  draw(+box.dataset.at || 0);                    // the open group stays open when the bet type changes
}
let bet = '6';                                   // the bet type shown on the picks and results views
function show(d) {
  const change = t => { bet = t; show(d); };
  for (const id of ['picks-bets', 'test-bets', 'live-bets']) Bets.selector($(id), bet, change);
  document.querySelectorAll('.bet-why').forEach(p => { p.hidden = bet === '6'; p.textContent = bet === 'roll' ? Bets.ROLL + L(' ', '') + Bets.WHY : Bets.WHY; });
  const n = d.next, r = d.replay, small = bet === '6', cost = Bets.cost(bet), title = Bets.name(bet), S = small ? r : r.bets[bet], spent = cost * r.draws;
  // one row for each method: wins, and the money if every prize amount is known
  const rows = small ? r.methods : Object.entries(S.methods).map(([method, m]) => ({method, wins: m.wins, net: m.prizes == null ? null : m.prizes - spent, best: m.best, tops: m.tops}));
  const by = Object.fromEntries(rows.map(m => [m.method, m.wins])), net = Object.fromEntries(rows.map(m => [m.method, m.net]));
  const lists = n && (small ? n.tickets : n.lists || {});
  if (n) {
    const past = Date.now() > new Date(n.date + 'T18:30:00+08:00');
    $('tray').innerHTML = `<h3>${L(`${past ? 'The' : "Agent's pick for the"} ${esc(day(n.date))} draw`, `${esc(day(n.date))}开彩${past ? '' : '的智能体选号'}`)}</h3><div class="balls">${lists.agent ? Bets.balls(lists.agent, bet) : ''}</div>
      ${lists.agent ? `<p>${Crowd.line(lists.agent, bet)}</p>` : ''}
      ${lists.agent ? '' : `<p>${L(`${title} numbers start with draw ${n.draw + 1}.`, `${title} 的号码从第 ${n.draw + 1} 期开始提供。`)}</p>`}
      <p>${L(`${title}, ${Bets.sgd(cost)} a draw, simulated.`, `${title}，每期 ${Bets.sgd(cost)}（模拟）。`)}</p>
      <p>${L(`Method: Recursive self-improvement training, revision ${revision(n.version)}. Draw ${+n.draw}, saved ${esc(time(n.locked_at))}, Singapore time.${past ? ' The result is scored here once it is published.' : ''}`,
        `方法：递归式自我改进训练，第 ${revision(n.version)} 修订版。第 ${+n.draw} 期，新加坡时间 ${esc(time(n.locked_at))}保存。${past ? '开彩结果公布后会在此计分。' : ''}`)}</p>`;
    $('picks-odds').textContent = small ? L("These numbers don't improve your odds. An Ordinary ticket has about a 1 in 54 chance of matching 3 or more.", '这些号码不会提高您的中奖机会。普通投注对中 3 个或以上号码的机会约为 54 分之 1。')
      : L(`These numbers don't improve your odds. Any ${title} bet has about a 1 in ${Bets.odds(bet)} chance of matching 3 or more in at least one combination.`, `这些号码不会提高您的中奖机会。任何${title} 投注中，至少一组对中 3 个或以上号码的机会约为 ${Bets.odds(bet)} 分之 1。`);
    $('picks-late').hidden = small || !!n.lists_saved;
    $('picks-late').textContent = L(`The bigger bets were added after draw ${+n.draw}'s picks were saved, so only the Ordinary bet is scored for this draw. Every bet type is scored from draw ${n.draw + 1}.`, `较大的投注是在第 ${+n.draw} 期选号保存之后才加入，因此这一期只有普通投注计分。从第 ${n.draw + 1} 期起，所有投注类型都会计分。`);
    $('picks-table').innerHTML = n.lists ? `<h3>${L("The agent's numbers for every bet type", '智能体在每种投注类型的号码')}</h3>${Bets.table(n.lists.agent)}` : '';
    const g = n.reading; $('luoshu').innerHTML = ART.luoshu(n.tickets.agent); $('hex').innerHTML = ART.hexagram(g.lines, g.moving_line);
    $('hex-text').textContent = L(`The agent's pick casts hexagram ${g.hexagram}, changing to ${g.changed} through line ${g.moving_line}, shown in red. The Plum Blossom reading is ${g.plum_blossom ? 'favourable' : 'unfavourable'} and the BaZi reading is ${g.bazi ? 'favourable' : 'unfavourable'}. In our test, favourable picks won no more often.`,
      `智能体的选号起得第 ${g.hexagram} 卦，第 ${g.moving_line} 爻动（红色），变为第 ${g.changed} 卦。梅花易数断为${g.plum_blossom ? '吉' : '不吉'}，八字断为${g.bazi ? '吉' : '不吉'}。在我们的测试中，断为吉的选号并没有更常中奖。`);
  } else document.querySelectorAll('[data-view=reading]').forEach(e => e.hidden = true), document.querySelectorAll('a[href$="#reading"]').forEach(a => a.remove()), $('tray').innerHTML = L('<h3>The next picks are on their way</h3><p>They appear here after the latest result is scored.</p>', '<h3>下一期选号即将出炉</h3><p>最新结果计分后便会显示在这里。</p>');

  const top = rows.reduce((a, b) => b.wins > a.wins ? b : a), max = Math.max(top.wins, S.high) * 1.08, at = w => `${w / max * 100}%`;
  $('test-title').textContent = L(`On ${r.draws.toLocaleString('en-SG')} past draws, no method clearly beat random picks`, `过往 ${r.draws.toLocaleString('en-SG')} 期开彩中，没有方法明显胜过随机选号`);
  $('test-text').textContent = L(`${small ? 'An' : `With a ${title} bet on every draw, an`} average random picker would win ${S.expected.toFixed(1)} times. The best method, ${name(top.method)}, won ${top.wins} times. With ${rows.length} methods tried, the luckiest of ${rows.length} random pickers does that well about ${often(S.best_by_luck)} of the time, so it isn't evidence of skill.`,
    `${small ? '' : `若每期都投注${title}，`}随机选号平均会中 ${S.expected.toFixed(1)} 次。最好的方法“${name(top.method)}”中了 ${top.wins} 次。我们试了 ${rows.length} 种方法，而 ${rows.length} 个随机选号者中最幸运的一个，约有 ${often(S.best_by_luck)} 的机会达到同样成绩，所以这不能证明方法有效。`);
  const paid = rows.filter(m => m.net != null), rich = paid.reduce((a, b) => b.net > a.net ? b : a, {net: -Infinity}), lost = paid.filter(m => m.net < 0).length, waits = rows.length - paid.length;
  if (!small) $('money-text').textContent = L(`${title} costs ${Bets.sgd(cost)} a draw, so each method would have spent ${Bets.sgd(spent)} on ${r.draws.toLocaleString('en-SG')} draws. `, `${title} 每期 ${Bets.sgd(cost)}，${r.draws.toLocaleString('en-SG')} 期下来每种方法共花 ${Bets.sgd(spent)}。`)
    + (waits ? L(`${waits} of ${rows.length} methods won a bigger prize whose amount is still being collected, so their totals are missing.`, `${rows.length} 种方法中有 ${waits} 种中过奖金数额仍在收集的大奖，因此暂无总额。`)
      : L(`${lost === paid.length ? `All ${lost}` : `${lost} of ${paid.length}`} would have lost money.`, `${paid.length} 种方法中有 ${lost} 种会亏钱。`)
      + (rich.net > 0 && paid.every(m => m.net <= m.best) ? L(` ${paid.length - lost === 1 ? 'The other is ahead because of one lucky draw: without that draw it' : 'Each of the others is ahead because of one lucky draw: without its best draw, every one of them'} would have lost money too.`, `其余 ${paid.length - lost} 种只靠一次幸运开彩才有盈余：去掉最好的一期，同样会亏钱。`) : '')
      + (paid.some(m => m.tops) ? L(` ${paid.filter(m => m.tops).length} methods hit the top prize once. That isn't skill: ${paid.length} random pickers buying this many combinations would hit at least one about ${often(1 - Math.exp(-Bets.cost(bet) * r.draws * paid.length / 13983816))} of the time.`, `有 ${paid.filter(m => m.tops).length} 种方法中过一次头奖。这不代表方法有效：${paid.length} 个随机选号者买同样多的组合，约有 ${often(1 - Math.exp(-Bets.cost(bet) * r.draws * paid.length / 13983816))} 的机会至少中一次。`) : ''));
  else $('money-text').textContent = L(`With S$1 on every draw, ${lost} of ${paid.length} methods would have lost money, and a typical random picker would have lost S$${Math.abs(Math.round(r.money.typical))}. ${name(rich.method)} did best at ${cash(rich.net)}, and the best of ${r.money.compared} random pickers does that well about ${Math.round(r.money.best_by_luck * 100)}% of the time.`,
    `若每期投注 S$1，${paid.length} 种方法中有 ${lost} 种会亏钱，一般随机选号会亏 S$${Math.abs(Math.round(r.money.typical))}。“${name(rich.method)}”成绩最好，为 ${cash(rich.net)}，而 ${r.money.compared} 个随机选号者中最好的一个，约有 ${Math.round(r.money.best_by_luck * 100)}% 的机会达到同样成绩。`);
  const line = k => k in by ? `<div class="row ${k}"><div class="n">${esc(name(k))}<small>${esc(NAMES[k]?.[1] || '')}</small>${small ? '' : `<small>${L(`Cost ${Bets.sgd(spent)}, prizes ${net[k] == null ? 'being collected' : Bets.sgd(net[k] + spent)}`, `费用 ${Bets.sgd(spent)}，奖金${net[k] == null ? '收集中' : ' ' + Bets.sgd(net[k] + spent)}`)}${S.methods[k].tops ? L(', including one top prize', '，含一次头奖') : ''}</small>`}</div><div class="plot"><i class="zone" style="left:${at(S.low)};width:${at(S.high - S.low)}"></i><i class="mid" style="left:${at(S.expected)}"></i><i class="dot" style="left:${at(by[k])}"></i></div><div>${by[k]}</div><div>${cash(net[k])}</div></div>` : '';
  tabs($('chart'), FAMILIES.map(([f, ks]) => [f, ks.filter(k => k in by).sort((a, b) => by[b] - by[a]).map(line).join('')]),
    `<div class="row head"><div>${L('Method', '方法')}</div><div class="plot"></div><div>${L('Wins', '次数')}</div><div>${L('Money', '盈亏')}</div></div>` + line('agent'));
  $('test-note').textContent = !small ? L(`Draws ${r.first} to ${r.last}, each bet picked from earlier draws only. A win is any prize, even one smaller than the bet. The agent row is revision 1. The next 104 draws are set aside for one final check. Top prizes use each draw's published share. A real extra winner would have made that share smaller.`, `第 ${r.first} 至 ${r.last} 期，每次选号只用更早的开彩。只要得奖便算中奖，即使奖金少于投注额。智能体一行是第 1 修订版。之后的 104 期留作最后一次检验。大奖按每期公布的每份奖金计算；若真的多一人中奖，每份奖金会更少。`) : L(`Draws ${r.first} to ${r.last}. The agent row is revision 1, which gives every method one equal vote. The next 104 draws are set aside for one final check and haven't been scored. Money is prizes minus S$1 a draw; one big prize can decide it. A dash means it wasn't worked out for that vote. Entering all ${r.draws.toLocaleString('en-SG')} draws with one S$1 ticket would have cost S$${r.draws.toLocaleString('en-SG')}.`,
    `第 ${r.first} 至 ${r.last} 期。智能体一行是第 1 修订版，每种方法各有一票。之后的 104 期留作最后一次检验，尚未计分。盈亏为奖金减去每期 S$1，一次大奖就足以左右结果。短横线表示该项投票没有计算。${r.draws.toLocaleString('en-SG')} 期每期买一注 S$1，共需 S$${r.draws.toLocaleString('en-SG')}。`);

  const c = Object.entries(r.checks), b0 = c[0][1];
  $('div-text').textContent = L(`No. We checked the picks of ${r.checked_methods} methods with traditional Chinese readings and changed any pick the reading rejected. The checked picks won slightly less often than the originals, and none did better than chance.`,
    `没有。我们用传统中国占卜检验了 ${r.checked_methods} 种方法的选号，凡断为不吉的便更换。检验后的选号中奖次数比原来略少，也没有一种胜过运气。`);
  const bars = [[L('Average by chance', '纯凭运气的平均'), Math.round(b0.chance), 1], [L('No check', '不检验'), b0.before], ...c.map(([k, v]) => [CHECK[k] || k, v.after])];
  $('div-bars').innerHTML = bars.map(([l, v, ref]) => `<div class="bar ${ref ? 'ref' : ''}"><span>${esc(l)}</span><i style="width:${v / 330 * 100}%"></i><span>${v}</span></div>`).join('') + `<p class="small">${L(`Total wins for the ${r.checked_methods} methods over ${r.draws.toLocaleString('en-SG')} draws.`, `${r.checked_methods} 种方法在 ${r.draws.toLocaleString('en-SG')} 期中的总中奖次数。`)}</p>`;

  const tally = small ? d.live : Object.fromEntries(Object.entries(d.live_bets[bet] || {}).map(([k, x]) => [k, {...x, net: x.prizes - cost * (x.draws - x.waiting)}])), a = tally.agent, rr = tally.random_rival;
  // what the chosen bet type did in one draw; null if it wasn't saved in time
  const did = h => !h.counted ? null : small ? {list: h.agent, net: h.net, winners: h.winners, tickets: h.tickets} : h.bets[bet] && {list: h.agent_list, net: h.bets[bet].prize == null ? null : h.bets[bet].prize - cost, winners: h.bets[bet].winners, tickets: h.bets[bet].tickets};
  $('live-body').innerHTML = a ? `<div class="stats"><div><b>${a.draws}</b>${L('draws scored', '期已计分')}</div><div><b>${a.wins}</b>${L('agent wins', '次智能体中奖')}</div><div><b>${cash(a.net)}</b>${L('agent, prizes minus bets', '智能体，奖金减投注')}</div><div><b>${rr ? cash(rr.net) : '–'}</b>${L('random rival, prizes minus bets', '随机对手，奖金减投注')}</div></div>${a.waiting ? `<p class="small">${L(`${a.waiting} ${a.waiting === 1 ? 'result is' : 'results are'} waiting for the published prize amount.`, `${a.waiting} 期正等待公布奖金数额。`)}</p>` : ''}` +
    d.history.map(h => { const x = did(h); return `<div class="draw"><h3>${esc(day(h.date))}${L(`, draw ${+h.draw}`, `，第 ${+h.draw} 期`)}</h3><div class="pair"><div><small>${L('Winning numbers, additional ', '中奖号码，附加号码 ')}${+h.additional}</small>${mini(h.win)}</div>${x ? `<div><small>${L("Agent's pick, version ", '智能体选号，版本 ')}${esc(h.version)}${x.net == null ? '' : `${L(', ', '，')}${cash(x.net)}`}</small>${big(x.list, bet, h.win)}</div>` : ''}</div>
      ${x ? `<p>${x.winners.length ? L(`${x.winners.length} of ${x.tickets} picks matched 3 or more: ${esc(x.winners.map(name).join(', '))}.`, `${x.tickets} 组选号中有 ${x.winners.length} 组对中 3 个或以上：${esc(x.winners.map(name).join('、'))}。`) : L(`None of the ${x.tickets} picks matched 3 or more.`, `${x.tickets} 组选号都没有对中 3 个或以上。`)}</p>` : h.counted ? `<p>${L(`${title} wasn't saved before this draw, so it isn't scored.`, `${title} 在这一期开彩前尚未保存，因此不计分。`)}</p>` : ''}<p class="small">${esc(h.notes.map(Lang.tr).join(L(' ', '')))} ${h.sources > 1 ? L('Result confirmed by two sources.', '开彩结果已由两个来源核实。') : L('Result from one source so far.', '开彩结果目前只有一个来源。')}</p></div>`; }).join('')
    : L(`<p>No ${small ? '' : title + ' '}draws scored yet.${!n ? '' : !small && !n.lists_saved ? ` ${title} is scored from draw ${n.draw + 1}.` : ` The first is draw ${+n.draw} on ${esc(day(n.date))}, and the result should appear here by the next morning.`} Every draw stays on this list, win or lose.</p>`,
      `<p>尚未有${small ? '' : title + '的'}开彩计分。${!n ? '' : !small && !n.lists_saved ? `${title} 从第 ${n.draw + 1} 期起计分。` : `第一期是${esc(day(n.date))}的第 ${+n.draw} 期，结果应会在次日早上显示在这里。`}无论输赢，每一期都会留在这份记录中。</p>`);

  if (n) {
    const T = lists, wins = small ? n.any_win : n.any_wins?.[bet], used = new Set(['agent', ...FAMILIES.flatMap(f => f[1])]);
    $('picks-title').textContent = L(`Every pick for draw ${n.draw}`, `第 ${n.draw} 期的全部选号`);
    if (wins) $('picks-text').textContent = L(`There are ${wins.different} different picks here, so there is about a ${Math.round(wins.chance * 100)}% chance that at least one matches 3 or more by luck alone. One winner on this list is not proof that a method works.`,
      `这里有 ${wins.different} 组不同的选号，单凭运气，至少一组对中 3 个或以上的机会约为 ${Math.round(wins.chance * 100)}%。其中一组中奖，并不证明那种方法有效。`);
    const rest = Object.keys(T).filter(k => !used.has(k));
    const group = (f, ks) => [f, `<div class="picks">${ks.filter(k => T[k]).map(k => `<div class="pick"><span>${esc(name(k))}${Crowd.tag(T[k], bet)}</span>${big(T[k], bet)}</div>`).join('')}</div>`];
    tabs($('families'), [...FAMILIES.map(([f, ks]) => group(f, ks)), group(L('Divination checked', '占卜检验'), rest.filter(k => k.includes('+'))), group(L('Challengers', '挑战者'), rest.filter(k => !k.includes('+')))]);
  } else $('picks-text').hidden = $('families').hidden = true;

  $('recipes').innerHTML = `<div class="recipe"><h3>${L(`Published now: revision ${revision(d.champion.version)}`, `现已发布：第 ${revision(d.champion.version)} 修订版`)}</h3><p>${esc(Lang.tr(d.champion.recipe))}${end}</p></div>` + sandbox(d.training) + d.challengers.map(c => `<div class="recipe"><h3>${name('challenger_' + +c.id)}</h3><p>${esc(Lang.tr(c.recipe))}${end} ${L(`${c.replay_wins} wins on ${c.replay_draws.toLocaleString('en-SG')} past draws, but it was picked because of those, so they don't count.`, `它在过往 ${c.replay_draws.toLocaleString('en-SG')} 期中赢了 ${c.replay_wins} 次，但它正是因此被选中，所以不算数。`)}
    ${c.draws ? L(`Since draw ${+c.from_draw}: ${c.wins} wins in ${c.draws} draws, against ${c.champion_wins} for the current revision. Evidence ${c.evidence.toFixed(1)} of the ${+c.needed} it needs.`, `自第 ${+c.from_draw} 期起：${c.draws} 期中赢 ${c.wins} 次，现有修订版赢 ${c.champion_wins} 次。证据值 ${c.evidence.toFixed(1)}，需达到 ${+c.needed}。`) : L(`Its real test starts with draw ${+c.from_draw}.`, `真正的考验从第 ${+c.from_draw} 期开始。`)}</p></div>`).join('') +
    `<p class="small">${L('The agent learns from every draw. The revision number goes up only when a challenger earns its place.', '智能体从每期开彩中学习，但只有挑战者赢得位置时，修订版号码才会增加。')}</p>`;
  $('updated').textContent = L(`Last updated ${time(d.updated)}, Singapore time.`, `最后更新：新加坡时间 ${time(d.updated)}。`);
}
// The hourly training in short, for every game's Revisions. t: d.training, missing until the game has trained.
function sandbox(t) {
  if (!t) return '';
  const avg = x => x.average.toFixed(3), many = x => x.toLocaleString('en-SG'), old = t.earlier || [];
  return `<div class="recipe"><h3>${L('Hourly sandbox training', '每小时沙盒训练')}</h3><p>${L(`${many(t.formulas)} formulas, built from ${t.blocks} ingredients, tested in ${many(t.real.replays)} replays of past draws. Average matches per draw: ${avg(t.real)} on real draws, ${avg(t.fake)} on fake random draws, and ${t.chance.toFixed(3)} by chance. Unless the real draws stay clearly ahead of the fake ones, the training hasn't found a pattern. Last trained ${time(t.updated)}.${old.map(e => ` Before that, with ${e.blocks} ingredients: ${many(e.formulas)} formulas, ${avg(e.real)} on real draws and ${avg(e.fake)} on fake ones.`).join('')}`,
    `已在 ${many(t.real.replays)} 次过往开彩重玩中测试 ${many(t.formulas)} 个由 ${t.blocks} 种素材组成的公式。平均每期对中号码数：真实开彩 ${avg(t.real)}，虚构的随机开彩 ${avg(t.fake)}，随机水平 ${t.chance.toFixed(3)}。除非真实开彩的成绩持续明显高于虚构开彩，否则训练并未找到规律。最近训练：${time(t.updated)}。${old.map(e => `此前使用 ${e.blocks} 种素材：${many(e.formulas)} 个公式，真实开彩 ${avg(e.real)}，虚构开彩 ${avg(e.fake)}。`).join('')}`)}</p></div>`;
}
Games.use((d, g) => g.my ? MyToto(d, g, {$, esc, day, time, mini, often, tabs, sandbox}) : show(d), () => { $('tray').innerHTML = L("<h3>The picks didn't load</h3><p>Please refresh the page.</p>", '<h3>选号未能载入</h3><p>请刷新页面。</p>'); });
}
