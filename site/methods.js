/* The methods pages: sign in, see your methods, design a new one. What differs between TOTO and 4D is in G: the TOTO one is below, the 4D one in 4d-methods.js. */
{
const {$, tell, act, watchName} = MemberUI, M = window.Members, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const {cash} = MemberUI;
const PROVIDERS = {google: 'Google', facebook: 'Facebook', apple: 'Apple', azure: 'Microsoft', github: 'GitHub'};
const comma = L(', ', '、');
// The TOTO side. Every method ranks 12 numbers, and its bet takes the first 6 to 12 of them.
const TOTO = () => {
  const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  const betName = b => b > 6 ? L('System ', '系统 ') + b : L('Ordinary bet', '普通投注');
  const MIX = {odd_even: L('half odd, half even', '单双各半'), low_high: L('half 1–24, half 25–49', '1–24 与 25–49 各半')};
  const balls = t => `<span class="mini">${t.map(n => `<b>${+n}</b>`).join('')}</span>`;
  const scored = t => balls(t) + Crowd.line(t, String(t.length));
  function numbers(id, most, what) {
    const t = $(id).value.trim(); if (!t) return [];
    const n = t.split(/[\s,，、]+/).filter(Boolean).map(Number);
    if (n.some(x => !Number.isInteger(x) || x < 1 || x > 49)) throw Error(what + L(': use numbers from 1 to 49, with commas between them.', '：请输入 1 至 49 的号码，并用逗号隔开。'));
    const u = [...new Set(n)]; if (u.length > most) throw Error(what + L(`: use ${most} at most.`, `：最多 ${most} 个。`)); return u;
  }
  return {
    data: 'data.json', groups: FAMILIES.map(([f, ks]) => [f, ks.filter(k => !k.endsWith('_vote') && !TEST_ONLY.includes(k))]), about: k => NAMES[k], wins: k => INVENTED_WINS[k], invented: L("Ten methods the agent made up itself, best first by how often each matched 3 or more on 1,048 past Singapore draws. Random picks average 19.5 times, so the order is mostly luck. The agent's own pick doesn't use them.", '智能体自己想出的十种方法，按过往 1,048 期新加坡开彩中对中 3 个或以上的次数排列。随机选号平均 19.5 次，所以排名大多是运气。智能体自己的选号不使用它们。'), ready: next => !!next?.parts, pick: Pick, soon: L('usually by about 10:40pm', '通常在晚上 10 时 40 分左右'),
    bet: r => betName(r.bet) + L(', ', '，') + L('', '每期 ') + `S$${C(r.bet, 6).toLocaleString('en-SG')}` + L(' a draw', ''),
    recipe: r => [r.own.length && L('own numbers ', '自选号码 ') + r.own.join(comma), r.avoid.length && L('avoids ', '避开 ') + r.avoid.join(comma), MIX[r.mix], CHECK[r.check]],
    show: scored, saved: t => scored(t.numbers), result: t => L(`, ${+t.matches} matched`, `，对中 ${+t.matches} 个`),
    every(m, next, me) { const list = Pick.ranked(m.rules, next, me); return list && Bets.table(list, t => (t === String(m.rules.bet) ? L('Scored', '计分') : L('Not scored', '不计分')) + L(', crowd score ', '，人气分 ') + Crowd.score(list, t)) + `<p class="small">${Bets.ROLL}${L(' ', '')}${Bets.WHY}</p>`; },
    hetu: (p, q) => L(`the numbers ending in ${p} and ${q}`, `尾数 ${p} 和 ${q}`),
    options: () => [6, 7, 8, 9, 10, 11, 12].map(b => `<option value="${b}">${betName(b)}${L(', ', '，')}S$${C(b, 6)}</option>`).join(''),
    read(weights) {
      const r = {weights, own: numbers('own', 6, L('Your numbers', '您的号码')), avoid: numbers('avoid', 18, L('Numbers to avoid', '避开的号码')), bet: +$('bet').value, mix: $('mix').value, check: $('check').value};
      const both = r.own.filter(n => r.avoid.includes(n));
      if (both.length) throw Error(both.join(comma) + L(" can't be both your number and one to avoid.", ' 不能既是您的号码，又是要避开的号码。'));
      if (!r.own.length && !Object.keys(weights).length) throw Error(L('Add at least one ingredient or one number of your own.', '请至少加入一种成分或一个自选号码。'));
      return r;
    },
    fill(r) { $('own').value = r.own.join(', '); $('avoid').value = r.avoid.join(', '); for (const k of ['mix', 'check']) $(k).value = r[k]; },
    blank: {weights: {}, own: [], avoid: [], bet: 6, mix: 'any', check: 'none'},
    title: r => L('Lucky ', '幸运 ') + r.own[0], ending: r => ({odd_even: L(' in balance', '，单双平衡'), low_high: L(' high and low', '，大小平衡')}[r.mix] || '')
  };
};
const G = window.Methods4D ? Methods4D($, comma) : TOTO();
const recipe = r => r.code ? G.recipe(r).filter(Boolean).join(L('; ', '；')) : [Object.entries(r.weights).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${G.about(k)?.[0] || k} ${v}`).join(comma), ...G.recipe(r)].filter(Boolean).join(L('; ', '；'));
// The method's numbers for all bet types. Only the type it was saved with counts for its score.
function everyBet(m) {
  const list = G.every(m, next, me); if (!list) return `<p>${L(`None of its ingredients has numbers for draw ${+next.draw}.`, `它所用的成分在第 ${+next.draw} 期都没有号码。`)}</p>`;
  return `<p class="small">${L(`Draw ${+next.draw}, ${esc(next.date)}. Only the bet type you saved this method with counts for its score and its test.`, `第 ${+next.draw} 期，${esc(next.date)}。只有您保存此方法时所选的投注类型计入得分和测试。`)}</p>${list}`;
}
// The share button for a method's numbers t. The message holds the method's name but not its settings.
const pass = (m, t, at, g = Games.now) => { const four = !!window.Methods4D, b = m.rules.bet, bet = four ? Bets4D.title(b, g) : b > 6 ? L('System ', '系统 ') + b : L('Ordinary', '普通');
  return Share.button({title: L(`${g.my ? g.name : four ? '4D' : 'TOTO'} numbers by my method “${m.name}”, ${bet}`, `我的方法“${m.name}”的 ${g.my ? g.name : four ? '4D' : 'TOTO'} 号码，${bet}`), numbers: four ? String(t) : t.map(Number).join(', '),
    draw: g.my ? L(`draw on ${at.date}`, at.date) : L(`draw ${+at.draw} on ${at.date}`, `第 ${+at.draw} 期，${at.date}`), odds: four ? Bets4D.said(b, String(t), g) + Games.adults(g) : Games.said(g, b), page: four ? '4d-methods.html' : 'methods.html'}); };
const open = new Set();                          // methods whose list of all bet types is open
let me = null, talk = [], draft = null, fresh = 0;          // draft: pillars worked out but not saved; fresh: id of the method just saved
function show(id) { for (const s of ['closed', 'signin', 'naming', 'member']) $(s).hidden = s !== id; if (id === 'signin') googleButton(); }
/* Google's own button. Its window says it is for tiobehpio.com; the redirect through Supabase showed supabase.co, which looked like a scam to members.
   Google gets the nonce's hash and Supabase the nonce itself, so a stolen answer can't be used again. If Google's script doesn't load or the login fails, the old button comes back. */
let asking = false;
async function googleButton() {
  const old = $('providers').querySelector('[data-p="google"]'); if (!M.google || !old || asking) return;
  asking = true; const spot = document.createElement('div'); spot.className = 'google'; old.hidden = true; old.before(spot);
  try {
    await new Promise((yes, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = yes; s.onerror = no; setTimeout(no, 8000); document.head.append(s); });
    const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join(''), nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
    const hash = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))));
    google.accounts.id.initialize({client_id: M.google, nonce: hash, ux_mode: 'popup', auto_select: false,
      callback: r => act('signin-msg', () => M.withGoogle(r.credential, nonce).catch(x => { old.hidden = false; throw x; }))({preventDefault() {}, submitter: old})});          // the page then goes on by itself: M.onChange
    google.accounts.id.renderButton(spot, {type: 'standard', theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: L('en', 'zh_CN'), width: Math.min(400, Math.max(200, Math.floor(spot.clientWidth || 320)))});
  } catch { spot.remove(); old.hidden = false; }
}
const remember = name => MemberUI.remember(name, me);
const asked = () => location.hash === '#login';
addEventListener('hashchange', () => { if (asked() && !$('signin').hidden) $('signin').scrollIntoView(); });
async function load() {
  if (!await M.ready()) { me = null; remember(''); const first = $('signin').hidden; show('signin'); if (first && asked()) $('signin').scrollIntoView(); return; }
  me = await M.me(); remember(me.name || L('Your account', '我的账户'));
  if (!me.name) return show('naming');
  let back = ''; try { back = sessionStorage.getItem('toto-back'); sessionStorage.removeItem('toto-back'); } catch {}
  try { const a = JSON.parse(localStorage.getItem('toto-allow')); localStorage.removeItem('toto-allow'); if (a?.until > Date.now()) back = 'allow#' + a.id; } catch {}      // an agent is waiting for their answer (allow.js)
  if (/^(forum(#\w+)?|allow#[\w-]+|account|(4d-)?gut|tracker|owner|connect)$/.test(back)) return location.replace(back.replace(/^[\w-]+/, '$&.html'));            // they came here from another page to log in
  const first = $('member').hidden;
  show('member'); if (first && ['#maker', '#bazi'].includes(location.hash)) $(location.hash.slice(1)).scrollIntoView();
  $('hello').textContent = me.name + L("'s methods", ' 的方法');
  const early = me.early || [], free = Math.max(0, 3 - me.methods.length - early.length), opens = early.length && !free && me.methods.length < 3 ? new Date(Date.parse(early[0]) + DAY) : null;      // early: when methods that stopped before their 24 hours were saved. They keep their place until then
  $('slots').textContent = free === 3 ? L("You don't have a method yet. Design your first one below.", '您还没有方法。请在下面设计第一个。')
    : free ? L(`You can add ${free} more.`, `您还可以加入 ${free} 个。`) : opens ? L(`Your next place opens at ${clock(opens)}, 24 hours after its method was saved.`, `下一个名额将在 ${clock(opens)} 开放，即该方法保存满 24 小时后。`)
    : L('You have 3 methods, the most you can run at once. You can retire one 24 hours after you saved it, and then add another.', '您已有 3 个方法，这是上限。方法保存满 24 小时后可以停用，再加入新的。');
  $('save').disabled = !free; $('save').toggleAttribute('data-off', !free); drawCards(); getAbroad(); waitForTests(); if (!bars) M.bars?.().then(b => { bars = b; drawResults(); }).catch(console.error);
  drawBazi();
}
function drawCards() { $('mine').innerHTML = me.methods.map(card).join(''); window.Maker?.redraw(); }
// ---------- the 24 hours: the Retire button counts down until the method may be replaced. The database checks it again ----------
const DAY = 864e5, clock = t => new Intl.DateTimeFormat(L('en-SG', 'zh-CN'), {weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Singapore'}).format(t), two = n => String(n).padStart(2, '0');
const left = m => m.created_at ? Math.max(0, Math.ceil((Date.parse(m.created_at) + DAY - Date.now()) / 1000)) : 0;
const retireWords = s => s ? L('Retire in ', '可停用倒计时 ') + `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : L('Retire', '停用');
const retireButton = m => { const s = left(m); return `<button class="btn quiet" data-do="retire"${s ? ` disabled title="${L('You can retire a method 24 hours after you saved it.', '方法保存满 24 小时后才能停用。')}"` : ''}>${retireWords(s)}</button>`; };
setInterval(() => $('mine').querySelectorAll('[data-do="retire"]:disabled').forEach(b => {
  const m = me?.methods.find(x => x.id === +b.closest('article').dataset.id), s = m ? left(m) : 0; b.textContent = retireWords(s); if (!s) { b.disabled = false; b.removeAttribute('title'); }
}), 1000);
// ---------- the test on past draws (malaysia/past_test.py): m.past is null until it is done, then {game: result} ----------
let bars = null, checking = false;
const side = () => window.Methods4D ? '4d' : 'toto', gameKey = () => Games.now.my ? Games.now.id : side(), about = k => { const [a, c] = k.split('+'); return (G.about(a)?.[0] || a) + (c ? L(' with ', '＋') + CHECK[c] : ''); };
const barOf = m => bars && (bars.find(b => b.game === gameKey() && b.bet === String(m.rules.bet)) || bars.find(b => b.game === gameKey() && b.bet === '6'));
// A past win's numbers, with the ones that won marked, and what they matched. h comes from past_test.py: for TOTO [its winning numbers, the additional number or null], for 4D [[prize, number drawn], ...].
const PRIZE4 = {first: L('1st prize', '头奖'), second: L('2nd prize', '二奖'), third: L('3rd prize', '三奖'), starter: L('Starter', '入围奖'), consolation: L('Consolation', '安慰奖')};
function pastWin([, date, t, p, h]) {
  const four = window.Methods4D, tier = k => k === 'starter' && Games.now.my ? L('Special', '特别奖') : PRIZE4[k];
  const nums = four ? (h ? G.show(t).replace('"num"', '"num hit"') : G.show(t)) : `<span class="mini">${t.map(v => `<b${h?.[0].includes(v) ? ' class="hit"' : h && h[1] === v ? ' class="extra"' : ''}>${+v}</b>`).join('')}</span>`;
  const what = !h ? '' : four ? h.map(([k, y]) => tier(k) + (y === t ? L(', exact', '，完全对中') : L(` ${y}, in another order`, ` ${y}，顺序不同`))).join(L('; ', '；'))
    : L(`matched ${h[0].length}${h[1] === null ? '' : ` plus the additional number, ${+h[1]}`}`, `对中 ${h[0].length} 个${h[1] === null ? '' : `，另加附加号码 ${+h[1]}`}`);
  return `<li>${nums} <small>${[date, p === null ? L('amount being collected', '数额收集中') : Games.money(+p), what].filter(Boolean).map(esc).join(L(', ', '，'))}</small></li>`;
}
function result(m) {
  const g = Games.now, x = m.past?.[gameKey()], n = v => (+v).toLocaleString('en-SG'), end = L('.', '。');
  if (!m.past) return `<h4>${L('Test on past draws', '过往开彩测试')}</h4><p class="testing">${L('Testing now. It usually takes 1 to 2 minutes, and the result appears here by itself.', '正在测试，通常需要 1 至 2 分钟，结果会自动显示在这里。')}</p>`;
  if (!x) return `<h4>${L('Test on past draws', '过往开彩测试')}</h4><p>${L("This method couldn't be tested on this game's past draws.", '这个方法无法用该游戏的过往开彩测试。')}</p>`;
  const own = !!m.rules.code, b = barOf(m), ahead = b && +x.beats > +b.beats, same = b && b.bet === String(m.rules.bet);
  const money = x.won === null ? L(`It would have cost ${Games.money(+x.spent)}. ${x.waiting === 1 ? 'One prize amount is' : `${+x.waiting} prize amounts are`} still being collected.`, `总投注 ${Games.money(+x.spent)}，有 ${+x.waiting} 笔奖金数额仍在收集。`)
    : L(`It would have cost ${Games.money(+x.spent)} and won ${Games.money(+x.won)}, so ${Games.cash(+x.won - x.spent)} in all.`, `总投注 ${Games.money(+x.spent)}，奖金 ${Games.money(+x.won)}，合计 ${Games.cash(+x.won - x.spent)}。`);
  return `<h4>${L('Result on past draws', '过往开彩成绩')}</h4><dl><div><dt>${L('Wins', '中奖')}</dt><dd>${n(x.wins)}</dd></div><div><dt>${L('Luck gives', '运气平均')}</dt><dd>${+x.luck}</dd></div><div><dt>${L('Beats random pickers', '胜过随机选号者')}</dt><dd>${Games.share(x.beats)}</dd></div></dl>
    ${b ? `<p>${own ? L("Not in the top 3: a method that isn't only a mix of the site's ingredients can't enter yet, because past results can be written into a formula. ", '未列入前三名：公式中可能写入过往结果，因此纯成分组合以外的方法暂不参与排名。') : ahead ? `<strong>${L('It beats every method on this site, so it counts for the top 3.', '它胜过本站所有方法，可以进入前三名评比。')}</strong> ` : L('Not in the top 3: it has to beat every method on this site. ', '未能进入前三名：须胜过本站所有方法。')}${same ? L(`${own ? "This site's best method" : 'The best one'}, ${esc(about(b.method))}, has ${n(b.wins)} wins with this bet type and beats ${Games.share(b.beats)}.`, `${own ? '本站最好的方法' : '其中最好的'}是“${esc(about(b.method))}”，同一投注类型中 ${n(b.wins)} 次，胜过 ${Games.share(b.beats)}。`) : L(`${own ? "This site's best method" : 'The best one'}, ${esc(about(b.method))}, beats ${Games.share(b.beats)}.`, `${own ? '本站最好的方法' : '其中最好的'}是“${esc(about(b.method))}”，胜过 ${Games.share(b.beats)}。`)}</p>` : ''}
    <details><summary>${L('More about this test', '测试详情')}</summary><p>${L(`${n(x.draws)} ${esc(g.name)} draws from ${esc(x.first)} to ${esc(x.last)}, simulated. A win is ${window.Methods4D ? 'any prize' : '3 or more matches'}. ${money}`, `${esc(g.name)} 共 ${n(x.draws)} 期，${esc(x.first)} 至 ${esc(x.last)}（模拟）。${window.Methods4D ? '得到任何奖项' : '对中 3 个或以上'}即算中奖。${money}`)}</p>
      ${x.best.length ? `<p>${L('Biggest past wins', '最大的过往中奖')}</p><ul>${x.best.map(pastWin).join('')}</ul>` : ''}</details>
    <p class="small">${L("These draws were already known, so a good result doesn't improve your odds in the next one.", '这些开彩结果早已公布，成绩好并不代表下一期更容易中奖。')}</p>`;
}
const drawResults = () => $('mine').querySelectorAll('.past').forEach(e => { const m = me?.methods.find(x => x.id === +e.closest('article').dataset.id); if (m) e.innerHTML = result(m); });
// Looks every 8 seconds, for 15 minutes at most, until every method here has its result.
async function waitForTests() {
  if (checking || !M.past) return; checking = true;
  for (let i = 0; i < 112; i++) {
    const todo = me?.methods.filter(m => !m.past).map(m => m.id) || []; if (!todo.length) break;
    await new Promise(r => setTimeout(r, 8000)); if (document.hidden) continue;
    try { const done = await M.past(todo); if (Object.keys(done).length) { me?.methods.forEach(m => { if (done[m.id]) m.past = done[m.id]; }); drawResults(); } } catch (e) { console.error(e); }
  }
  checking = false;
}
// What a TOTO method does, and its formula. One saved before every method had a formula shows the same thing written as one.
const own = m => window.Methods4D ? '' : `${m.rules.about ? `<p>${esc(m.rules.about)}</p>` : ''}<details><summary>${L('Its formula', '它的公式')}</summary><pre>${esc(m.rules.code || Formula.from(m.rules))}</pre></details>`;
function card(m) {
  if (Games.now.my && m.rules.code) return `<article data-id="${+m.id}"><h3 tabindex="-1">${esc(m.name)}</h3>${own(m)}<p>${L('This method works on Singapore TOTO only for now.', '这个方法目前只适用于新加坡 TOTO。')}</p><div class="acts"><button class="btn quiet" data-do="rename">${L('Rename', '改名')}</button>${retireButton(m)}</div><div class="ask"></div></article>`;
  if (Games.now.my) return malaysian(m, Games.now);
  const waiting = G.ready(next) && m.tickets[0]?.draw !== next.draw;        // no numbers saved for the next draw yet
  const done = m.tickets.filter(t => t.prize !== null), last = m.tickets[0], sum = k => done.reduce((s, t) => s + +t[k], 0);
  return `<article data-id="${+m.id}"><h3 tabindex="-1">${esc(m.name)}</h3>${m.id === fresh ? `<p class="saved">${waiting ? L('Saved. Press “Show my numbers now” to see its numbers for the next draw.', '已保存。按“立即显示我的号码”，即可看到它下一期的号码。') : L('Saved.', '已保存。')}</p>` : ''}<p class="small">${G.bet(m.rules)}${L(', simulated. ', '（模拟）。')}${recipe(m.rules) && esc(recipe(m.rules)) + L('.', '。')}</p>${own(m)}
    ${last ? `<p>${L(`Draw ${+last.draw}, ${esc(last.date)}`, `第 ${+last.draw} 期，${esc(last.date)}`)}${last.prize === null ? '' : G.result(last)}</p>${G.saved(last)}${last.prize === null ? `<div class="got">${pass(m, last.numbers || last.number, last)}</div>` : ''}` : L('<p>Its first numbers are saved on the next update, before the next draw.</p>', '<p>它的第一组号码会在下次更新时、下一期开彩前保存。</p>')}
    ${waiting ? `<div class="now" aria-live="polite"><button class="btn" data-do="now">${L('Show my numbers now', '立即显示我的号码')}</button></div>` : ''}
    ${G.ready(next) ? `<details class="all-bets"${open.has(m.id) ? ' open' : ''}><summary>${L('Numbers for every bet type', '每种投注类型的号码')}</summary><div>${open.has(m.id) ? everyBet(m) : ''}</div></details>` : ''}
    <div class="past">${result(m)}</div>
    <h4>${L('Live, since you saved it', '保存后的实战')}</h4><dl><div><dt>${L('Net score', '净得分')}</dt><dd>${cash(sum('prize') - sum('cost')) }</dd></div><div><dt>${L('Draws', '期数')}</dt><dd>${done.length}</dd></div><div><dt>${L('Wins', '中奖')}</dt><dd>${done.filter(t => t.prize > 0).length}</dd></div></dl>
    <div class="acts"><a class="btn quiet" href="tracker.html#add-${+m.id}">${L('Record a bet', '记录投注')}</a><button class="btn quiet" data-do="rename">${L('Rename', '改名')}</button>${retireButton(m)}</div><div class="ask"></div></article>`;
}
// The same method on a Malaysian game: its next numbers, and its own score there in RM. tickets are its saved numbers, null while they load.
const abroad = {};                               // {game id: every method's saved numbers}
async function getAbroad() {
  const g = Games.now; if (!g.my || !me?.methods.length) return;
  try { abroad[g.id] = await M.abroad(g.id, me.methods.map(m => m.id)); } catch (e) { console.error(e); return; }
  if (g === Games.now) drawCards();
}
function malaysian(m, g) {
  const four = !!window.Methods4D, open = next && G.pick.closes(next) > Date.now(), t = open && G.pick.ticket(m.rules, next, me), b = m.rules.bet;
  const bet = four ? Bets4D.title(b, g) : b > 6 ? L('System ', '系统 ') + b : L('Ordinary bet', '普通投注'), price = t && (four ? Bets4D.cost(b, t) : Games.cost(g, b)), odds = t && Math.round(1 / (four ? Bets4D.chance(b, t) : Games.chance(g, b)));
  const mine = abroad[g.id]?.filter(x => x.method_id === m.id), done = mine?.filter(x => x.prize !== null) || [], last = done[0], sum = k => done.reduce((s, x) => s + +x[k], 0), saved = next && mine?.some(x => x.draw === next.draw);
  const balls = n => four ? G.show(n) : `<span class="mini">${n.map(x => `<b>${+x}</b>`).join('')}</span>`;
  const words = four ? recipe(m.rules) : recipe(m.rules).replace(/24/g, g.balls >> 1).replace(/25/g, (g.balls >> 1) + 1).replace(/(–|至 )49/g, '$1' + g.balls);
  return `<article data-id="${+m.id}"><h3 tabindex="-1">${esc(m.name)}</h3>${m.id === fresh ? `<p class="saved">${L('Saved.', '已保存。')}</p>` : ''}<p class="small">${esc(words)}${L('.', '。')}</p>
    ${t ? `<p>${esc(g.name)}${L(', ', '，')}${esc(next.date)}</p><div class="got">${balls(t)}${pass(m, t, next, g)}</div><p>${L(`${bet}, ${Games.money(price)}. About a 1 in ${Games.count(odds)} chance of any prize, by luck.`, `${bet}，${Games.money(price)}。单凭运气，中奖机会约为 ${Games.count(odds)} 分之 1。`)} ${saved ? L('Saved for its score.', '已保存，用来计分。') : G.pick.closes(next) - Date.now() < 90 * 6e4 ? L('It may be too late for this draw to count in its score. The next one will.', '这一期可能来不及计入得分，下一期会计入。') : L('The next update saves these numbers for its score.', '下次更新会保存这组号码，用来计分。')}</p>`
      : open ? `<p>${L('None of its ingredients has numbers for this draw.', '它所用的成分在这一期都没有号码。')}</p>` : `<p>${L(`Its ${g.name} numbers for the next draw appear here after the latest result is in, usually by about 10:40pm.`, `最新开彩结果公布后，这里会显示它下一期的 ${g.name} 号码，通常在晚上 10 时 40 分左右。`)}</p>`}
    ${last ? `<p>${L(`Last scored, ${esc(last.date)}: `, `最近计分，${esc(last.date)}：`)}${+last.prize ? L(`won ${Games.money(+last.prize)}`, `中奖 ${Games.money(+last.prize)}`) : L('no prize', '没有中奖')}</p>${balls(four ? last.number : last.numbers)}` : ''}
    <div class="past">${result(m)}</div>
    ${mine ? `<h4>${L('Live, since you saved it', '保存后的实战')}</h4><dl><div><dt>${L('Net score', '净得分')}</dt><dd>${Games.cash(sum('prize') - sum('cost'))}</dd></div><div><dt>${L('Draws', '期数')}</dt><dd>${done.length}</dd></div><div><dt>${L('Wins', '中奖')}</dt><dd>${done.filter(x => +x.prize > 0).length}</dd></div></dl>` : ''}
    <p class="small">${L(`This score counts ${esc(g.name)} draws only. Each game has its own score, test and top 3.`, `此得分只计 ${esc(g.name)} 的开彩。每种游戏各有自己的得分、测试和前三名。`)}</p>
    <div class="acts"><button class="btn quiet" data-do="rename">${L('Rename', '改名')}</button>${retireButton(m)}</div><div class="ask"></div></article>`;
}
// The same numbers the next update will save, worked out here so the member doesn't have to wait.
function numbersNow(m) {
  const left = G.pick.closes(next) - Date.now();
  if (left < 0) return `<p>${L(`Draw ${+next.draw} has closed. Numbers for the next draw come after the result is in, ${G.soon}.`, `第 ${+next.draw} 期已截止。下一期的号码会在开彩结果公布后产生，${G.soon}。`)}</p>`;
  const t = G.pick.ticket(m.rules, next, me); if (!t) return `<p>${L(`None of its ingredients has numbers for draw ${+next.draw}.`, `它所用的成分在第 ${+next.draw} 期都没有号码。`)}</p>`;
  return `<p>${L(`Draw ${+next.draw}, ${esc(next.date)}`, `第 ${+next.draw} 期，${esc(next.date)}`)}</p>${G.show(t)}<div class="got">${pass(m, t, next)}</div>
    <p class="small">${left < 90 * 6e4 ? L('It may be too late for this draw to count in your score. The next one will.', '这一期可能来不及计入得分，下一期会计入。') : L('The next update saves these same numbers for your score.', '下次更新会保存这组号码，用来计分。')}</p>`;
}
$('mine').addEventListener('toggle', e => {
  if (!e.target.matches('.all-bets')) return; const id = +e.target.closest('article').dataset.id;
  if (!e.target.open) return void open.delete(id);
  open.add(id); e.target.lastElementChild.innerHTML = everyBet(me.methods.find(m => m.id === id));
}, true);
$('mine').addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const a = b.closest('article'), m = me.methods.find(x => x.id === +a.dataset.id), ask = a.querySelector('.ask'), go = b.dataset.do;
  if (go === 'now') return void (b.parentElement.innerHTML = numbersNow(m));
  if (go === 'cancel') return void (ask.innerHTML = '');
  if (go === 'rename') { ask.innerHTML = `<form><label for="rn${m.id}">${L('New name', '新名称')}</label><div class="inline"><input id="rn${m.id}" value="${esc(m.name)}" required minlength="3" maxlength="40"><button class="btn">${L('Save name', '保存名称')}</button></div></form><p class="msg" role="status"></p>`; return ask.querySelector('input').focus(); }
  if (go === 'retire') { ask.innerHTML = `<p>${L("Its results leave the top 3 and can't be brought back.", '它的成绩会退出前三名，而且无法恢复。')}</p><div class="acts"><button class="btn" data-do="retire-yes">${L('Retire it', '确定停用')}</button><button class="btn quiet" data-do="cancel">${L('Keep it', '保留')}</button></div><p class="msg" role="status"></p>`; return; }
  b.disabled = true;
  try { await M.retire(m.id); await load(); } catch (x) { b.disabled = false; ask.querySelector('.msg').textContent = Lang.tr(x.message); }
});
$('mine').addEventListener('submit', async e => {
  e.preventDefault(); const id = +e.target.closest('article').dataset.id, out = e.target.parentElement.querySelector('.msg');
  try { await M.rename(id, e.target.querySelector('input').value); await load(); } catch (x) { out.textContent = Lang.tr(x.message); }
});

