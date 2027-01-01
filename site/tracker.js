/* Members' own bets on TOTO and 4D, in Singapore and Malaysia: add one, check it against the real result (prizes.js) and see the return for each method and bet type. */
{
const {$, tell, act, remember} = MemberUI, M = window.Members, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const money = (x, cur) => cur + x.toLocaleString('en-SG', {maximumFractionDigits: 2}), cash = (x, cur) => (x < 0 ? '−' : x > 0 ? '+' : '') + money(Math.abs(x), cur), comma = L(', ', '、');
// What differs between the games. A new game needs its line in games.js, its results in a results.json, its prizes in prizes.js and its costs in the database's bet_cost.
// lotto: numbers from 1 to balls. four: one number of 4 digits. g is the game's own line in games.js.
const lotto = (id, g) => ({
  types: g.my ? Bets.TYPES.filter(t => t !== 'roll') : Bets.TYPES, type: Bets.name, methods: ['agent', 'random_rival'], groups: FAMILIES.map(([f, ks]) => [f, ks.filter(k => !TEST_ONLY.includes(k))]), about: k => NAMES[k]?.[0] || k,
  ask: t => t === 'roll' ? L('Your 5 numbers', '您的 5 个号码') : L(`Your ${t} numbers`, `您的 ${t} 个号码`), units: L('How many of this ticket?', '同样的彩票买了几张？'),
  // Malaysian picks have six numbers, so only an Ordinary bet can be filled in from them.
  site: (k, t) => { const n = next[id], list = n?.lists?.[k] || (t === '6' && n?.tickets?.[k]); return list && Bets.numbers(list, t); }, mine: (m, t) => { const x = next[id]?.parts && Pick.ranked(m.rules, next[id], me); return x && Bets.numbers(x, t); },
  write: n => n.join(', '),
  read(text, t) {
    const n = text.split(/[\s,，、]+/).filter(Boolean).map(Number), want = Bets.SIZE[t];
    if (n.some(x => !Number.isInteger(x) || x < 1 || x > g.balls)) throw Error(L(`Use numbers from 1 to ${g.balls}, with commas between them.`, `请输入 1 至 ${g.balls} 的号码，并用逗号隔开。`));
    if (new Set(n).size !== n.length || n.length !== want) throw Error(L(`Enter ${want} different numbers for ${Bets.name(t)}.`, `${Bets.name(t)}需要 ${want} 个不同的号码。`));
    return n.sort((a, b) => a - b).map(String);
  },
  show: (b, r) => `<span class="mini">${Bets.balls(b.numbers.map(Number), b.bet, r?.win)}</span>`,
  result: r => L('Drawn: ', '开彩号码：') + r.win.join(comma) + (r.extra ? L(`, additional ${r.extra}`, `，特别号码 ${r.extra}`) : r.bonus ? L(`, bonus ${r.bonus}`, `，奖金号码 ${r.bonus}`) : ''),
  hit: s => L(`Matched ${s.matches}${s.extra ? ` and the ${g.my ? 'bonus' : 'additional'} number` : ''}`, `对中 ${s.matches} 个${s.extra ? `，另中${g.my ? '奖金' : '特别'}号码` : ''}`)
});
const four = (id, g) => ({
  types: Object.keys(Bets4D.BETS), type: t => Bets4D.title(t, g), methods: ['agent', 'random_rival'], groups: Names4D.GROUPS, about: k => Names4D.about(k)[0],
  ask: () => L('Your 4D number', '您的 4D 号码'), units: L(`Stake, in ${g.currency} for each number bought`, `每个号码投注多少（${g.currency}）`),
  site: k => next[id]?.tickets?.[k] && [next[id].tickets[k]], mine: m => { const n = next[id]?.ties && Pick4D.ticket(m.rules, next[id], me); return n && [n]; },
  write: n => n[0],
  read(text) { const n = text.trim(); if (!/^\d{4}$/.test(n)) throw Error(L('Enter a number with 4 digits, such as 0361.', '请输入 4 位数字，例如 0361。')); return [n]; },
  show: b => `<b class="num">${esc(b.numbers[0])}</b>`,
  result: r => L(`Top three: ${r.first}, ${r.second}, ${r.third}`, `头三奖：${r.first}、${r.second}、${r.third}`),
  hit: s => { const T = {first: L('first prize', '头奖'), second: L('second prize', '二奖'), third: L('third prize', '三奖'), starter: g.my ? L('special prize', '特别奖') : L('starter prize', '入围奖'), consolation: L('consolation prize', '安慰奖')}, h = Object.entries(s.hits);
    return h.length ? L('Won ', '中') + h.map(([t, n]) => T[t] + (n > 1 ? ` × ${n}` : '')).join(comma) : L('No match', '没有对中'); }
});
// kind: the side whose methods play the game. The ids are the ones in the database; Singapore's two are toto and 4d.
const GAMES = {};
for (const kind of ['toto', '4d']) for (const g of Games.all[kind]) {
  const id = g.my ? g.id : kind;
  GAMES[id] = {...(kind === '4d' ? four : lotto)(id, g), id, kind, my: g.my, country: g.country || 'SG', cur: g.currency, data: g.data, name: g.name + (kind === '4d' && !/4D/.test(g.name) ? ' 4D' : '')};
}
const COUNTRIES = {SG: L('Singapore', '新加坡'), MY: L('Malaysia', '马来西亚')};
const FIXED = {own: L('My own numbers', '自选号码'), dream: L('Dream numbers', '解梦号码'), quick: L('Quick Pick', '电脑选号（Quick Pick）')};
const SOME = 20;
// Starts with the game last chosen on this side of the site (games.js).
const SIDE = window.SITE_SIDE === '4d' ? '4d' : 'toto'; let last = ''; try { last = localStorage.getItem('toto-game-' + SIDE); } catch {}
let me = null, next = {}, special = [], results = Object.fromEntries(Object.keys(GAMES).map(k => [k, {}])), game = GAMES[last]?.kind === SIDE ? last : SIDE, view = '', given = null, shown = SOME;
function show(id) { for (const s of ['closed', 'guest', 'member']) $(s).hidden = s !== id; }
const methodName = b => b.method.startsWith('mine:') ? me.methods[GAMES[b.game].kind].find(m => 'mine:' + m.id === b.method)?.name || b.method_name : b.method.startsWith('site:') ? GAMES[b.game].about(b.method.slice(5)) : FIXED[b.method];
const tabs = (box, list, at, pick) => { box.innerHTML = list.map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${k === at}">${n}</button>`).join(''); box.onclick = e => { const k = e.target.dataset.k; if (!k) return; pick(k); box.querySelector(`[data-k="${k}"]`).focus({preventScroll: true}); }; };
const percent = x => (x < 0 ? '−' : x > 0 ? '+' : '') + Math.abs(x * 100).toLocaleString('en-SG', {maximumFractionDigits: Math.abs(x) < .1 ? 1 : 0}) + '%';

// Draw dates are always the day in Singapore, such as Fri 1 Jan 2027.
const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString(L('en-GB', 'zh-CN'), {timeZone: 'UTC', weekday: 'short', day: 'numeric', month: L('short', 'long'), year: 'numeric'}).replace(',', '');

// ---------- the record ----------
const checked = (list = me.bets) => list.map(b => { const r = results[b.game][b.draw]; return {...b, r, s: r ? Prizes.score(b, r) : null}; });
const sum = list => { const done = list.filter(b => b.s && b.s.prize !== null), open = list.filter(b => !done.includes(b)), spent = done.reduce((t, b) => t + +b.cost, 0), won = done.reduce((t, b) => t + b.s.prize, 0); return {bets: list.length, done: done.length, spent, won, roi: spent ? (won - spent) / spent : null, open, waiting: open.reduce((t, b) => t + +b.cost, 0)}; };
function tally(list, key, name, head, cur) {
  const groups = new Map(); for (const b of list) { const k = key(b); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
  const rows = [...groups.values()].map(g => ({...sum(g), name: name(g[0])})).sort((a, b) => b.spent - a.spent || b.bets - a.bets);
  const cell = (x, role = 'cell') => `<span role="${role}">${x}</span>`;
  return `<div role="table"><div class="tally head" role="row">${[head, L('Bets', '注数'), L('Spent', '投注额'), L('Won', '奖金'), 'ROI'].map(x => cell(x, 'columnheader')).join('')}</div>${rows.map(r => `<div class="tally" role="row">${[esc(r.name) + (r.open.length ? `<small>${L(`${money(r.waiting, cur)} waiting for a result`, `${money(r.waiting, cur)} 等待结果`)}</small>` : ''), r.bets, ...(r.done ? [money(r.spent, cur), money(r.won, cur)] : ['–', '–']), r.roi === null ? '–' : percent(r.roi)].map(x => cell(x)).join('')}</div>`).join('')}</div>`;
}
function draw() {
  // One view for each game with a bet, and one for a country's games together. S$ and RM are never added up.
  const all = checked().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), used = Object.values(GAMES).filter(g => all.some(b => b.game === g.id)), views = [];
  for (const c in COUNTRIES) { const g = used.filter(x => x.country === c); if (g.length > 1) views.push([c, `${COUNTRIES[c]}${L(', ', '，')}${g[0].cur}`]); views.push(...g.map(x => [x.id, x.name])); }
  if (!views.some(v => v[0] === view)) { const b = all[0]; view = !b ? '' : views.some(v => v[0] === GAMES[b.game].country) ? GAMES[b.game].country : b.game; }
  const list = all.filter(b => b.game === view || GAMES[b.game].country === view), t = sum(list), cur = list.length ? GAMES[list[0].game].cur : '', prefix = b => view in COUNTRIES ? GAMES[b.game].name + L(': ', '：') : '';
  $('summary').hidden = !all.length; $('save').hidden = !all.length && !me.removed.length; $('game-tabs').hidden = views.length < 2;
  tabs($('game-tabs'), views, view, k => { view = k; shown = SOME; draw(); });
  $('stats').innerHTML = [[money(t.spent, cur), L('Spent', '投注额')], [money(t.won, cur), L('Won', '奖金')], [cash(t.won - t.spent, cur), L('Net', '净得')], [t.roi === null ? '–' : percent(t.roi), L('ROI', '投资回报率（ROI）')]].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('');
  $('stats-note').textContent = (t.done ? L(`From ${t.done} ${t.done === 1 ? 'bet' : 'bets'} with a result. ROI is what you won minus what you spent, divided by what you spent. One lucky draw can change it a lot.`, `根据 ${t.done} 注已有结果的投注计算。投资回报率 =（奖金 − 投注额）÷ 投注额，一次幸运中奖就可能大幅改变它。`) : L('Your return appears after the first result.', '首次开彩结果公布后，就会显示您的回报。'))
    + (t.open.length ? L(` ${t.open.length} more, ${money(t.waiting, cur)} in all, still waiting.`, `另有 ${t.open.length} 注仍在等待结果，共 ${money(t.waiting, cur)}。`) : '');
  $('by-method').innerHTML = tally(list, b => b.game + b.method, b => prefix(b) + methodName(b), L('Method', '方法'), cur);
  $('by-bet').innerHTML = tally(list, b => b.game + b.bet, b => prefix(b) + GAMES[b.game].type(b.bet), L('Bet type', '投注类型'), cur);
  $('list').innerHTML = !list.length ? `<p class="none">${L('No bets yet. Add your first one, and it will be checked when the result is in.', '还没有投注记录。加入第一注，开彩结果公布后就会自动核对。')}</p>`
    : list.slice(0, shown).map(one).join('') + (list.length > shown ? `<button type="button" class="btn quiet" data-do="more">${L('Show more', '显示更多')}</button>` : '');
}
/* The whole record for tracker-save.js, every game together, with a currency beside each amount. Only prizes that are known are counted, as on the page.
   Removed bets stay in the spreadsheets, marked as deleted and crossed out, but never in a total or the PDF. */
function record() {
  const all = checked().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), cents = x => Math.round(x * 100) / 100, today = new Date(Date.now() + 288e5).toISOString().slice(0, 10), used = Object.values(GAMES).filter(g => all.some(b => b.game === g.id));
  const numbers = b => GAMES[b.game].write(b.numbers), status = b => !b.s ? L('Waiting for the result', '等待开彩结果') : b.s.prize === null ? L("Won, amount isn't out yet", '已中奖，数额尚未公布') : b.s.prize ? L('Won', '中奖') : L('No prize', '没有中奖');
  const groups = Object.keys(COUNTRIES).flatMap(c => { const g = used.filter(x => x.country === c); return [...(g.length > 1 ? [[L(`${COUNTRIES[c]}, all games`, `${COUNTRIES[c]}，所有游戏`), g[0].cur, all.filter(b => GAMES[b.game].country === c)]] : []), ...g.map(x => [x.name, x.cur, all.filter(b => b.game === x.id)])]; }).map(([n, cur, list]) => ({n, cur, t: sum(list)}));
  return {
    name: L(`My bets ${today}`, `我的投注 ${today}`),
    bets: [[L('Draw date', '开彩日期'), L('Game', '游戏'), L('Draw', '期数'), L('Method', '方法'), L('Bet type', '投注类型'), L('Numbers', '号码'), L('Quantity', '数量'), L('Currency', '货币'), L('Bet', '投注额'), L('Won', '奖金'), L('Net', '净得'), 'ROI', L('Status', '状态'), L('Result', '开彩结果'), L("Changed the method's numbers", '修改过方法的号码'), L('Added after the draw', '开彩后才加入'), L('Deleted on', '删除日期')],
      ...[...all, ...checked(me.removed)].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).map(b => { const g = GAMES[b.game], gone = !!b.removed_at, known = !gone && b.s && b.s.prize !== null, yes = x => x ? L('Yes', '是') : L('No', '否');
        return Object.assign([{date: b.date}, g.name, g.my ? null : +b.draw, methodName(b), g.type(b.bet), numbers(b), +b.units, g.cur, {money: +b.cost}, known ? {money: cents(b.s.prize)} : null, known ? {money: cents(b.s.prize - b.cost)} : null, known ? {percent: (b.s.prize - b.cost) / b.cost} : null, gone ? L('Deleted', '已删除') : status(b), b.r ? g.result(b.r) : null, yes(b.changed), yes(isLate(b)), gone ? {date: new Date(Date.parse(b.removed_at) + 288e5).toISOString().slice(0, 10)} : null], {gone}); })],
    summary: [[L('Game', '游戏'), L('Currency', '货币'), L('Bets', '注数'), L('Bets with a result', '已有结果的注数'), L('Spent', '投注额'), L('Won', '奖金'), L('Net', '净得'), 'ROI', L('Still waiting', '等待结果')],
      ...groups.map(({n, cur, t}) => [n, cur, t.bets, t.done, {money: cents(t.spent)}, {money: cents(t.won)}, {money: cents(t.won - t.spent)}, t.roi === null ? null : {percent: t.roi}, {money: cents(t.waiting)}])],
    print: {
      title: L('My bets', '我的投注'), note: L(`Saved on ${day(today)} from a personal record at tiobehpio.com. Bets still waiting aren't in Spent or ROI. Past results don't predict future draws.`, `${day(today)}保存自 tiobehpio.com 的个人记录。投注额与 ROI 不包括等待结果的投注。过往结果不能预测未来开彩。`),
      totals: [[L('Game', '游戏'), L('Bets', '注数'), L('Spent', '投注额'), L('Won', '奖金'), L('Net', '净得'), 'ROI', L('Still waiting', '等待结果')], ...groups.map(({n, cur, t}) => [n, t.bets, money(t.spent, cur), money(t.won, cur), cash(t.won - t.spent, cur), t.roi === null ? '–' : percent(t.roi), money(t.waiting, cur)])],
      head: [L('Draw date', '开彩日期'), L('Game', '游戏'), L('Method', '方法'), L('Bet type', '投注类型'), L('Numbers', '号码'), L('Bet', '投注额'), L('Result', '结果')],
      rows: all.map(b => { const g = GAMES[b.game]; return [day(b.date), g.name, methodName(b), g.type(b.bet) + (b.units > 1 ? ` × ${+b.units}` : ''), numbers(b), money(+b.cost, g.cur), b.s?.prize ? L(`Won ${money(b.s.prize, g.cur)}`, `中奖 ${money(b.s.prize, g.cur)}`) : status(b)]; })
    }};
}
$('save').addEventListener('click', () => SaveBets.open(record()));
const isLate = b => Date.parse(b.created_at) >= Date.parse(b.date + 'T18:30:00+08:00');
function one(b) {
  const g = GAMES[b.game], s = b.s, late = isLate(b), net = s?.prize != null && s.prize - b.cost;
  const end = !s ? L('Waiting for the result', '等待开彩结果') : s.prize === null ? L('Won, but the prize amount isn\'t out yet', '已中奖，奖金数额尚未公布') : s.prize ? L(`Won ${money(s.prize, g.cur)}`, `中奖 ${money(s.prize, g.cur)}`) + L(', ', '，') + `ROI ${percent(net / b.cost)}` : L('No prize, ROI −100%', '没有中奖，ROI −100%');
  return `<article class="one" data-id="${+b.id}"><div class="top-line"><h3>${esc(methodName(b))}</h3><span class="end${s?.prize > 0 ? ' up' : ''}">${end}</span></div>
    <p class="when">${L('Draw date: ', '开彩日期：')}<b>${esc(day(b.date))}</b></p>
    <p class="small">${g.name}${g.my ? L('. ', '。') : L(` draw ${+b.draw}. `, ` 第 ${+b.draw} 期。`)}${g.type(b.bet)}${b.units > 1 ? ` × ${+b.units}` : ''}${L(', bet ', '，投注 ')}${money(+b.cost, g.cur)}${L('.', '。')}${b.changed ? L(' You changed the method\'s numbers.', '您修改过此方法的号码。') : ''}</p>
    <div class="num-line"><span>${g.show(b, b.r)}</span><span class="ask"><button type="button" class="text" data-do="remove">${L('Remove', '删除')}</button></span></div>
    ${s ? `<p class="small">${g.hit(s)}${L('. ', '。')}${g.result(b.r)}${L('.', '。')}</p>` : ''}${late ? `<p class="small">${L('Added after the draw.', '开彩后才加入。')}</p>` : ''}</article>`;
}
$('list').addEventListener('click', e => {
  const go = e.target.dataset.do, a = e.target.closest('article'); if (!go) return;
  if (go === 'more') { shown += SOME; return draw(); }
  const ask = a.querySelector('.ask');
  if (go === 'remove') { ask.innerHTML = `${L('Remove this bet?', '删除这注投注？')} <button type="button" class="text" data-do="yes">${L('Yes, remove', '确定删除')}</button><button type="button" class="text" data-do="no">${L('Keep it', '保留')}</button>`; return ask.querySelector('[data-do=no]').focus(); }
  if (go === 'no') { draw(); return $('list').querySelector(`[data-id="${a.dataset.id}"] [data-do=remove]`)?.focus(); }
  act('list-msg', async () => { const id = +a.dataset.id; await M.bets.remove(id); me.removed.push({...me.bets.find(b => b.id === id), removed_at: new Date().toISOString()}); me.bets = me.bets.filter(b => b.id !== id); draw(); SaveBets.follow(record()); tell('list-msg', L('Removed. Your spreadsheet will show it as deleted.', '已删除。您的表格会将它标为“已删除”。')); })({preventDefault() {}, submitter: e.target});
});

