/* Fills the 4D page from 4d.json, which fourd/update.py rewrites after every draw. */
{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
// The methods that differ from the TOTO ones in names.js.
const DIGITS = L('most-chosen digit in each place', '每个位置最多方法选中的数字');
const OWN = {
  hot_digits: [L('Hot digits', '热门数字'), L('drawn most often in each place since 1991', '1991 年以来每个位置最常开出')], hot_last_50: [L('Hot lately', '近期热门'), L('digits drawn most in the last 50 draws', '最近 50 期最常开出的数字')], cold_last_50: [L('Cold lately', '近期冷门'), L('digits drawn least in the last 50 draws', '最近 50 期最少开出的数字')],
  follows_last_draw: [L('Follow-ons', '跟随数字'), L('digits often drawn after the last first prize', '上期头奖之后常开出的数字')], common_pairs: [L('Common pairs', '常见对子'), L('digits often side by side', '常相邻开出的数字')], hot_number: [L('Hot number', '热门号码'), L('the 4D number drawn most often since 1991', '1991 年以来最常开出的 4D 号码')],
  overdue_number: [L('Overdue number', '久未开出的号码'), L('the 4D number longest since last drawn', '距上次开出最久的 4D 号码')], learned_model: [L('Machine learning', '机器学习'), L('regression on recent and past digit counts', '以近期和过往数字次数作回归')],
  combined_vote: [L('Statistics vote', '统计投票'), DIGITS], metaphysical_vote: [L('Metaphysics vote', '玄学投票'), DIGITS], astrophysics_vote: [L('Sky vote', '天象投票'), DIGITS]};
const GROUPS = [[L('Statistics', '统计'), ['hot_digits', 'hot_last_50', 'cold_last_50', 'recent_weighted', 'follows_last_draw', 'common_pairs', 'hot_number', 'overdue_number', 'learned_model', 'combined_vote']],
  [L('Metaphysics', '玄学'), ['chinese_bazi', 'chinese_iching', 'western_astrology', 'western_numerology', 'indian_vedic', 'egyptian_decans', 'metaphysical_vote']],
  [L('Sky and season', '天象与季节'), ['season', 'moon_phase', 'moon_direction', 'moon_distance', 'tidal_force', 'planet_pull_direction', 'planet_pull_strength', 'astrophysics_vote']]];
const about = k => OWN[k] || NAMES[k] || [k.startsWith('challenger_') ? L('Challenger ', '挑战者 ') + parseInt(k.slice(11)) : k, ''], name = k => about(k)[0];

// Bet types. orders(n) is how many different orders the four digits have; prices and prizes are in fourd/bets.py.
const orders = n => { const c = {}; for (const d of n) c[d] = (c[d] || 0) + 1; return Object.values(c).reduce((a, k) => a / [1, 1, 2, 6, 24][k], 24); };
const BETS = {big: [L('Big', '大（Big）'), () => 1, () => 1, 23, L('Exact number, any of the five prize groups', '号码完全对中，五组奖项皆可')], small: [L('Small', '小（Small）'), () => 1, () => 1, 3, L('Exact number, top three prizes only, paid more', '号码完全对中，只限头三奖，奖金较高')],
  ibet: [L('iBet Big', 'iBet 大'), () => 1, orders, 23, L('Any order for S$1, with smaller prizes', '不计顺序，只需 S$1，奖金较小')], system: [L('System Big', '系统大'), orders, orders, 23, L('Any order, S$1 on each one', '不计顺序，每种排列各投 S$1')]};
const title = b => BETS[b][0], cost = (b, n) => BETS[b][1](n), chance = (b, n) => 1 - (1 - BETS[b][2](n) / 1e4) ** BETS[b][3];
const odds = x => Math.round(1 / x).toLocaleString('en-SG');
const LOCALE = L('en-SG', 'zh-CN'), end = L('.', '。'), count = n => n.toLocaleString('en-SG'), sgd = x => 'S$' + count(x);
const cash = x => (x < 0 ? '−' : x > 0 ? '+' : '') + sgd(Math.abs(x));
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
  $('test-title').textContent = L(`On ${count(r.draws)} past draws, no method clearly beat luck`, `过往 ${count(r.draws)} 期开彩中，没有方法明显胜过运气`);
  const lucky = rows.reduce((a, b) => b.luck < a.luck ? b : a), rich = rows.reduce((a, b) => b.net > a.net ? b : a), lost = rows.filter(x => x.net < 0).length;
  $('test-text').textContent = L(`${BETS[bet][4]}. The luckiest method here, ${name(lucky.k)}, won ${lucky.wins} times where luck alone averages ${lucky.expected}. With ${rows.length} methods tried, luck produces a result at least that good about ${often(S.best_by_luck)} of the time, so it isn't evidence of skill.`,
    `${BETS[bet][4]}。这里最幸运的方法“${name(lucky.k)}”中了 ${lucky.wins} 次，单凭运气平均为 ${lucky.expected} 次。试了 ${rows.length} 种方法，单凭运气也约有 ${often(S.best_by_luck)} 的机会出现这么好的成绩，所以这不能证明方法有效。`);
  $('money-text').textContent = L(`Betting on every draw, ${lost === rows.length ? `all ${lost}` : `${lost} of ${rows.length}`} methods would have lost money. ${name(rich.k)} ended best at ${cash(rich.net)}. ${rich.net > 0 ? `Its largest single win was ${sgd(rich.best)}, so without that one draw it would ${rich.net > rich.best ? 'still be ahead' : 'have lost money too'}.` : ''}`,
    `若每期都投注，${rows.length} 种方法中有 ${lost} 种会亏钱。“${name(rich.k)}”成绩最好，为 ${cash(rich.net)}。${rich.net > 0 ? `它最大的一次奖金是 ${sgd(rich.best)}，少了那一期${rich.net > rich.best ? '仍有盈余' : '同样会亏钱'}。` : ''}`);
  const max = Math.max(...rows.map(x => Math.max(x.wins, x.high))) * 1.08, at = w => `${w / max * 100}%`;
  const line = k => { const x = all[k]; return `<div class="row ${k}"><div class="n">${name(k)}<small>${about(k)[1]}</small>${bet === 'system' ? `<small>${L(`Cost ${sgd(x.spent)}, prizes ${sgd(x.prizes)}`, `费用 ${sgd(x.spent)}，奖金 ${sgd(x.prizes)}`)}</small>` : ''}</div><div class="plot"><i class="zone" style="left:${at(x.low)};width:${at(x.high - x.low)}"></i><i class="mid" style="left:${at(x.expected)}"></i><i class="dot" style="left:${at(x.wins)}"></i></div><div>${x.wins}</div><div>${cash(x.net)}</div></div>`; };
  families('chart', GROUPS.map(([f, ks]) => [f, [...ks].sort((a, b) => all[b].wins - all[a].wins).map(line).join('')]), `<div class="row head"><div>${L('Method', '方法')}</div><div class="plot"></div><div>${L('Wins', '次数')}</div><div>${L('Money', '盈亏')}</div></div>` + line('agent'));
  $('test-note').textContent = L(`Draws ${r.first} to ${r.last}, ${day(r.first_date)} to ${day(r.last_date)}, at today's prizes. A win is any prize, even one smaller than the bet. ${any ? 'Numbers with a repeated digit have fewer orders, so their luck range is lower. ' : ''}The agent row is revision 1, which gives every method one equal vote. The next ${r.sealed} draws are set aside for one final check and haven't been scored.`,
    `第 ${r.first} 至 ${r.last} 期（${day(r.first_date)}至${day(r.last_date)}），按现行奖金计算。只要得奖便算中奖，即使奖金少于投注额。${any ? '有重复数字的号码排列较少，因此单凭运气的范围也较低。' : ''}智能体一行是第 1 修订版，每种方法各有一票。之后的 ${r.sealed} 期留作最后一次检验，尚未计分。`);

  const a = d.live[bet].agent, rr = d.live[bet].random_rival, n = d.next;
  $('live-body').innerHTML = (a ? `<div class="stats"><div><b>${a.draws}</b>${L('draws scored', '期已计分')}</div><div><b>${a.wins}</b>${L('agent wins', '次智能体中奖')}</div><div><b>${cash(a.prizes - a.spent)}</b>${L('agent, prizes minus bets', '智能体，奖金减投注')}</div><div><b>${cash(rr.prizes - rr.spent)}</b>${L('random rival, prizes minus bets', '随机对手，奖金减投注')}</div></div>`
    : `<p>${L(`No 4D draws scored yet.${n ? ` The first is draw ${n.draw} on ${day(n.date)}, and the result should appear here by the next morning.` : ''} Every draw stays on this record, win or lose.`, `尚未有 4D 开彩计分。${n ? `第一期是${day(n.date)}的第 ${n.draw} 期，结果应会在次日早上显示在这里。` : ''}无论输赢，每一期都会留在这份记录中。`)}</p>`) + d.history.map(h => {
    const x = h.bets?.[bet], won = x && Object.entries(x.winners);
    return `<div class="draw"><h3>${day(h.date)}${L(`, draw ${h.draw}`, `，第 ${h.draw} 期`)}</h3>${x ? `<p>${L("Agent's pick, version ", '智能体选号，版本 ')}${esc(h.version)} ${num(h.agent, x.prize)} ${cash(x.prize - x.cost)}</p>` : ''}${board(h.result)}
      ${x ? `<p>${won.length ? L(`${won.length} of ${h.picks} picks won with ${title(bet)}: ${won.map(([k, v]) => `${name(k)} (${sgd(v)})`).join(', ')}.`, `以${title(bet)}投注，${h.picks} 个选号中有 ${won.length} 个中奖：${won.map(([k, v]) => `${name(k)}（${sgd(v)}）`).join('、')}。`) : L(`None of the ${h.picks} picks won with ${title(bet)}.`, `以${title(bet)}投注，${h.picks} 个选号都没有中奖。`)}</p>` : ''}<p class="small">${esc(h.notes.map(Lang.tr).join(L(' ', '')))} ${L(`Result confirmed by ${h.sources} sources.`, `开彩结果已由 ${h.sources} 个来源核实。`)}</p></div>`; }).join('');
}
const board = r => `<div class="result"><span>${L('Top three', '头三奖')}</span><span class="nums">${PRIZES.map(([k]) => num(r[k])).join('')}</span><span>${L('Starter', '入围奖')}</span><span class="nums">${r.starter.map(x => num(x)).join('')}</span><span>${L('Consolation', '安慰奖')}</span><span class="nums">${r.consolation.map(x => num(x)).join('')}</span></div>`;