// ---------- 八字 ----------
const PILLARS = [L('Year', '年柱'), L('Month', '月柱'), L('Day', '日柱'), L('Hour', '时柱')], WHERE = [L('year', '年'), L('month', '月'), L('day', '日'), L('hour', '时')];
const el = e => ELEMENTS[e], both = p => { const c = Bazi.cell(p); return `<b lang="zh"><i class="${c.stemEl}">${c.stem}</i><i class="${c.branchEl}">${c.branch}</i></b>`; };
// Names of the methods that use the saved 八字, on this side and the other: a change of 八字 retires them all.
const usesBazi = () => [...me.methods.filter(m => Bazi.uses(m.rules)).map(m => m.name), ...(me.elsewhere || []).map(n => n + (window.Methods4D ? L(' (TOTO)', '（TOTO）') : L(' (4D)', '（4D）')))];
const way = k => $('ingredients').querySelector(`[data-k="${k}"]`);
let next = null;                                    // the next draw, {draw, date}
let loaded; const nextDraw = new Promise(done => { loaded = done; }), redraw = () => { loaded(); if (me?.name) { drawCards(); drawBazi(); } };
Games.use(d => { next = d.next; redraw(); getAbroad(); }, () => { next = null; redraw(); getAbroad(); });
$('born').max = new Date(Date.now() - 18 * 365.25 * 864e5).toISOString().slice(0, 10);
function drawBazi() {
  const x = draft || (me?.bazi && {pillars: me.bazi, luck: me.luck}), has = !!me?.bazi;
  $('bazi-form').hidden = has; $('chart').parentElement.classList.toggle('kept', has);   // once saved, the form comes back only when the 八字 is removed
  for (const k of Object.keys(Bazi.WAYS)) {                                         // a method can only use pillars that are saved
    const w = way(k), e = has && next && Bazi.lucky(k, me.bazi, me.luck, next.date); w.disabled = !has; if (!has) w.value = 0; mark(w);
    w.parentElement.querySelector('small').textContent = !has ? L('save your 八字 above to use this', '请先在上方保存您的八字') : NAMES[k][1] + (e ? L(`. Next draw: ${el(e)}`, `。下一期：${el(e)}`) : '');
  }
  $('fortune').innerHTML = x ? fortune(x) : '';
  if (!x) return void ($('chart').innerHTML = `<p class="empty">${L('Your four pillars will appear here.', '您的四柱会显示在这里。')}</p>`);
  const b = Bazi.read(x.pillars), side = (c, e) => `<b class="${e}" lang="zh">${c}</b><small>${el(e)}</small>`;
  $('chart').innerHTML = `<div class="pillars">${PILLARS.map((n, i) => { const c = b.cells[i]; return `<div><span>${n}</span>${c ? side(c.stem, c.stemEl) + side(c.branch, c.branchEl) : `<i>${L('Not known', '不详')}</i>`}</div>`; }).join('')}</div>
    <p class="count">${Bazi.CYCLE.map(e => `<span class="${e}">${el(e)} <b>${b.count[e]}</b></span>`).join('')}</p>
    <p>${L(`Your day master is ${el(b.master)}, and it is ${b.strong ? 'strong' : 'weak'} in this chart. On its own, the chart favours <strong>${el(b.lucky)}</strong>.`, `您的日主属${el(b.master)}，在命局中偏${b.strong ? '强' : '弱'}。单看命局，喜用五行为<strong>${el(b.lucky)}</strong>。`)}</p>
    ${x.unsure ? `<p><strong>${L('The solar month changed around the time you were born, so please check the month and year pillars with an almanac.', '您出生前后正逢节气交接，请用万年历核对月柱和年柱。')}</strong></p>` : ''}
    <div class="inline">${draft ? `<button class="btn" data-bazi="save">${L('Save to my account', '保存到我的账户')}</button><button class="btn quiet" data-bazi="drop">${L("Don't save", '不保存')}</button>`
      : `<button class="btn" data-bazi="use">${L('Use it in a method', '用于选号方法')}</button><button class="btn quiet" data-bazi="remove">${L('Remove my 八字', '移除我的八字')}</button>`}</div>${has && !draft ? `<p class="small">${L('To enter a different birth date or time, remove this 八字 first.', '如要输入其他出生日期或时间，请先移除此八字。')}</p>` : ''}<div class="ask" id="bazi-ask"></div>`;
}
// 大运, 流年 and what they do with the next draw's own 八字.
function fortune({pillars, luck}) {
  const date = next?.date || new Date().toISOString().slice(0, 10), year = +date.slice(0, 4), d = Bazi.draw(pillars, luck, date), [p, q] = Bazi.DIGITS[d.lucky];
  const strip = cells => `<div class="strip">${cells.map(([y, x, now]) => `<div${now ? ' class="now" aria-current="true"' : ''}><span>${y}</span>${both(x)}</div>`).join('')}</div>`;
  const eras = luck && Array.from({length: 8}, (_, n) => { const ym = luck[1] + n * 1000; return [Math.floor(ym / 100), Bazi.era(pillars, luck, ym).pillar, d.era?.n === n]; });
  const flow = (d.theirs[0] - year + 4) % 60 ? year - 1 : year;                      // before 立春 the old year still runs
  const names = [...(d.era ? [L('your 大运', '大运')] : []), L('the 流年', '流年'), L("the draw's month", '开彩月柱'), L("the draw's day", '开彩日柱'), L("the draw's hour", '开彩时柱')], others = [...(d.era ? [d.era.pillar] : []), ...d.theirs];
  const line = e => { const a = Bazi.cell(pillars[e.i])[e.part], b = Bazi.cell(others[e.j])[e.part];
    return e.kind === 'clash' ? L(`${a} in your ${WHERE[e.i]} pillar clashes with ${b} in ${names[e.j]}, so it isn't counted.`, `您${WHERE[e.i]}柱的${a}与${names[e.j]}的${b}相冲，因此不计算。`)
      : L(`${a} in your ${WHERE[e.i]} pillar combines with ${b} in ${names[e.j]} and counts as ${el(e.el)}.`, `您${WHERE[e.i]}柱的${a}与${names[e.j]}的${b}相合，计为${el(e.el)}。`); };
  return `<div><h3>${L('大运, your ten-year periods', '大运')}</h3>
    ${eras ? strip(eras) + `<p class="small">${d.era ? L('The year each period starts. The one running now is marked.', '每步大运的起始年份，目前的大运已标出。') : L("Your first period hasn't started yet, so it isn't counted.", '您尚未起运，因此不计算大运。')}</p>` : `<p class="small">${L('Left out.', '未加入。')}</p>`}
    <h3>${L('流年, the pillar of each year', '流年')}</h3>${strip(Array.from({length: 8}, (_, n) => [flow + n, ((flow + n - 4) % 60 + 60) % 60, !n]))}<p class="small">${L('Each year starts at 立春, around 4 February.', '每年从立春（约 2 月 4 日）开始。')}</p></div>
  <div class="versus"><h3>${next ? Games.now.my ? L(`Against the ${Games.now.name} draw on ${next.date}`, `对照 ${next.date} 的${Games.now.name}开彩`) : L(`Against draw ${+next.draw}`, `对照第 ${+next.draw} 期`) : L('Against today', '对照今日')}</h3>
    <p>${L(`${esc(date)}, 6.30pm: `, `${esc(date)} 傍晚 6 时 30 分：`)}<span class="theirs">${d.theirs.map(both).join(' ')}</span></p>
    ${d.events.length ? `<ul>${d.events.map(e => `<li>${line(e)}</li>`).join('')}</ul>` : `<p>${L('None of your characters clash or combine with this draw.', '您的八字与这一期没有相冲或相合。')}</p>`}
    <p>${L(`Counting everything together, your day master is ${d.strong ? 'strong' : 'weak'}, so this draw favours <strong class="${d.lucky}">${el(d.lucky)}</strong>. In the Hetu it owns ${G.hetu(p, q)}.`, `合并计算后，您的日主偏${d.strong ? '强' : '弱'}，这一期的喜用五行为<strong class="${d.lucky}">${el(d.lucky)}</strong>，河图中对应${G.hetu(p, q)}。`)}</p>
    <p class="small">${L("This is our own simple version of the tradition, and a 八字 master may read it differently. It hasn't been shown to improve anyone's chances.", '这是我们对传统方法的简化，命理师可能有不同判断，也没有证据显示它能提高中奖机会。')}</p></div>`;
}
$('no-hour').addEventListener('change', e => { $('hour').disabled = e.target.checked; if (e.target.checked) $('hour').value = ''; });
const clearBirth = () => { draft = null; $('bazi-form').reset(); $('hour').disabled = false; };
$('bazi-form').addEventListener('submit', act('bazi-msg', async () => {
  const b = $('born').value, h = $('hour').value, s = $('sex').value;
  draft = {...Bazi.chart(b, h), luck: s === 'none' ? null : Bazi.luck(b, h, s === 'm')}; drawBazi(); $('chart').scrollIntoView({block: 'nearest'});
}));
$('chart').addEventListener('click', e => {
  const go = e.target.dataset.bazi; if (!go) return;
  if (go === 'cancel') return void ($('bazi-ask').innerHTML = '');
  if (go === 'drop') { clearBirth(); return drawBazi(); }
  if (go === 'use') { const w = $('w-bazi'); if (!+w.value) w.value = 3; mark(w); if ($('by-hand')) $('by-hand').open = true; $('maker').scrollIntoView(); return w.focus({preventScroll: true}); }
  const yes = go.endsWith('-yes'), save = go.startsWith('save'), used = usesBazi();
  if (used.length && !yes) return void ($('bazi-ask').innerHTML = `<p>${L(`This also retires ${used.map(esc).join(comma)}, because it uses your saved 八字. A retired method's score can't be brought back.`, `这也会停用使用八字的方法：${used.map(esc).join(comma)}。停用后得分无法恢复。`)}</p>
    <div class="inline"><button class="btn" data-bazi="${go}-yes">${save ? L('Save and retire', '保存并停用') : L('Remove and retire', '移除并停用')}</button><button class="btn quiet" data-bazi="cancel">${L('Cancel', '取消')}</button></div>`);
  act('bazi-msg', async () => {
    await M.setBazi(save ? draft.pillars : null, save ? draft.luck : null); clearBirth(); await load();
    tell('bazi-msg', save ? L("Saved. Other members can't see it.", '已保存，其他会员看不到。') : L('Removed.', '已移除。'));
  })({preventDefault() {}, submitter: e.target});
});