// ---------- the form ----------
const isKnown = () => next[game] && +$('draw').value === next[game].draw && !results[game][next[game].draw];         // a draw the methods have numbers for
const open = d => Date.now() < Date.parse(d + 'T18:30:00+08:00');
/* Draws without a result yet, soonest open one first. Singapore's next draw comes from its own data file. Malaysian draws are on Wednesdays, Saturdays, Sundays and
   the special days in my/results.json: those since the last result, up to the next one that is still open. */
function coming(k) {
  if (!GAMES[k].my) return next[k] && !results[k][next[k].draw] ? [next[k]] : [];
  const out = [], d = new Date(Object.values(results[k]).reduce((a, r) => r.date > a ? r.date : a, '2026-12-27') + 'T00:00:00Z');
  for (let i = 0; i < 60 && !(out.length && open(out.at(-1).date)); i++) { d.setUTCDate(d.getUTCDate() + 1); const date = d.toISOString().slice(0, 10); if ([0, 3, 6].includes(d.getUTCDay()) || special.includes(date)) out.push({draw: +date.replace(/-/g, ''), date}); }
  return out.reverse();
}
let choices = {};
function setGame(k) {
  game = k; $('game').value = k;
  const g = GAMES[k], soon = coming(k), past = Object.values(results[k]).sort((a, b) => b.draw - a.draw).slice(0, 60); choices = Object.fromEntries([...past, ...soon].map(r => [r.draw, r.date]));
  $('draw').innerHTML = [...soon, ...past].map(r => `<option value="${+r.draw}">${esc(day(r.date))}${g.my ? '' : L(`, draw ${+r.draw}`, `，第 ${+r.draw} 期`)}${r === soon[0] && open(r.date) ? L(' (next)', '（下一期）') : ''}</option>`).join('');
  $('game-note').textContent = g.my ? L('In Malaysian ringgit (RM), kept apart from Singapore dollars. For people aged 21 and over, and not for Muslims.', '以马来西亚令吉（RM）计算，与新元分开。只供 21 岁或以上的非穆斯林使用。') : '';
  $('bet').innerHTML = g.types.map(t => `<option value="${t}">${g.type(t)}</option>`).join('');
  const opt = (v, t) => `<option value="${v}">${esc(t)}</option>`, group = (n, list) => list.length ? `<optgroup label="${n}">${list.join('')}</optgroup>` : '';
  $('method').innerHTML = group(L('Your methods', '我的方法'), me.methods[g.kind].filter(m => !m.retired_at).map(m => opt('mine:' + m.id, m.name))) + group(L('Without a method', '没有使用方法'), Object.entries(FIXED).map(([v, t]) => opt(v, t)))
    + group(L("This site's methods", '本站的方法'), g.methods.map(m => opt('site:' + m, g.about(m)))) + g.groups.map(([n, ms]) => group(n, ms.map(m => opt('site:' + m, g.about(m))))).join('');
  $('units-label').textContent = g.units; $('numbers').value = ''; given = null; useSaved(); offer();
}
// The method's own numbers can be worked out only for the next draw. For earlier draws the member types what they played.
function offer() {
  const g = GAMES[game], t = $('bet').value, m = $('method').value, kept = given && $('numbers').value !== g.write(given);
  $('numbers-label').textContent = g.ask(t);
  const list = !isKnown() ? null : m.startsWith('site:') ? g.site(m.slice(5), t) : m.startsWith('mine:') ? g.mine(me.methods[GAMES[game].kind].find(x => 'mine:' + x.id === m), t) : null;
  if (given && !kept || list) $('numbers').value = '';
  given = list || null; if (given) $('numbers').value = g.write(given);
  note(); total();
}
// One of the member's methods starts with the bet type it was saved with.
function useSaved() { const m = me.methods[GAMES[game].kind].find(x => 'mine:' + x.id === $('method').value); if (m) $('bet').value = m.rules.bet; }
function note() {
  const m = $('method').value, chosen = m.includes(':');
  const same = given && $('numbers').value.trim() === GAMES[game].write(given);
  $('numbers-note').textContent = given ? (same ? L("These are this method's numbers for the next draw. Change them if you bet something else.", '这是此方法下一期的号码。如果您投注的不同，请修改。') : L("You've changed this method's numbers, and your record will say so.", '您修改了此方法的号码，记录中会注明。'))
    : chosen ? (!results[game][+$('draw').value] ? L("This method's numbers for this bet aren't available here. Type the ones you bet.", '这里没有此方法适用于这注投注的号码，请输入您投注的号码。') : L('Type the numbers you bet in this draw.', '请输入您在这一期投注的号码。')) : '';
}
function entry() { const t = $('bet').value, u = +$('units').value; const numbers = GAMES[game].read($('numbers').value, t); if (!Number.isInteger(u) || u < 1 || u > 1000) throw Error(L('Use a whole number from 1 to 1,000.', '请输入 1 至 1,000 的整数。')); return {bet: t, numbers, units: u, cost: Prizes.cost(game, t, numbers) * u}; }
function total() { let x = null; try { x = entry(); } catch {} $('total').textContent = x ? L(`You bet ${money(x.cost, GAMES[game].cur)}`, `您投注了 ${money(x.cost, GAMES[game].cur)}`) : ''; }
for (const id of ['draw', 'bet']) $(id).addEventListener('change', offer);
$('method').addEventListener('change', () => { useSaved(); offer(); });
$('game').innerHTML = Object.entries(COUNTRIES).map(([c, n]) => `<optgroup label="${n}">${Object.values(GAMES).filter(g => g.country === c).map(g => `<option value="${g.id}">${g.name}</option>`).join('')}</optgroup>`).join('');
$('game').addEventListener('change', () => setGame($('game').value));
$('numbers').addEventListener('input', () => { note(); total(); }); $('units').addEventListener('input', total);

