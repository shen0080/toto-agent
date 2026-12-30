/* Fills the 4D page for the chosen game (games.js): Singapore from 4d.json, which fourd/update.py rewrites after every draw, the Malaysian operators from my/. */
{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const {GROUPS} = Names4D; let game = Games.now, since;                        // the game shown, and the first year of its past results
const about = k => Names4D.about(k, since), name = k => about(k)[0];

const {BETS, cost, chance, odds} = Bets4D, title = b => Bets4D.title(b, game), wins = b => Bets4D.wins(b, game);
const LOCALE = L('en-SG', 'zh-CN'), end = L('.', '。'), {count, money, cash} = Games;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Intl.DateTimeFormat(LOCALE, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(Date.UTC(y, m - 1, d)); };
const time = s => new Intl.DateTimeFormat(LOCALE, {day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(new Date(s));
const num = (n, hit) => `<b class="num${hit ? ' hit' : ''}">${esc(n)}</b>`;
const often = x => x > .99 ? L('nearly all', '99% 以上') : Math.round(x * 100) + '%';
const PRIZES = [['first', L('1st prize', '头奖')], ['second', L('2nd prize', '二奖')], ['third', L('3rd prize', '三奖')]];

function buttons(box, items, at, pick, label) {
  box.innerHTML = `<div class="tabs" role="group" aria-label="${label}">${items.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === String(at)}">${t}</button>`).join('')}</div>`;
  box.onclick = e => { const k = e.target.dataset.k; if (k == null) return; pick(k); box.querySelector(`[data-k="${k}"]`).focus({preventScroll: true}); };
}
// One family of methods at a time, with a button for each and one for all of them.
const opened = {};
function families(id, groups, head = '') {
  const box = $(id), at = opened[id] ?? '0'; box.innerHTML = '<div></div><div></div>';
  buttons(box.firstChild, [...groups.map((g, i) => [String(i), g[0]]), ['all', L('All', '全部')]], at, k => { opened[id] = k; families(id, groups, head); $(id).querySelector(`[data-k="${k}"]`).focus({preventScroll: true}); }, L('Show', '显示'));
  box.lastChild.innerHTML = head + `<div class="panes${at === 'all' ? ' all' : ''}">${groups.filter((g, i) => at === 'all' || at === String(i)).map(g => `<div class="pane"><h3>${g[0]}</h3>${g[1]}</div>`).join('')}</div>`;
}

let bet = 'big';                                 // the bet type shown on the results views
function results(d) {
  const r = d.replay, S = r.bets[bet], rows = Object.entries(S.methods).map(([k, m]) => ({k, ...m, net: m.prizes - m.spent})), all = Object.fromEntries(rows.map(x => [x.k, x]));
  const any = bet === 'ibet' || bet === 'system';
  for (const id of ['test-bets', 'live-bets']) buttons($(id), Object.keys(BETS).map(b => [b, title(b)]), bet, k => { bet = k; results(d); }, L('Bet type', '投注类型'));
  $('test-title').textContent = L(`On ${count(r.draws)} past ${game.my ? game.name + ' ' : ''}draws, no method clearly beat luck`, `${game.my ? game.name : ''}过往 ${count(r.draws)} 期开彩中，没有方法明显胜过运气`);
  const lucky = rows.reduce((a, b) => b.luck < a.luck ? b : a), rich = rows.reduce((a, b) => b.net > a.net ? b : a), lost = rows.filter(x => x.net < 0).length;
  $('test-text').textContent = L(`${wins(bet)}. The luckiest method here, ${name(lucky.k)}, won ${lucky.wins} times where luck alone averages ${lucky.expected}. With ${rows.length} methods tried${game.my ? ' at each of 3 operators' : ''}, luck produces a result at least that good about ${often(S.best_by_luck)} of the time, so it isn't evidence of skill.`,
    `${wins(bet)}。这里最幸运的方法“${name(lucky.k)}”中了 ${lucky.wins} 次，单凭运气平均为 ${lucky.expected} 次。${game.my ? '在三家公司各' : ''}试了 ${rows.length} 种方法，单凭运气也约有 ${often(S.best_by_luck)} 的机会出现这么好的成绩，所以这不能证明方法有效。`);
  $('money-text').textContent = L(`Betting on every draw, ${lost === rows.length ? `all ${lost}` : `${lost} of ${rows.length}`} methods would have lost money. ${name(rich.k)} ended best at ${cash(rich.net)}. ${rich.net > 0 ? `Its largest single win was ${money(rich.best)}, so without that one draw it would ${rich.net > rich.best ? 'still be ahead' : 'have lost money too'}.` : ''}`,
    `若每期都投注，${rows.length} 种方法中有 ${lost} 种会亏钱。“${name(rich.k)}”成绩最好，为 ${cash(rich.net)}。${rich.net > 0 ? `它最大的一次奖金是 ${money(rich.best)}，少了那一期${rich.net > rich.best ? '仍有盈余' : '同样会亏钱'}。` : ''}`);
  const max = Math.max(...rows.map(x => Math.max(x.wins, x.high))) * 1.08, at = w => `${w / max * 100}%`;
  const line = k => { const x = all[k]; return `<div class="row ${k}"><div class="n">${name(k)}<small>${about(k)[1]}</small>${bet === 'system' ? `<small>${L(`Cost ${money(x.spent)}, prizes ${money(x.prizes)}`, `费用 ${money(x.spent)}，奖金 ${money(x.prizes)}`)}</small>` : ''}</div><div class="plot"><i class="zone" style="left:${at(x.low)};width:${at(x.high - x.low)}"></i><i class="mid" style="left:${at(x.expected)}"></i><i class="dot" style="left:${at(x.wins)}"></i></div><div>${x.wins}</div><div>${cash(x.net)}</div></div>`; };
  families('chart', GROUPS.map(([f, ks]) => [f, testRows(ks.filter(k => all[k]).sort((a, b) => all[b].wins - all[a].wins), line, ks.includes('chord'))]), `<div class="row head"><div>${L('Method', '方法')}</div><div class="plot"></div><div>${L('Wins', '次数')}</div><div>${L('Money', '盈亏')}</div></div>` + line('agent'));
  $('test-note').textContent = L(`${game.my ? `${game.by} draws` : `Draws ${r.first} to ${r.last}`}, ${day(r.first_date)} to ${day(r.last_date)}, at today's prizes. A win is any prize, even one smaller than the bet. ${any ? 'Numbers with a repeated digit have fewer orders, so their luck range is lower. ' : ''}The agent row is revision 1, which gives every method one equal vote. The next ${r.sealed} draws are set aside for one final check and haven't been scored.`,
    `${game.my ? `${game.name} ` : `第 ${r.first} 至 ${r.last} 期（`}${day(r.first_date)}至${day(r.last_date)}${game.my ? '' : '）'}，按现行奖金计算。只要得奖便算中奖，即使奖金少于投注额。${any ? '有重复数字的号码排列较少，因此单凭运气的范围也较低。' : ''}智能体一行是第 1 修订版，每种方法各有一票。之后的 ${r.sealed} 期留作最后一次检验，尚未计分。`);

  const a = d.live[bet].agent, rr = d.live[bet].random_rival, n = d.next;
  $('live-body').innerHTML = (a ? `<div class="stats"><div><b>${a.draws}</b>${L('draws scored', '期已计分')}</div><div><b>${a.wins}</b>${L('agent wins', '次智能体中奖')}</div><div><b>${cash(a.prizes - a.spent)}</b>${L('agent, prizes minus bets', '智能体，奖金减投注')}</div><div><b>${cash(rr.prizes - rr.spent)}</b>${L('random rival, prizes minus bets', '随机对手，奖金减投注')}</div></div>`
    : `<p>${L(`No ${game.my ? game.name : '4D'} draws scored yet.${n ? ` The first is ${game.my ? 'the draw' : 'draw ' + n.draw} on ${day(n.date)}, and the result should appear here by the next morning.` : ''} Every draw stays on this record, win or lose.`, `尚未有${game.my ? game.name : ' 4D '}开彩计分。${n ? `第一期是${day(n.date)}${game.my ? '的开彩' : `的第 ${n.draw} 期`}，结果应会在次日早上显示在这里。` : ''}无论输赢，每一期都会留在这份记录中。`)}</p>`) + d.history.map(h => {
    const x = h.bets?.[bet], won = x && Object.entries(x.winners);
    return `<div class="draw"><h3>${day(h.date)}${game.my ? '' : L(`, draw ${h.draw}`, `，第 ${h.draw} 期`)}</h3>${x ? `<p>${L("Agent's pick, version ", '智能体选号，版本 ')}${esc(h.version)} ${num(h.agent, x.prize)} ${cash(x.prize - x.cost)}</p>` : ''}${board(h.result)}
      ${x ? `<p>${won.length ? L(`${won.length} of ${h.picks} picks won with ${title(bet)}: ${won.map(([k, v]) => `${name(k)} (${money(v)})`).join(', ')}.`, `以${title(bet)}投注，${h.picks} 个选号中有 ${won.length} 个中奖：${won.map(([k, v]) => `${name(k)}（${money(v)}）`).join('、')}。`) : L(`None of the ${h.picks} picks won with ${title(bet)}.`, `以${title(bet)}投注，${h.picks} 个选号都没有中奖。`)}</p>` : ''}<p class="small">${esc(h.notes.map(Lang.tr).join(L(' ', '')))} ${L(`Result from ${h.sources} source${h.sources === 1 ? '' : 's'}.`, `开彩结果来自 ${h.sources} 个来源。`)}</p></div>`; }).join('');
}
// The top three prizes first; a link opens the other twenty.
const others = r => `<span>${game.my ? L('Special', '特别奖') : L('Starter', '入围奖')}</span><span class="nums">${r.starter.map(x => num(x)).join('')}</span><span>${L('Consolation', '安慰奖')}</span><span class="nums">${r.consolation.map(x => num(x)).join('')}</span>`;
const board = r => `<div class="result"><span>${L('Top three', '头三奖')}</span><span class="nums">${PRIZES.map(([k]) => num(r[k])).join('')}</span></div><details class="the-rest all-23"><summary>${SEE()}</summary><div class="result">${others(r)}</div></details>`;
const SEE = () => `<span>${L('See all 23 numbers', '查看全部 23 个号码')}</span><span>${L('Show the top three only', '只显示头三奖')}</span>`;
const open23 = on => { $('latest-more').hidden = !on; $('latest-all').setAttribute('aria-expanded', on); $('latest-all').textContent = on ? L('Show the top three only', '只显示头三奖') : L('See all 23 numbers', '查看全部 23 个号码'); };
$('latest-all').onclick = () => open23($('latest-more').hidden);