function show(d) {
  const n = d.next;
  $('latest').innerHTML = PRIZES.map(([k, t]) => `<li><b>${t}</b>${num(d.last[k])}</li>`).join('');
  $('latest-note').textContent = L(`Draw ${d.last_draw}, ${day(d.last.date)}. Always check with Singapore Pools.`, `第 ${d.last_draw} 期，${day(d.last.date)}。请以新加坡博彩公司公布为准。`);
  if (n) {
    const past = Date.now() > new Date(n.date + 'T18:30:00+08:00'), T = n.tickets, A = T.agent, used = new Set(['agent', ...GROUPS.flatMap(g => g[1])]);
    $('tray').innerHTML = `<h3>${L(`${past ? 'The' : "Agent's 4D pick for the"} ${day(n.date)} draw`, `${day(n.date)}开彩${past ? '' : '的智能体 4D 选号'}`)}</h3><div class="balls four">${[...A].map(x => `<b>${esc(x)}</b>`).join('')}</div>
      <p>${L(`Method: Recursive self-improvement training, revision ${parseInt(n.version)}. Draw ${n.draw}, saved ${time(n.locked_at)}, Singapore time.${past ? ' The result is scored here once it is published.' : ''}`, `方法：递归式自我改进训练，第 ${parseInt(n.version)} 修订版。第 ${n.draw} 期，新加坡时间 ${time(n.locked_at)}保存。${past ? '开彩结果公布后会在此计分。' : ''}`)}</p>`;
    $('picks-table').innerHTML = `<h3>${L(`Ways to bet on ${A}`, `${A} 的投注方式`)}</h3><div class="bet-table" role="table"><div class="bet-row bet-four head" role="row"><span role="columnheader">${L('Bet', '投注')}</span><span role="columnheader">${L('Cost', '费用')}</span><span role="columnheader">${L('Chance of any prize', '中奖机会')}</span><span role="columnheader">${L('What wins', '怎样算中')}</span></div>${Object.keys(BETS).map(b =>
      `<div class="bet-row bet-four" role="row"><span role="cell">${title(b)}</span><span role="cell">${sgd(cost(b, A))}</span><span role="cell">${L(`1 in ${odds(chance(b, A))}`, `${odds(chance(b, A))} 分之 1`)}</span><span role="cell">${BETS[b][4]}</span></div>`).join('')}</div>`;
    $('picks-title').textContent = L(`Every pick for 4D draw ${n.draw}`, `4D 第 ${n.draw} 期的全部选号`);
    const different = new Set(Object.values(T)), luck = 1 - (1 - different.size / 1e4) ** 23;
    $('picks-text').textContent = L(`There are ${different.size} different numbers here, so there is about a ${Math.round(luck * 100)}% chance that at least one wins a Big prize by luck alone. One winner on this list is not proof that a method works.`, `这里有 ${different.size} 个不同的号码，单凭运气，至少一个中“大”奖项的机会约为 ${Math.round(luck * 100)}%。其中一个中奖，并不证明那种方法有效。`);
    const group = (f, ks) => [f, `<div class="picks">${ks.map(k => `<div class="pick"><span>${name(k)}</span>${num(T[k])}</div>`).join('')}</div>`];
    families('families', [...GROUPS.map(g => group(...g)), group(L('Challengers', '挑战者'), Object.keys(T).filter(k => !used.has(k)))]);
  } else { $('tray').innerHTML = L('<h3>The next picks are on their way</h3><p>They appear here after the latest result is scored.</p>', '<h3>下一期选号即将出炉</h3><p>最新结果计分后便会显示在这里。</p>'); $('picks-text').hidden = $('families').hidden = true; }
  results(d);
  const v = parseInt(d.champion.version), far = (w, e) => (w - e < 0 ? '−' : '+') + Math.abs(w - e).toFixed(1);
  $('recipes').innerHTML = `<div class="recipe"><h3>${L(`Published now: 4D revision ${v}`, `现已发布：4D 第 ${v} 修订版`)}</h3><p>${esc(Lang.tr(d.champion.recipe))}${end}</p></div>` + d.challengers.map(c => `<div class="recipe"><h3>${name('challenger_' + c.id)}</h3><p>${esc(Lang.tr(c.recipe))}${end} ${L(`${c.replay_wins} any-order wins on ${count(c.replay_draws)} past draws, but it was picked because of those, so they don't count.`, `它在过往 ${count(c.replay_draws)} 期中不计顺序赢了 ${c.replay_wins} 次，但它正是因此被选中，所以不算数。`)}
    ${c.draws ? L(`Since draw ${c.from_draw}: ${c.wins} ${c.wins === 1 ? "win" : "wins"} in ${c.draws} ${c.draws === 1 ? "draw" : "draws"} (${far(c.wins, c.expected)} against luck), and ${c.champion_wins} for the current revision (${far(c.champion_wins, c.champion_expected)}). Evidence ${c.evidence.toFixed(1)} of the ${c.needed} it needs.`, `自第 ${c.from_draw} 期起：${c.draws} 期中赢 ${c.wins} 次（与运气相比 ${far(c.wins, c.expected)}），现有修订版赢 ${c.champion_wins} 次（${far(c.champion_wins, c.champion_expected)}）。证据值 ${c.evidence.toFixed(1)}，需达到 ${c.needed}。`) : L(`Its real test starts with draw ${c.from_draw}.`, `真正的考验从第 ${c.from_draw} 期开始。`)}</p></div>`).join('') +
    `<p class="small">${L('The agent learns from every draw. The revision number goes up only when a challenger earns its place.', '智能体从每期开彩中学习，但只有挑战者赢得位置时，修订版号码才会增加。')}</p>`;
  $('updated').textContent = L(`Last updated ${time(d.updated)}, Singapore time.`, `最后更新：新加坡时间 ${time(d.updated)}。`);
}
fetch('4d.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(show).catch(e => { console.error(e); $('tray').innerHTML = L("<h3>The picks didn't load</h3><p>Please refresh the page.</p>", '<h3>选号未能载入</h3><p>请刷新页面。</p>'); });
}
