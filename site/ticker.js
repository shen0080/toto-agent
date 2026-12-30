/* The news ticker along the foot of every page: the best past return, the live record, the latest training, the next draw and the last result.
   It follows the side (TOTO or 4D) and the game the visitor chose. The numbers come from the same files as the pages: the game's data file and
   its training file on the repository's training branch. Loaded last. The look is at the end of style.css. */
(async () => {
const FOUR = window.SITE_SIDE === '4d', FROM = 'https://raw.githubusercontent.com/shen0080/toto-agent/training/', LOCALE = L('en-SG', 'zh-CN');
const bring = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
// Most pages have only some of these already.
if (!window.Games) await bring('games.js');
if (typeof NAMES === 'undefined') await bring('names.js');
if (FOUR && typeof Names4D === 'undefined') await bring('4d-names.js');
if (typeof Training === 'undefined') await bring('training.js');

const list = Games.all[FOUR ? '4d' : 'toto'], home = FOUR ? '4d.html' : 'index.html', esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const stored = (box, k) => { try { return window[box].getItem(k); } catch { return null; } };
// The game shown on this page, else the one chosen before, else the visitor's country's first (kept by games.js), else Singapore's.
const chosen = () => { const find = f => list.find(f), kept = stored('localStorage', 'toto-game-' + (FOUR ? '4d' : 'toto')), c = stored('sessionStorage', 'toto-country');
  return document.querySelector('.games') && list.includes(Games.now) ? Games.now : find(g => g.id === kept) || find(g => g.country === c) || list[0]; };
const name = k => { const [a, b] = k.split('+'), n = (FOUR ? Names4D.about(a)[0] : NAMES[a]?.[0]) || L('Challenger ', '挑战者 ') + a.replace(/\D/g, ''); return b ? `${n} + ${CHECK[b] || b}` : n; };
const many = x => Number(x).toLocaleString('en-SG'), pct = x => (x < 0 ? '−' : '+') + Math.abs(x * 100).toFixed(1) + '%', tone = x => x < 0 ? 'down' : 'up';
const when = (s, o) => new Intl.DateTimeFormat(LOCALE, {timeZone: 'Asia/Singapore', ...o}).format(new Date(s)), date = s => when(s + 'T12:00:00+08:00', {weekday: 'short', day: 'numeric', month: 'short'});
const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Singapore'}).format(new Date());

const bar = document.createElement('aside');
bar.id = 'ticker'; bar.setAttribute('aria-label', L('Latest news', '最新消息')); bar.hidden = true;
bar.innerHTML = `<b class="which"></b><div class="run"><div class="belt"><ul></ul><ul aria-hidden="true" inert></ul></div></div><button type="button"></button>`;
document.body.append(bar);
const belt = bar.querySelector('.belt'), [first, copy] = belt.children, button = bar.querySelector('button'), calm = matchMedia('(prefers-reduced-motion: reduce)');

/* Each item: where it leads, its label, its text as HTML. */
function items(g, d, t) {
  const out = [], add = (to, label, html) => out.push(`<li><a href="${to.startsWith('#') && !document.querySelector(`[data-view="${to.slice(1)}"]`) ? home + to : to}"><b>${label}</b> ${html}</a></li>`), r = d.replay, up = x => `<em class="${tone(x)}">${pct(x)}</em>`;
  // Past draws, on the plainest bet: Ordinary for TOTO, Big for 4D. The bigger bets are left out because one jackpot decides them.
  const M = FOUR ? r.bets.big.methods : r.methods, rows = (Array.isArray(M) ? M.map(m => ({k: m.method, back: m.net == null ? null : m.net / r.draws})) : Object.entries(M).map(([k, m]) => ({k, back: m.prizes / m.spent - 1, less: (m.prizes - m.best) / m.spent - 1}))).filter(m => m.back != null);
  const top = rows.reduce((a, b) => b.back > a.back ? b : a), luck = r.money?.best_by_luck;
  add('#test', L('Best return on past draws', '过往开彩最佳回报'), `${esc(name(top.k))} ${up(top.back)} <span>${L(`over ${many(r.draws)} draws. `, `共 ${many(r.draws)} 期。`)}${top.less != null ? L(`Without its biggest win: ${pct(top.less)}`, `去掉最大一次奖金：${pct(top.less)}`) : luck != null ? L(`Luck alone does this well ${Math.round(luck * 100)}% of the time`, `单凭运气也有 ${Math.round(luck * 100)}% 的机会做到`) : ''}</span>`);
  // Real draws since the site began.
  const live = Object.entries((FOUR ? d.live.big : d.live) || {}).filter(([k, x]) => k !== 'random_rival' && x.draws - (x.waiting || 0) > 0).map(([k, x]) => ({k, wins: x.wins, draws: x.draws, back: x.net != null ? x.net / (x.draws - (x.waiting || 0)) : x.prizes / x.spent - 1}));
  const n = Math.max(0, ...live.map(x => x.draws)), draws = L(`${n} ${n === 1 ? 'draw' : 'draws'}`, `${n} 期`), lead = live.filter(x => x.wins).sort((a, b) => b.back - a.back)[0];
  add('#live', L('Live record', '实战记录'), lead ? `${esc(name(lead.k))} ${L('leads at', '领先')} ${up(lead.back)} <span>${L(`after ${draws}`, `已计 ${draws}`)}</span>` : n ? L(`${draws} scored, no method has won yet`, `已计 ${draws}，还没有方法中奖`) : L('the first draw is still to be scored', '首期开彩尚待计分'));
  if (t?.last) {
    const s = t.last.real.scores, x = FOUR ? 4 : 3, chance = FOUR ? .4 : 36 / g.balls;
    add(FOUR ? '4d-training.html' : 'training.html', L(`Training at ${when(t.last.ended, {hour: 'numeric', minute: '2-digit'})}`, `${when(t.last.ended, {hour: 'numeric', minute: '2-digit'})} 训练`),
      `${L(`${many(t.last.formulas)} formulas tried, averaging ${Training.mean(s).toFixed(x)} ${FOUR ? 'digits in place' : 'matches a draw'}.`, `试了 ${many(t.last.formulas)} 个公式，平均${FOUR ? '对位' : '每期对中'} ${Training.mean(s).toFixed(x)} 个。`)} <span>${L(`Pure luck gives ${chance.toFixed(x)}`, `纯凭运气为 ${chance.toFixed(x)}`)}</span>`);
    if (Training.state(+new Date(t.last.started), Date.now()).is !== 'late') add(FOUR ? '4d-training.html' : 'training.html', L('Next training', '下次训练'), '<time></time>');
  }
  const trial = d.challengers?.length || 0, rev = parseInt(d.champion.version);
  add('#versions', L(`Revision ${rev}`, `第 ${rev} 修订版`), L(`is in charge, with ${trial} ${trial === 1 ? 'challenger' : 'challengers'} on trial`, `现役，${trial} 个挑战者受试中`));
  if (d.next && d.next.date >= today()) {
    const days = Math.round((Date.parse(d.next.date) - Date.parse(today())) / 864e5), p = d.next.tickets.agent;
    add('#picks', L('Next draw', '下期开彩'), `${days ? date(d.next.date) + L(days === 1 ? ', tomorrow' : `, in ${days} days`, days === 1 ? '，明天' : `，${days} 天后`) : L('today', '今天')}. ${L("Agent's pick", '智能体选号')} <i>${FOUR ? esc(p) : p.map(Number).join(' ')}</i>`.replace('. ', L('. ', '。')));
  }
  const h = d.last || d.history[0], res = h?.result || h;
  if (res) add('#live', L('Last result', '上期结果'), `${date(res.date)} <i>${FOUR ? esc(res.first) : res.win.map(Number).join(' ')}</i>${FOUR ? ` <span>${L('1st prize', '头奖')}</span>` : res.additional ?? res.bonus ? ` + <i>${+(res.additional ?? res.bonus)}</i>` : ''}`);
  const odds = FOUR ? L('a 4D number wins a Big prize about 1 time in 435', '4D 号码买“大”，约每 435 次中一次') : L(`about 1 in ${Math.round(1 / Games.chance(g))} tickets match 3 or more, whichever method picks them`, `无论用哪种方法，约每 ${Math.round(1 / Games.chance(g))} 注才有一注对中 3 个或以上`);
  add('#how', L('Odds', '机会'), odds);
  return out.join('');
}

// The belt moves at the same speed whatever its length, and keeps its place when the words change.
let move = null, off = stored('localStorage', 'toto-ticker') === 'off', over = false;
const SPEED = 48;
function roll() {
  const px = move ? move.currentTime / 1000 * SPEED : 0, w = first.offsetWidth; move?.cancel(); move = null;
  bar.classList.toggle('still', calm.matches);
  if (calm.matches || !w) return;
  move = belt.animate([{transform: 'none'}, {transform: `translateX(${-w}px)`}], {duration: w / SPEED * 1000, iterations: Infinity});
  move.currentTime = px % w / SPEED * 1000; hold();
}
const hold = () => { if (move) off || over ? move.pause() : move.play(); };
function label() {
  button.innerHTML = off ? '<svg viewBox="0 0 12 12"><path d="M3 1.5v9l7-4.5z"/></svg>' : '<svg viewBox="0 0 12 12"><path d="M2.5 1.5h2.4v9H2.5zM7.1 1.5h2.4v9H7.1z"/></svg>';
  button.setAttribute('aria-label', off ? L('Start the news ticker', '播放最新消息') : L('Pause the news ticker', '暂停最新消息'));
}
button.addEventListener('click', () => { off = !off; try { localStorage.setItem('toto-ticker', off ? 'off' : 'on'); } catch {} label(); hold(); }); label();
const run = bar.querySelector('.run');
run.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = true; hold(); } });
run.addEventListener('pointerleave', () => { over = false; hold(); });
// With the keyboard, the item in focus is brought into view and the belt waits there.
run.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; over = true; if (move) { run.scrollLeft = 0; move.currentTime = e.target.closest('li').offsetLeft / SPEED * 1000; } hold(); });
run.addEventListener('focusout', () => { over = false; hold(); });
calm.addEventListener('change', roll);
let width = innerWidth; addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; roll(); } });