async function load() {
  if (!await M.ready()) { me = null; remember(''); return show('guest'); }
  [me] = await Promise.all([M.bets.mine(), ready]);
  if (me.methods.toto.some(m => m.rules.code)) await Pick.load().catch(console.error);        // for methods with their own formula
  if (!me.name) return location.replace(window.SITE_SIDE === '4d' ? '4d-methods.html' : 'methods.html');            // a new member chooses a username there first
  show('member'); draw(); setGame(game);
  // "Record a bet with this method" on the methods page leads here.
  const from = location.hash.match(/^#add-(\d+)$/); if (from && me.methods[GAMES[game].kind].some(m => m.id === +from[1])) { $('method').value = 'mine:' + from[1]; useSaved(); offer(); $('add').scrollIntoView({behavior: 'instant'}); }
}
const get = f => fetch(f, {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r.json(); });
const ready = Promise.all([get('results.json'), get('my/results.json'), ...Object.values(GAMES).map(g => get(g.data).catch(() => ({})))]).then(([sg, my, ...data]) => {
  for (const k in results) results[k] = Object.fromEntries((sg[k] || my[k] || []).map(x => [x.draw, x]));
  special = my.special; next = Object.fromEntries(Object.keys(GAMES).map((k, i) => [k, data[i].next]));
});
ready.catch(() => {});                                                 // load() reports it
if (!M?.bets) show('closed');
else {
  $('enter').addEventListener('click', () => { try { sessionStorage.setItem('toto-back', 'tracker'); } catch {} });     // methods.js brings them back
  $('add').addEventListener('submit', act('add-msg', async () => {
    const x = entry(), d = +$('draw').value, date = choices[d], method = $('method').value, changed = !!given && GAMES[game].write(given) !== GAMES[game].write(x.numbers);
    await M.bets.add({game, draw: d, date, method, changed, ...x}); me = await M.bets.mine(); if (view !== game && view !== GAMES[game].country) view = ''; if (!view) view = GAMES[game].country; draw(); SaveBets.follow(record());
    $('units').value = 1; $('numbers').value = ''; given = null; offer(); tell('add-msg', L(`Saved: ${money(x.cost, GAMES[game].cur)} on ${GAMES[game].name}, ${day(date)}.`, `已保存：${day(date)}，${GAMES[game].name}，投注 ${money(x.cost, GAMES[game].cur)}。`));
  }));
  const start = () => load().catch(e => { console.error(e); show('guest'); tell('guest-msg', L("Your bets didn't load. Please refresh the page.", '您的投注记录未能载入，请刷新页面。'), true); });
  M.onChange?.(start); start();
}
}