// ---------- the settings form ----------
$('bet').innerHTML = G.options();
$('own-bazi').insertAdjacentHTML('afterend', Object.keys(Bazi.WAYS).slice(1).map(k => `<div class="ing"><label for="w-${k}">${esc(NAMES[k][0])}<small></small></label><input type="range" id="w-${k}" data-k="${k}" min="0" max="5" value="0"><output for="w-${k}">${L('off', '关')}</output></div>`).join(''));
$('ingredients').insertAdjacentHTML('beforeend', G.groups.map(([f, ks], i) => `<details ${i ? '' : 'open'}><summary>${f}</summary>${G.wins?.(ks[0]) ? `<p class="small">${G.invented}</p>` : ''}${ks.map(k => `<div class="ing"><label for="w-${k}">${esc(G.about(k)[0])}<small>${esc(G.about(k)[1])}</small>${G.wins?.(k) ? `<small>${L(`${G.wins(k)} past wins`, `过往中 ${G.wins(k)} 次`)}${G.luck ? L(`, luck ${G.luck(k)}`, `，运气 ${G.luck(k)} 次`) : ''}</small>` : ''}</label><input type="range" id="w-${k}" data-k="${k}" min="0" max="5" value="0"><output for="w-${k}">${L('off', '关')}</output></div>`).join('')}</details>`).join(''));
$('ingredients').querySelector('legend').insertAdjacentHTML('afterend', `<p class="small">${L("Strength is how many votes an ingredient gets: 0 is off, 1 a light say, 3 medium, 5 the strongest. Only the comparison matters, so one ingredient alone gives the same numbers at 1 or 5. Higher isn't luckier.", '强度是每种成分的票数：0 为不用，1 最轻，3 适中，5 最重。只看相互比例，单独使用一种成分时，1 和 5 选出的号码相同。数字越高并不代表越幸运。')}</p><p class="small" id="mix-share" aria-live="polite"></p>`);
const sliders = [...document.querySelectorAll('[data-k]')];
const share = () => { const on = sliders.filter(s => +s.value).sort((a, b) => b.value - a.value), sum = on.reduce((n, s) => n + +s.value, 0);
  $('mix-share').textContent = on.length ? L('Share of the votes: ', '票数占比：') + on.map(s => `${G.about(s.dataset.k)?.[0] || s.dataset.k} ${Math.round(100*s.value/sum)}%`).join(comma) : ''; };