let game = null, data = null, training = null, html = '', asked = 0, askedT = 0;
const get = async url => { const r = await fetch(url, {cache: 'no-cache'}); if (!r.ok) throw Error(r.status); return r.json(); };
function draw() {
  if (!data) return;
  const now = items(game, data, training); if (now === html) return;
  html = now; first.innerHTML = copy.innerHTML = now; bar.querySelector('.which').textContent = game.name + (FOUR && !/4D/.test(game.name) ? ' 4D' : ''); clock();
  bar.hidden = false; document.documentElement.classList.add('has-ticker'); roll();
}
function clock() {
  if (!training?.last) return;
  const {due, is} = Training.state(+new Date(training.last.started), Date.now()), s = Math.max(0, Math.ceil((due - Date.now()) / 1000));
  const text = is === 'before' ? `${L('in ', '')}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${L('', ' 后开始')}` : L('running now', '正在进行');
  bar.querySelectorAll('time').forEach(e => { if (e.textContent !== text) e.textContent = text; });
  return is;
}
async function load() { const g = game; asked = Date.now(); try { const d = await get(g.data); if (g === game) { data = d; draw(); } } catch (e) { console.error(e); } }
async function train() { const g = game; askedT = Date.now(); try { const d = await get(FROM + (FOUR ? `training-4d-${g.id}.json` : g.id === 'singapore' ? 'training.json' : `training-${g.id}.json`)); if (g === game) { training = d; draw(); } } catch (e) { console.error(e); } }
function tick() {
  if (document.hidden) return;
  const g = chosen(), now = Date.now();
  if (g !== game) { game = g; data = training = null; load(); train(); return; }
  if (now - asked > 6e5) load();                                          // a new result or new picks
  const is = clock();
  if (now - askedT > (is === 'before' ? 6e5 : 6e4)) train();              // once a minute while a run is due
  if (is === 'late') draw();
}
tick(); setInterval(tick, 1000);
document.fonts?.ready.then(() => move && roll());
})().catch(console.error);
