/* Members' own bets on TOTO and 4D: add one, check it against the real result (prizes.js) and see the return for each method and bet type. */
{
const {$, cash, tell, act, remember} = MemberUI, M = window.Members, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const sgd = x => 'S$' + x.toLocaleString('en-SG', {maximumFractionDigits: 2}), comma = L(', ', '、');
// What differs between the games. A new game needs an entry here, its results in results.json, its prizes in prizes.js and its costs in the database's bet_cost.
const GAMES = {
  toto: {
    name: 'TOTO', types: Bets.TYPES, type: Bets.name, methods: ['agent', 'random_rival'], groups: FAMILIES, about: k => NAMES[k]?.[0] || k,
    ask: t => t === 'roll' ? L('Your 5 numbers', '您的 5 个号码') : L(`Your ${t} numbers`, `您的 ${t} 个号码`), units: L('How many of this ticket?', '同样的彩票买了几张？'),
    site: (k, t) => next.toto?.lists?.[k] && Bets.numbers(next.toto.lists[k], t), mine: (m, t) => { const r = next.toto?.parts && Pick.ranked(m.rules, next.toto, me); return r && Bets.numbers(r, t); },
    write: n => n.join(', '),
    read(text, t) {
      const n = text.split(/[\s,，、]+/).filter(Boolean).map(Number), want = Bets.SIZE[t];
      if (n.some(x => !Number.isInteger(x) || x < 1 || x > 49)) throw Error(L('Use numbers from 1 to 49, with commas between them.', '请输入 1 至 49 的号码，并用逗号隔开。'));
      if (new Set(n).size !== n.length || n.length !== want) throw Error(L(`Enter ${want} different numbers for ${Bets.name(t)}.`, `${Bets.name(t)}需要 ${want} 个不同的号码。`));
      return n.sort((a, b) => a - b).map(String);
    },
    show: (b, r) => `<span class="mini">${Bets.balls(b.numbers.map(Number), b.bet, r?.win)}</span>`,
    result: r => L(`Drawn: ${r.win.join(comma)}, additional ${r.extra}`, `开彩号码：${r.win.join(comma)}，特别号码 ${r.extra}`),
    hit: s => L(`Matched ${s.matches}${s.extra ? ' and the additional number' : ''}`, `对中 ${s.matches} 个${s.extra ? '，另中特别号码' : ''}`)
  },
  '4d': {
    name: '4D', types: Object.keys(Bets4D.BETS), type: Bets4D.title, methods: ['agent', 'random_rival'], groups: Names4D.GROUPS, about: k => Names4D.about(k)[0],
    ask: () => L('Your 4D number', '您的 4D 号码'), units: L('Stake, in S$ for each number bought', '每个号码投注多少（S$）'),
    site: k => next['4d']?.tickets?.[k] && [next['4d'].tickets[k]], mine: m => { const n = next['4d']?.ties && Pick4D.ticket(m.rules, next['4d'], me); return n && [n]; },
    write: n => n[0],
    read(text) { const n = text.trim(); if (!/^\d{4}$/.test(n)) throw Error(L('Enter a number with 4 digits, such as 0361.', '请输入 4 位数字，例如 0361。')); return [n]; },
    show: b => `<b class="num">${esc(b.numbers[0])}</b>`,
    result: r => L(`Top three: ${r.first}, ${r.second}, ${r.third}`, `头三奖：${r.first}、${r.second}、${r.third}`),
    hit: s => { const T = {first: L('first prize', '头奖'), second: L('second prize', '二奖'), third: L('third prize', '三奖'), starter: L('starter prize', '入围奖'), consolation: L('consolation prize', '安慰奖')}, h = Object.entries(s.hits);
      return h.length ? L('Won ', '中') + h.map(([t, n]) => T[t] + (n > 1 ? ` × ${n}` : '')).join(comma) : L('No match', '没有对中'); }
  }
};
const FIXED = {own: L('My own numbers', '自选号码'), dream: L('Dream numbers', '解梦号码'), quick: L('Quick Pick', '电脑选号（Quick Pick）')};
const SOME = 20;
let me = null, next = {}, results = {toto: {}, '4d': {}}, game = window.SITE_SIDE === '4d' ? '4d' : 'toto', view = 'all', given = null, shown = SOME;
function show(id) { for (const s of ['closed', 'guest', 'member']) $(s).hidden = s !== id; }
const methodName = b => b.method.startsWith('mine:') ? me.methods[b.game].find(m => 'mine:' + m.id === b.method)?.name || b.method_name : b.method.startsWith('site:') ? GAMES[b.game].about(b.method.slice(5)) : FIXED[b.method];
const tabs = (box, list, at, pick) => { box.innerHTML = list.map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${k === at}">${n}</button>`).join(''); box.onclick = e => { const k = e.target.dataset.k; if (!k) return; pick(k); box.querySelector(`[data-k="${k}"]`).focus({preventScroll: true}); }; };
const percent = x => (x < 0 ? '−' : x > 0 ? '+' : '') + Math.abs(x * 100).toLocaleString('en-SG', {maximumFractionDigits: Math.abs(x) < .1 ? 1 : 0}) + '%';

// Draw dates are always the day in Singapore, such as Fri 1 Jan 2027.
const day = d => new Date(d + 'T00:00:00Z').toLocaleDateString(L('en-GB', 'zh-CN'), {timeZone: 'UTC', weekday: 'short', day: 'numeric', month: L('short', 'long'), year: 'numeric'}).replace(',', '');

// ---------- the record ----------
const checked = () => me.bets.map(b => { const r = results[b.game][b.draw]; return {...b, r, s: r ? Prizes.score(b, r) : null}; });
const sum = list => { const done = list.filter(b => b.s && b.s.prize !== null), open = list.filter(b => !done.includes(b)), spent = done.reduce((t, b) => t + +b.cost, 0), won = done.reduce((t, b) => t + b.s.prize, 0); return {bets: list.length, done: done.length, spent, won, roi: spent ? (won - spent) / spent : null, open, waiting: open.reduce((t, b) => t + +b.cost, 0)}; };
function tally(list, key, name, head) {
  const groups = new Map(); for (const b of list) { const k = key(b); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
  const rows = [...groups.values()].map(g => ({...sum(g), name: name(g[0])})).sort((a, b) => b.spent - a.spent || b.bets - a.bets);
  const cell = (x, role = 'cell') => `<span role="${role}">${x}</span>`;
  return `<div role="table"><div class="tally head" role="row">${[head, L('Bets', '注数'), L('Spent', '投注额'), L('Won', '奖金'), 'ROI'].map(x => cell(x, 'columnheader')).join('')}</div>${rows.map(r => `<div class="tally" role="row">${[esc(r.name) + (r.open.length ? `<small>${L(`${sgd(r.waiting)} waiting for a result`, `${sgd(r.waiting)} 等待结果`)}</small>` : ''), r.bets, ...(r.done ? [sgd(r.spent), sgd(r.won)] : ['–', '–']), r.roi === null ? '–' : percent(r.roi)].map(x => cell(x)).join('')}</div>`).join('')}</div>`;
}
function draw() {
  const all = checked(), both = new Set(all.map(b => b.game)).size > 1; if (!both) view = 'all';
  const list = all.filter(b => view === 'all' || b.game === view), t = sum(list), prefix = b => both && view === 'all' ? GAMES[b.game].name + L(': ', '：') : '';
  $('summary').hidden = !all.length; $('game-tabs').hidden = !both;
  tabs($('game-tabs'), [['all', L('Both games', '两种游戏')], ...Object.entries(GAMES).map(([k, g]) => [k, g.name])], view, k => { view = k; shown = SOME; draw(); });
  $('stats').innerHTML = [[sgd(t.spent), L('Spent', '投注额')], [sgd(t.won), L('Won', '奖金')], [cash(t.won - t.spent), L('Net', '净得')], [t.roi === null ? '–' : percent(t.roi), L('ROI', '投资回报率（ROI）')]].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('');
  $('stats-note').textContent = (t.done ? L(`From ${t.done} ${t.done === 1 ? 'bet' : 'bets'} with a result. ROI is what you won minus what you spent, divided by what you spent. One lucky draw can change it a lot.`, `根据 ${t.done} 注已有结果的投注计算。投资回报率 =（奖金 − 投注额）÷ 投注额，一次幸运中奖就可能大幅改变它。`) : L('Your return appears after the first result.', '首次开彩结果公布后，就会显示您的回报。'))
    + (t.open.length ? L(` ${t.open.length} more, ${sgd(t.waiting)} in all, still waiting.`, `另有 ${t.open.length} 注仍在等待结果，共 ${sgd(t.waiting)}。`) : '');
  $('by-method').innerHTML = tally(list, b => b.game + b.method, b => prefix(b) + methodName(b), L('Method', '方法'));
  $('by-bet').innerHTML = tally(list, b => b.game + b.bet, b => prefix(b) + GAMES[b.game].type(b.bet), L('Bet type', '投注类型'));
  list.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  $('list').innerHTML = !list.length ? `<p class="none">${L('No bets yet. Add your first one, and it will be checked when the result is in.', '还没有投注记录。加入第一注，开彩结果公布后就会自动核对。')}</p>`
    : list.slice(0, shown).map(one).join('') + (list.length > shown ? `<button type="button" class="btn quiet" data-do="more">${L('Show more', '显示更多')}</button>` : '');
}
function one(b) {
  const g = GAMES[b.game], s = b.s, late = Date.parse(b.created_at) >= Date.parse(b.date + 'T18:30:00+08:00'), net = s?.prize != null && s.prize - b.cost;
  const end = !s ? L('Waiting for the result', '等待开彩结果') : s.prize === null ? L('Won, but the prize amount isn\'t out yet', '已中奖，奖金数额尚未公布') : s.prize ? L(`Won ${sgd(s.prize)}`, `中奖 ${sgd(s.prize)}`) + L(', ', '，') + `ROI ${percent(net / b.cost)}` : L('No prize, ROI −100%', '没有中奖，ROI −100%');
  return `<article class="one" data-id="${+b.id}"><div class="top-line"><h3>${esc(methodName(b))}</h3><span class="end${s?.prize > 0 ? ' up' : ''}">${end}</span></div>
    <p class="when">${L('Draw date: ', '开彩日期：')}<b>${esc(day(b.date))}</b></p>
    <p class="small">${g.name}${L(` draw ${+b.draw}. `, ` 第 ${+b.draw} 期。`)}${g.type(b.bet)}${b.units > 1 ? ` × ${+b.units}` : ''}${L(', bet ', '，投注 ')}${sgd(+b.cost)}${L('.', '。')}${b.changed ? L(' You changed the method\'s numbers.', '您修改过此方法的号码。') : ''}</p>
    <div class="num-line"><span>${g.show(b, b.r)}</span><span class="ask"><button type="button" class="text" data-do="remove">${L('Remove', '删除')}</button></span></div>
    ${s ? `<p class="small">${g.hit(s)}${L('. ', '。')}${g.result(b.r)}${L('.', '。')}</p>` : ''}${late ? `<p class="small">${L('Added after the draw.', '开彩后才加入。')}</p>` : ''}</article>`;
}
$('list').addEventListener('click', e => {
  const go = e.target.dataset.do, a = e.target.closest('article'); if (!go) return;
  if (go === 'more') { shown += SOME; return draw(); }
  const ask = a.querySelector('.ask');
  if (go === 'remove') { ask.innerHTML = `${L('Remove this bet?', '删除这注投注？')} <button type="button" class="text" data-do="yes">${L('Yes, remove', '确定删除')}</button><button type="button" class="text" data-do="no">${L('Keep it', '保留')}</button>`; return ask.querySelector('[data-do=no]').focus(); }
  if (go === 'no') { draw(); return $('list').querySelector(`[data-id="${a.dataset.id}"] [data-do=remove]`)?.focus(); }
  act('list-msg', async () => { await M.bets.remove(+a.dataset.id); me.bets = me.bets.filter(b => b.id !== +a.dataset.id); draw(); tell('list-msg', L('Removed.', '已删除。')); })({preventDefault() {}, submitter: e.target});
});

// ---------- the form ----------
const upcoming = () => next[game] && !results[game][next[game].draw] ? next[game] : null, isNext = () => +$('draw').value === upcoming()?.draw;
function setGame(k) {
  game = k; const g = GAMES[k], n = upcoming(), past = Object.values(results[k]).sort((a, b) => b.draw - a.draw).slice(0, 60);
  tabs($('game'), Object.entries(GAMES).map(([x, y]) => [x, y.name]), k, setGame);
  $('draw').innerHTML = (n ? `<option value="${+n.draw}">${L(`${esc(day(n.date))}, draw ${+n.draw} (next)`, `${esc(day(n.date))}，第 ${+n.draw} 期（下一期）`)}</option>` : '') + past.map(r => `<option value="${+r.draw}">${L(`${esc(day(r.date))}, draw ${+r.draw}`, `${esc(day(r.date))}，第 ${+r.draw} 期`)}</option>`).join('');
  $('bet').innerHTML = g.types.map(t => `<option value="${t}">${g.type(t)}</option>`).join('');
  const opt = (v, t) => `<option value="${v}">${esc(t)}</option>`, group = (n, list) => list.length ? `<optgroup label="${n}">${list.join('')}</optgroup>` : '';
  $('method').innerHTML = group(L('Your methods', '我的方法'), me.methods[k].filter(m => !m.retired_at).map(m => opt('mine:' + m.id, m.name))) + group(L('Without a method', '没有使用方法'), Object.entries(FIXED).map(([v, t]) => opt(v, t)))
    + group(L("This site's methods", '本站的方法'), g.methods.map(m => opt('site:' + m, g.about(m)))) + g.groups.map(([n, ms]) => group(n, ms.map(m => opt('site:' + m, g.about(m))))).join('');
  $('units-label').textContent = g.units; $('numbers').value = ''; given = null; useSaved(); offer();
}
// The method's own numbers can be worked out only for the next draw. For earlier draws the member types what they played.
function offer() {
  const g = GAMES[game], t = $('bet').value, m = $('method').value, kept = given && $('numbers').value !== g.write(given);
  $('numbers-label').textContent = g.ask(t);
  const list = !isNext() ? null : m.startsWith('site:') ? g.site(m.slice(5), t) : m.startsWith('mine:') ? g.mine(me.methods[game].find(x => 'mine:' + x.id === m), t) : null;
  if (given && !kept || list) $('numbers').value = '';
  given = list || null; if (given) $('numbers').value = g.write(given);
  note(); total();
}
// One of the member's methods starts with the bet type it was saved with.
function useSaved() { const m = me.methods[game].find(x => 'mine:' + x.id === $('method').value); if (m) $('bet').value = m.rules.bet; }
function note() {
  const m = $('method').value, chosen = m.includes(':');
  const same = given && $('numbers').value.trim() === GAMES[game].write(given);
  $('numbers-note').textContent = given ? (same ? L("These are this method's numbers for the next draw. Change them if you bet something else.", '这是此方法下一期的号码。如果您投注的不同，请修改。') : L("You've changed this method's numbers, and your record will say so.", '您修改了此方法的号码，记录中会注明。'))
    : chosen ? (isNext() ? L('This method has no numbers for the next draw yet. Type the ones you bet.', '此方法还没有下一期的号码，请输入您投注的号码。') : L('Type the numbers you bet in this draw.', '请输入您在这一期投注的号码。')) : '';
}
function entry() { const t = $('bet').value, u = +$('units').value; const numbers = GAMES[game].read($('numbers').value, t); if (!Number.isInteger(u) || u < 1 || u > 1000) throw Error(L('Use a whole number from 1 to 1,000.', '请输入 1 至 1,000 的整数。')); return {bet: t, numbers, units: u, cost: Prizes.cost(game, t, numbers) * u}; }
function total() { let x = null; try { x = entry(); } catch {} $('total').textContent = x ? L(`You bet ${sgd(x.cost)}`, `您投注了 ${sgd(x.cost)}`) : ''; }
for (const id of ['draw', 'bet']) $(id).addEventListener('change', offer);
$('method').addEventListener('change', () => { useSaved(); offer(); });
$('numbers').addEventListener('input', () => { note(); total(); }); $('units').addEventListener('input', total);

async function load() {
  if (!await M.ready()) { me = null; remember(''); return show('guest'); }
  [me] = await Promise.all([M.bets.mine(), ready]);
  if (!me.name) return location.replace(window.SITE_SIDE === '4d' ? '4d-methods.html' : 'methods.html');            // a new member chooses a username there first
  show('member'); draw(); setGame(game);
  // "Record a bet with this method" on the methods page leads here.
  const from = location.hash.match(/^#add-(\d+)$/); if (from && me.methods[game].some(m => m.id === +from[1])) { $('method').value = 'mine:' + from[1]; useSaved(); offer(); $('add').scrollIntoView({behavior: 'instant'}); }
}
const get = f => fetch(f, {cache: 'no-cache'}).then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r.json(); });
const ready = Promise.all([get('results.json'), get('data.json').catch(() => ({})), get('4d.json').catch(() => ({}))]).then(([r, a, b]) => { for (const k in results) results[k] = Object.fromEntries((r[k] || []).map(x => [x.draw, x])); next = {toto: a.next, '4d': b.next}; });
ready.catch(() => {});                                                 // load() reports it
if (!M?.bets) show('closed');
else {
  $('enter').addEventListener('click', () => { try { sessionStorage.setItem('toto-back', 'tracker'); } catch {} });     // methods.js brings them back
  $('add').addEventListener('submit', act('add-msg', async () => {
    const x = entry(), d = +$('draw').value, date = (isNext() ? upcoming() : results[game][d]).date, method = $('method').value, changed = !!given && GAMES[game].write(given) !== GAMES[game].write(x.numbers);
    await M.bets.add({game, draw: d, date, method, changed, ...x}); me = await M.bets.mine(); view = view === 'all' ? view : game; draw();
    $('units').value = 1; $('numbers').value = ''; given = null; offer(); tell('add-msg', L(`Saved: ${sgd(x.cost)} on draw ${d}, ${day(date)}.`, `已保存：${day(date)}第 ${d} 期，投注 ${sgd(x.cost)}。`));
  }));
  const start = () => load().catch(e => { console.error(e); show('guest'); tell('guest-msg', L("Your bets didn't load. Please refresh the page.", '您的投注记录未能载入，请刷新页面。'), true); });
  M.onChange?.(start); start();
}
}