const mark = s => { s.nextElementSibling.value = +s.value || L('off', '关'); share(); };
sliders.forEach(s => s.addEventListener('input', () => mark(s)));
const read = () => G.read(Object.fromEntries(sliders.filter(s => +s.value).map(s => [s.dataset.k, +s.value])));
function fill(name, r) {
  $('mname').value = name; $('bet').value = r.bet; G.fill(r);
  sliders.forEach(s => { s.value = s.disabled ? 0 : r.weights[s.dataset.k] || 0; mark(s); });
  $('ingredients').querySelectorAll('details').forEach(d => { d.open = [...d.querySelectorAll('input')].some(s => +s.value); });
}
const suggest = r => {
  const top = Object.entries(r.weights).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => G.about(x[0])[0]);
  return ((top.join(L(' and ', '与')) || G.title(r)) + G.ending(r)).slice(0, 40).trim();
};
$('suggest')?.addEventListener('click', act('build-msg', async () => { $('mname').value = suggest(read()); }));
$('build').addEventListener('submit', act('build-msg', async () => {
  if (window.Maker) { const r = read(); return Maker.hand(r, suggest({...r, mix: 'any'}), [Object.entries(r.weights).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${G.about(k)[0]} ${v}`).join(comma), r.own.join(comma)]); }
  await M.add($('mname').value, read()); await load();
  fill('', G.blank);
  fresh = me.methods.at(-1).id; drawCards();                        // the form has just got shorter, so take them to the new method instead of leaving them wherever the page ends up
  const a = $('mine').querySelector(`[data-id="${+fresh}"]`); a.scrollIntoView({behavior: 'instant'}); a.querySelector('h3').focus({preventScroll: true});
}));

// ---------- what maker.js needs ----------
window.Methods = {next: () => Games.now.my ? null : next, here: () => next, ready: nextDraw, redraw: () => { if (me?.name) drawCards(); }, result, me: () => me, clear: () => fill('', G.blank),
  async save(name, rules, past) { await M.add(name, rules, past); await load(); fresh = me.methods.at(-1).id; drawCards(); const a = $('mine').querySelector(`[data-id="${+fresh}"]`); a.scrollIntoView({behavior: 'instant'}); a.querySelector('h3').focus({preventScroll: true}); }};

// ---------- the chat ----------
const bubble = (t, mine) => { const p = document.createElement('p'); p.textContent = t; if (mine) p.className = 'me'; $('log').append(p); $('log').scrollTop = 1e6; return p; };
if ($('log')) bubble(L('What should your method go by? A lucky number, a sign, the Moon, a pattern in past draws? I can turn it into settings and suggest a name.', '您的方法要以什么为依据？幸运号码、生肖星座、月亮，还是过往开彩的规律？我可以把它化为设定，并建议一个名称。'));
if ($('chat-form')) $('chat-form').addEventListener('submit', async e => {
  e.preventDefault(); const t = $('say').value.trim(), b = e.submitter || $('chat-form').querySelector('button:not([type=button])'); if (!t || b.disabled) return;
  b.disabled = true; $('say').value = ''; const mine = bubble(t, true), wait = bubble(L('Thinking…', '思考中…'));
  try {
    const a = await M.chat([...talk, {role: 'user', content: t}]);
    talk.push({role: 'user', content: t}, {role: 'assistant', content: a.reply}); wait.textContent = a.reply;
    if (a.method) { fill(a.method.name, a.method.rules); bubble(L(`I've filled in the settings for "${a.method.name}". Change anything you like, then press Save.`, `我已填好“${a.method.name}”的设定。您可以随意修改，然后按保存。`)); if (!me?.bazi && Bazi.uses(a.method.rules)) bubble(L('It uses your 八字, which you haven\'t saved yet, so I left that part off. Save your 八字 above, then move its slider.', '它会用到您的八字，但您还没有保存，所以这部分先留空。请先在上方保存八字，再移动对应的滑块。')); }
    if (a.left <= 5) bubble(L(`You have ${a.left} ${a.left === 1 ? 'message' : 'messages'} left today.`, `您今天还可以发送 ${a.left} 条信息。`));
  } catch (x) { wait.textContent = Lang.tr(x.message); mine.remove(); $('say').value = t; } finally { b.disabled = false; }
});