// The old diagrams behind the pick, and what the divination checks did on this game's past draws.
function reading(d) {
  const g = d.next?.reading, c = d.replay.checks, A = d.next?.tickets.agent; $('hetu').innerHTML = ART.hetu(); $('luoshu').innerHTML = ART.luoshu(A ? [...new Set(A)].map(Number) : []);
  $('hex').parentElement.hidden = !g;
  if (g) {
    $('hex').innerHTML = ART.hexagram(g.lines, g.moving_line);
    $('hex-text').textContent = L(`The agent's pick, ${A}, casts hexagram ${g.hexagram}, changing to ${g.changed} through line ${g.moving_line}, shown in red. The Plum Blossom reading is ${g.plum_blossom ? 'favourable' : 'unfavourable'} and the BaZi reading is ${g.bazi ? 'favourable' : 'unfavourable'}. Our test found no clear gain from favourable numbers.`,
      `智能体的选号 ${A} 起得第 ${g.hexagram} 卦，第 ${g.moving_line} 爻动（红色），变为第 ${g.changed} 卦。梅花易数断为${g.plum_blossom ? '吉' : '不吉'}，八字断为${g.bazi ? '吉' : '不吉'}。在我们的测试中，断为吉的号码没有明显优势。`);
  }
  $('div-text').parentElement.hidden = !c; if (!c) return;
  const bars = [[L('No check', '不检验'), c.before.wins, c.before.luck], ...Object.entries(c.after).map(([k, v]) => [CHECK[k], v.after, v.luck])], top = Math.max(...bars.flatMap(b => b.slice(1))) * 1.25;
  $('div-text').textContent = L(`Not that we can see. We took the numbers of ${c.methods} methods on past ${game.my ? game.name : '4D'} draws and replaced any that a traditional Chinese reading rejected. With or without a check, they won about as often as luck. The small gaps below are what luck alone produces.`,
    `看不出有帮助。我们取 ${c.methods} 种方法在过往${game.my ? game.name : ' 4D '}开彩中的号码，凡被传统中国占卜断为不吉的便更换。无论检验与否，中奖次数都与运气相近，以下的小差距单凭运气也会出现。`);
  $('div-bars').innerHTML = bars.map(([l, v, e]) => `<div class="bar"><span>${l}</span><i style="width:${v / top * 100}%"></i><span>${v}</span></div><div class="bar ref"><span>${L('Luck, for the same numbers', '同样号码单凭运气')}</span><i style="width:${e / top * 100}%"></i><span>${Math.round(e)}</span></div>`).join('')
    + `<p class="small">${L(`Wins in any order for the ${c.methods} methods together, over ${count(d.replay.draws)} draws.`, `${c.methods} 种方法在 ${count(d.replay.draws)} 期中不分次序的中奖总次数。`)}</p>`;
}
function show(d, g) {
  const n = d.next; game = g; since = d.replay.since;
  const newest = (r, draw, fresh = '') => {
    $('latest').innerHTML = PRIZES.map(([k, t]) => `<li><b>${t}</b>${num(r[k])}</li>`).join('');
    $('latest-all').hidden = !r.starter; $('latest-more').innerHTML = r.starter ? others(r) : ''; open23(!!r.starter && !$('latest-more').hidden);
    $('latest-note').textContent = L(`${game.my ? game.name : `Draw ${draw}`}, ${day(r.date)}. Always check with ${game.by}.${fresh}`, `${game.my ? game.name : `第 ${draw} 期`}，${day(r.date)}。请以${game.by}公布为准。${fresh}`) + Games.adults(game);
  };
  Live.stop(); newest(d.last, d.last_draw); if (!g.my) Live.watch('4d', n, r => newest(r, r.draw, Games.fresh()));
  if (n) {
    const past = Date.now() > new Date(n.date + 'T18:30:00+08:00'), T = n.tickets, A = T.agent, used = new Set(['agent', ...GROUPS.flatMap(g => g[1])]);
    const which = game.my ? game.name : '4D', pass = (what, x, small) => Share.button({title: what, numbers: x, draw: L(`${game.my ? 'draw' : `draw ${n.draw}`} on ${day(n.date)}`, `${game.my ? '' : `第 ${n.draw} 期，`}${day(n.date)}`), odds: Bets4D.said('big', x, game) + Games.adults(game), page: `4d.html?game=${game.id}#picks`, small});
    $('tray').innerHTML = `<h3>${L(`${past ? 'The' : `Agent's ${game.my ? game.name : '4D'} pick for the`} ${day(n.date)} draw`, `${game.my ? game.name + ' ' : ''}${day(n.date)}开彩${past ? '' : '的智能体 4D 选号'}`)}</h3><div class="balls four">${[...A].map(x => `<b>${esc(x)}</b>`).join('')}</div>${pass(L(`The agent's ${which} pick`, `智能体的 ${which} 选号`), A)}
      <p>${L(`Method: Recursive self-improvement training, revision ${parseInt(n.version)}. ${game.my ? 'Saved' : `Draw ${n.draw}, saved`} ${time(n.locked_at)}, Singapore time.${past ? ' The result is scored here once it is published.' : ''}`, `方法：递归式自我改进训练，第 ${parseInt(n.version)} 修订版。${game.my ? '' : `第 ${n.draw} 期，`}新加坡时间 ${time(n.locked_at)}保存。${past ? '开彩结果公布后会在此计分。' : ''}`)}</p>`;
    $('picks-table').innerHTML = `<h3>${L(`Ways to bet on ${A}`, `${A} 的投注方式`)}</h3><div class="bet-table" role="table"><div class="bet-row bet-four head" role="row"><span role="columnheader">${L('Bet', '投注')}</span><span role="columnheader">${L('Cost', '费用')}</span><span role="columnheader">${L('Chance of any prize', '中奖机会')}</span><span role="columnheader">${L('What wins', '怎样算中')}</span></div>${Object.keys(BETS).map(b =>
      `<div class="bet-row bet-four" role="row"><span role="cell">${title(b)}</span><span role="cell">${money(cost(b, A))}</span><span role="cell">${L(`1 in ${odds(chance(b, A))}`, `${odds(chance(b, A))} 分之 1`)}</span><span role="cell">${wins(b)}</span></div>`).join('')}</div>`;
    $('picks-title').textContent = game.my ? L(`Every pick for the next ${game.name} draw`, `${game.name}下一期的全部选号`) : L(`Every pick for 4D draw ${n.draw}`, `4D 第 ${n.draw} 期的全部选号`);
    const different = new Set(Object.values(T)), luck = 1 - (1 - different.size / 1e4) ** 23;
    $('picks-text').textContent = L(`There are ${different.size} different numbers here, so there is about a ${Math.round(luck * 100)}% chance that at least one wins a Big prize by luck alone. One winner on this list is not proof that a method works.`, `这里有 ${different.size} 个不同的号码，单凭运气，至少一个中“大”奖项的机会约为 ${Math.round(luck * 100)}%。其中一个中奖，并不证明那种方法有效。`);
    const group = (f, ks) => [f, `<div class="picks">${ks.filter(k => T[k]).map(k => `<div class="pick"><span>${name(k)}</span><div class="got">${num(T[k])}${pass(L(`${which} number by `, `${which} 号码，方法：`) + name(k), T[k], true)}</div></div>`).join('')}</div>`];
    const rest = Object.keys(T).filter(k => !used.has(k));
    families('families', [...GROUPS.map(g => group(...g)), group(L('Divination checked', '占卜检验'), rest.filter(k => k.includes('+'))), group(L('Challengers', '挑战者'), rest.filter(k => !k.includes('+')))]);
    $('picks-text').hidden = $('families').hidden = $('picks-table').hidden = false;
  } else { $('picks-title').textContent = L('Every pick for the next 4D draw', '下一期 4D 的全部选号'); $('tray').innerHTML = L('<h3>The next picks are on their way</h3><p>They appear here after the latest result is scored.</p>', '<h3>下一期选号即将出炉</h3><p>最新结果计分后便会显示在这里。</p>'); $('picks-text').hidden = $('families').hidden = $('picks-table').hidden = true; }
  const won = {name, day, num, title, bets: Object.keys(BETS), money, my: game.my, which: game.my ? game.name : '4D', groups: GROUPS};
  Winners.four($('winners'), d, won); Winners.past($('past-wins'), {...won, file: game.my ? game.id : '4d', before: b => { bet = b; results(d); }});
  results(d); reading(d);
  for (const id of ['members-top', 'home-top']) Games.top3($(id), title, '4d-methods.html');
  const v = parseInt(d.champion.version), far = (w, e) => (w - e < 0 ? '−' : '+') + Math.abs(w - e).toFixed(1);
  $('recipes').innerHTML = `<div class="recipe"><h3>${L(`Published now: ${game.my ? game.name : '4D'} revision ${v}`, `现已发布：${game.my ? game.name : '4D'} 第 ${v} 修订版`)}</h3><p>${esc(Lang.tr(d.champion.recipe))}${end}</p></div>` + Games.sandbox(d.training) + d.challengers.map(c => `<div class="recipe"><h3>${name('challenger_' + c.id)}</h3><p>${esc(Lang.tr(c.recipe))}${end} ${L(`${c.replay_wins} any-order wins on ${count(c.replay_draws)} past draws, but it was picked because of those, so they don't count.`, `它在过往 ${count(c.replay_draws)} 期中不计顺序赢了 ${c.replay_wins} 次，但它正是因此被选中，所以不算数。`)}
    ${c.draws ? L(`Since ${game.my ? 'then' : `draw ${c.from_draw}`}: ${c.wins} ${c.wins === 1 ? "win" : "wins"} in ${c.draws} ${c.draws === 1 ? "draw" : "draws"} (${far(c.wins, c.expected)} against luck), and ${c.champion_wins} for the current revision (${far(c.champion_wins, c.champion_expected)}). Evidence ${c.evidence.toFixed(1)} of the ${c.needed} it needs.`, `${game.my ? '此后' : `自第 ${c.from_draw} 期起`}：${c.draws} 期中赢 ${c.wins} 次（与运气相比 ${far(c.wins, c.expected)}），现有修订版赢 ${c.champion_wins} 次（${far(c.champion_wins, c.champion_expected)}）。证据值 ${c.evidence.toFixed(1)}，需达到 ${c.needed}。`) : game.my ? L('Its real test starts with the next draw.', '真正的考验从下一期开始。') : L(`Its real test starts with draw ${c.from_draw}.`, `真正的考验从第 ${c.from_draw} 期开始。`)}</p></div>`).join('') +
    `<p class="small">${L('The agent learns from every draw. The revision number goes up only when a challenger earns its place.', '智能体从每期开彩中学习，但只有挑战者赢得位置时，修订版号码才会增加。')}</p>`;
  $('updated').textContent = L(`Last updated ${time(d.updated)}, Singapore time.`, `最后更新：新加坡时间 ${time(d.updated)}。`);
}
Games.use(show, () => { $('tray').innerHTML = L("<h3>The picks didn't load</h3><p>Please refresh the page.</p>", '<h3>选号未能载入</h3><p>请刷新页面。</p>'); });
}