// ---------- account ----------
if (!M) show('closed');
else {
  if (!M.chat && $('log')) { document.querySelector('.chat').hidden = true; document.querySelector('.make').classList.add('solo'); $('maker-lead').textContent = L('Choose the settings and a name. Nothing is saved until you press Save.', '选择设定并取一个名称。按下保存之前，什么都不会保存。'); }
  $('email-form').hidden = !M.providers.includes('email');
  $('providers').innerHTML = M.providers.filter(p => PROVIDERS[p]).map(p => `<button class="btn quiet" data-p="${p}">${L('Continue with ', '使用 ')}${PROVIDERS[p]}${L('', ' 继续')}</button>`).join('');
  $('providers').addEventListener('click', e => { const p = e.target.dataset.p; if (p) act('signin-msg', () => M.withProvider(p))({preventDefault() {}, submitter: e.target}); });
  let email = '';
  $('email-form').addEventListener('submit', act('signin-msg', async () => { email = $('email').value.trim(); await M.sendCode(email); $('code-form').hidden = false; $('code').focus(); tell('signin-msg', L(`We've sent a code to ${email}. It can take a minute.`, `验证码已发送至 ${email}，可能需要一分钟。`)); }));
  $('code-form').addEventListener('submit', act('signin-msg', async () => { await M.checkCode(email, $('code').value.trim()); await load(); }));
  $('name-form').addEventListener('submit', act('name-msg', async () => { await M.setName($('display').value, $('adult').checked); await load(); }));
  watchName(() => me?.name);
  const start = window.SIGNED_IN_FROM_4D ? () => M.ready().then(on => location.replace('4d-methods.html' + (on ? '' : '#login')))
    : () => load().catch(e => { console.error(e); show('signin'); tell('signin-msg', L("Your account didn't load. Please refresh the page.", '您的账户未能载入，请刷新页面。'), true); });
  M.onChange?.(start); start();
}
}
