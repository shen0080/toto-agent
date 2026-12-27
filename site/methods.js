/* The methods page: sign in, see your methods, design a new one. */
{
const $ = i => document.getElementById(i), M = window.Members, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const cash = x => (x < 0 ? '−' : x > 0 ? '+' : '') + 'S$' + Math.abs(x).toLocaleString('en-SG', {maximumFractionDigits: 2});
const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
const chance = b => [3, 4, 5, 6].reduce((s, k) => s + C(6, k) * C(43, b - k) / C(49, b), 0);     // of 3 or more matches with b numbers
const betName = b => b > 6 ? L('System ', '系统 ') + b : L('Ordinary bet', '普通投注'), price = b => L('', '每期 ') + `S$${C(b, 6).toLocaleString('en-SG')}` + L(' a draw', '');
const PROVIDERS = {google: 'Google', facebook: 'Facebook', apple: 'Apple', azure: 'Microsoft', github: 'GitHub'};
const MIX = {odd_even: L('half odd, half even', '单双各半'), low_high: L('half 1–24, half 25–49', '1–24 与 25–49 各半')}, comma = L(', ', '、');
const GROUPS = FAMILIES.map(([f, ks]) => [f, ks.filter(k => !k.endsWith('_vote'))]);
const tell = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle('bad', !!bad); };
// Runs a form's action once at a time and shows what went wrong next to it.
const act = (msg, f) => async e => {
  e.preventDefault(); const b = e.submitter || e.currentTarget; if (b.disabled) return; b.disabled = true; tell(msg, '');
  try { await f(e); } catch (x) { tell(msg, Lang.tr(x.message) || L('Something went wrong. Please try again.', '出了点问题，请再试一次。'), true); } finally { b.disabled = b.id === 'save' && me?.methods?.length >= 3; }
};

let me = null, talk = [], draft = null;          // draft: pillars worked out but not saved
function show(id) { for (const s of ['closed', 'signin', 'naming', 'member']) $(s).hidden = s !== id; }
// The title bar on every page shows this name in place of its Log in button.
function remember(name) { try { name ? localStorage.setItem('toto-member', name) : localStorage.removeItem('toto-member'); } catch {} dispatchEvent(new Event('toto-member')); }
const asked = () => location.hash === '#login';
addEventListener('hashchange', () => { if (asked() && !$('signin').hidden) $('signin').scrollIntoView(); });
async function load() {
  if (!await M.ready()) { me = null; remember(''); const first = $('signin').hidden; show('signin'); if (first && asked()) $('signin').scrollIntoView(); return; }
  me = await M.me(); remember(me.name || L('Your account', '我的账户'));
  if (!me.name) return show('naming');
  const first = $('member').hidden;
  show('member'); if (first && ['#maker', '#bazi'].includes(location.hash)) $(location.hash.slice(1)).scrollIntoView();
  $('hello').textContent = me.name + L("'s methods", ' 的方法');
  const free = 3 - me.methods.length;
  $('slots').textContent = free === 3 ? L("You don't have a method yet. Design your first one below.", '您还没有方法。请在下面设计第一个。')
    : free ? L(`You can add ${free} more.`, `您还可以加入 ${free} 个。`) : L('You have 3 methods, the most you can run at once. Retire one to add another.', '您已有 3 个方法，这是上限。停用一个后才能再加入。');
  $('save').disabled = !free; $('mine').innerHTML = me.methods.map(card).join('');
  draft = null; drawBazi();
}
function recipe(r) {
  const w = Object.entries(r.weights).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${NAMES[k]?.[0] || k} ${v}`);
  return [w.join(comma), r.own.length && L('own numbers ', '自选号码 ') + r.own.join(comma), r.avoid.length && L('avoids ', '避开 ') + r.avoid.join(comma), MIX[r.mix], CHECK[r.check]].filter(Boolean).join(L('; ', '；'));
}
function card(m) {
  const done = m.tickets.filter(t => t.prize !== null), last = m.tickets[0], sum = k => done.reduce((s, t) => s + +t[k], 0), b = m.rules.bet;
  return `<article data-id="${+m.id}"><h3>${esc(m.name)}</h3><p class="small">${L(`${betName(b)}, ${price(b)}, simulated. ${esc(recipe(m.rules))}.`, `${betName(b)}，${price(b)}（模拟）。${esc(recipe(m.rules))}。`)}</p>
    ${last ? `<p>${L(`Draw ${+last.draw}, ${esc(last.date)}${last.prize === null ? '' : `, ${+last.matches} matched`}`, `第 ${+last.draw} 期，${esc(last.date)}${last.prize === null ? '' : `，对中 ${+last.matches} 个`}`)}</p><span class="mini">${last.numbers.map(n => `<b>${+n}</b>`).join('')}</span>` : L('<p>Its first numbers are saved on the next update, before the next draw.</p>', '<p>它的第一组号码会在下次更新时、下一期开彩前保存。</p>')}
    <dl><div><dt>${L('Net score', '净得分')}</dt><dd>${cash(sum('prize') - sum('cost')) }</dd></div><div><dt>${L('Draws', '期数')}</dt><dd>${done.length}</dd></div><div><dt>${L('Wins', '中奖')}</dt><dd>${done.filter(t => t.prize > 0).length}</dd></div></dl>
    <p class="small">${m.replay_wins === null ? L('A test on past draws is coming with the next update.', '过往开彩的测试会在下次更新时完成。') : L(`On 1,048 past draws it would have matched 3 or more ${+m.replay_wins} times. Random picks average ${(1048 * chance(b)).toFixed(1)}. Past draws don't count for the ranking.`,
      `在 1,048 期过往开彩中，它会对中 3 个或以上 ${+m.replay_wins} 次，随机选号平均 ${(1048 * chance(b)).toFixed(1)} 次。过往开彩不计入排名。`)}</p>
    <div class="acts"><button class="btn quiet" data-do="rename">${L('Rename', '改名')}</button><button class="btn quiet" data-do="retire">${L('Retire', '停用')}</button></div><div class="ask"></div></article>`;
}
$('mine').addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const a = b.closest('article'), m = me.methods.find(x => x.id === +a.dataset.id), ask = a.querySelector('.ask'), go = b.dataset.do;
  if (go === 'cancel') return void (ask.innerHTML = '');
  if (go === 'rename') { ask.innerHTML = `<form><label for="rn${m.id}">${L('New name', '新名称')}</label><div class="inline"><input id="rn${m.id}" value="${esc(m.name)}" required minlength="3" maxlength="40"><button class="btn">${L('Save name', '保存名称')}</button></div></form><p class="msg" role="status"></p>`; return ask.querySelector('input').focus(); }
  if (go === 'retire') { ask.innerHTML = `<p>${L("Its score leaves the ranking and can't be brought back.", '它的得分会退出排名，而且无法恢复。')}</p><div class="acts"><button class="btn" data-do="retire-yes">${L('Retire it', '确定停用')}</button><button class="btn quiet" data-do="cancel">${L('Keep it', '保留')}</button></div><p class="msg" role="status"></p>`; return; }
  b.disabled = true;
  try { await M.retire(m.id); await load(); } catch (x) { b.disabled = false; ask.querySelector('.msg').textContent = Lang.tr(x.message); }
});
$('mine').addEventListener('submit', async e => {
  e.preventDefault(); const id = +e.target.closest('article').dataset.id, out = e.target.parentElement.querySelector('.msg');
  try { await M.rename(id, e.target.querySelector('input').value); await load(); } catch (x) { out.textContent = Lang.tr(x.message); }
});

// ---------- 八字 ----------
const PILLARS = [L('Year', '年柱'), L('Month', '月柱'), L('Day', '日柱'), L('Hour', '时柱')];
$('born').max = new Date(Date.now() - 18 * 365.25 * 864e5).toISOString().slice(0, 10);
function drawBazi() {
  const p = draft?.pillars || me?.bazi, own = me?.bazi && Bazi.read(me.bazi).lucky, w = $('w-bazi');
  // The slider follows the saved pillars. A method keeps the lucky element it was saved with.
  w.disabled = !own; w.dataset.k = own ? 'my_' + own : ''; if (!own) w.value = 0; mark(w);
  $('own-bazi-note').textContent = own ? L(`lucky element ${ELEMENTS[own]}`, `喜用五行：${ELEMENTS[own]}`) : L('save your 八字 above to use this', '请先在上方保存您的八字');
  if (!p) return void ($('chart').innerHTML = `<p class="empty">${L('Your four pillars will appear here.', '您的四柱会显示在这里。')}</p>`);
  const b = Bazi.read(p), el = e => ELEMENTS[e], [x, y] = Bazi.DIGITS[b.lucky], side = (c, e) => `<b class="${e}" lang="zh">${c}</b><small>${el(e)}</small>`;
  $('chart').innerHTML = `<div class="pillars">${PILLARS.map((n, i) => { const c = b.cells[i]; return `<div><span>${n}</span>${c ? side(c.stem, c.stemEl) + side(c.branch, c.branchEl) : `<i>${L('Not known', '不详')}</i>`}</div>`; }).join('')}</div>
    <p class="count">${Bazi.CYCLE.map(e => `<span class="${e}">${el(e)} <b>${b.count[e]}</b></span>`).join('')}</p>
    <p>${L(`Your day master is ${el(b.master)}, and it is ${b.strong ? 'strong' : 'weak'} in this chart. Your lucky element is <strong>${el(b.lucky)}</strong>, ${b.strong ? 'which the day master feeds' : 'which feeds the day master'}. In the Hetu it owns the numbers ending in ${x} and ${y}.`,
      `您的日主属${el(b.master)}，在这个命局中偏${b.strong ? '强' : '弱'}。喜用五行为<strong>${el(b.lucky)}</strong>（${b.strong ? '日主所生' : '生助日主'}），河图中对应尾数 ${x} 和 ${y}。`)}</p>
    ${draft?.unsure ? `<p><strong>${L('The solar month changed around the time you were born, so please check the month and year pillars with an almanac.', '您出生前后正逢节气交接，请用万年历核对月柱和年柱。')}</strong></p>` : ''}
    <p class="small">${L("This is one simple way to choose a lucky element. A 八字 master may choose another. It hasn't been shown to improve anyone's chances.", '这只是选取喜用五行的一种简单方法，命理师可能有不同判断，也没有证据显示它能提高中奖机会。')}</p>
    <div class="inline">${draft ? `<button class="btn" data-bazi="save">${L('Save to my account', '保存到我的账户')}</button><button class="btn quiet" data-bazi="drop">${L("Don't save", '不保存')}</button>`
      : `<button class="btn" data-bazi="use">${L('Use it in a method', '用于选号方法')}</button><button class="btn quiet" data-bazi="remove">${L('Remove my 八字', '移除我的八字')}</button>`}</div>`;
}
$('no-hour').addEventListener('change', e => { $('hour').disabled = e.target.checked; if (e.target.checked) $('hour').value = ''; });
$('bazi-form').addEventListener('submit', act('bazi-msg', async () => { draft = Bazi.chart($('born').value, $('hour').value); drawBazi(); $('chart').scrollIntoView({block: 'nearest'}); }));
$('chart').addEventListener('click', e => {
  const go = e.target.dataset.bazi; if (!go) return;
  if (go === 'drop') { draft = null; $('bazi-form').reset(); $('hour').disabled = false; return drawBazi(); }
  if (go === 'use') { const w = $('w-bazi'); if (!+w.value) w.value = 3; mark(w); $('maker').scrollIntoView(); return w.focus({preventScroll: true}); }
  act('bazi-msg', async () => {
    const p = go === 'save' ? draft.pillars : null; await M.setBazi(p); me.bazi = p; draft = null; $('bazi-form').reset(); $('hour').disabled = false; drawBazi();
    tell('bazi-msg', p ? L('Saved. Only you can see it.', '已保存，只有您能看到。') : L('Removed. Methods you already saved keep running with the element they had.', '已移除。您已保存的方法会继续使用原来的五行。'));
  })({preventDefault() {}, submitter: e.target});
});

// ---------- the settings form ----------
$('bet').innerHTML = [6, 7, 8, 9, 10, 11, 12].map(b => `<option value="${b}">${betName(b)}${L(', ', '，')}S$${C(b, 6)}</option>`).join('');
$('ingredients').insertAdjacentHTML('beforeend', GROUPS.map(([f, ks], i) => `<details ${i ? '' : 'open'}><summary>${f}</summary>${ks.map(k => `<div class="ing"><label for="w-${k}">${esc(NAMES[k][0])}<small>${esc(NAMES[k][1])}</small></label><input type="range" id="w-${k}" data-k="${k}" min="0" max="5" value="0"><output for="w-${k}">${L('off', '关')}</output></div>`).join('')}</details>`).join(''));
const sliders = [...document.querySelectorAll('[data-k]'), $('w-bazi')], mark = s => { s.nextElementSibling.value = +s.value || L('off', '关'); };
sliders.forEach(s => s.addEventListener('input', () => mark(s)));
function numbers(id, most, what) {
  const t = $(id).value.trim(); if (!t) return [];
  const n = t.split(/[\s,，、]+/).filter(Boolean).map(Number);
  if (n.some(x => !Number.isInteger(x) || x < 1 || x > 49)) throw Error(what + L(': use numbers from 1 to 49, with commas between them.', '：请输入 1 至 49 的号码，并用逗号隔开。'));
  const u = [...new Set(n)]; if (u.length > most) throw Error(what + L(`: use ${most} at most.`, `：最多 ${most} 个。`)); return u;
}
function read() {
  const r = {weights: Object.fromEntries(sliders.filter(s => +s.value && s.dataset.k).map(s => [s.dataset.k, +s.value])), own: numbers('own', 6, L('Your numbers', '您的号码')), avoid: numbers('avoid', 18, L('Numbers to avoid', '避开的号码')), bet: +$('bet').value, mix: $('mix').value, check: $('check').value};
  const both = r.own.filter(n => r.avoid.includes(n));
  if (both.length) throw Error(both.join(comma) + L(" can't be both your number and one to avoid.", ' 不能既是您的号码，又是要避开的号码。'));
  if (!r.own.length && !Object.keys(r.weights).length) throw Error(L('Add at least one ingredient or one number of your own.', '请至少加入一种成分或一个自选号码。'));
  return r;
}
function fill(name, r) {
  $('mname').value = name; $('own').value = r.own.join(', '); $('avoid').value = r.avoid.join(', ');
  for (const k of ['bet', 'mix', 'check']) $(k).value = r[k];
  sliders.forEach(s => { s.value = r.weights[s.dataset.k] || 0; mark(s); });
  $('ingredients').querySelectorAll('details').forEach(d => { d.open = [...d.querySelectorAll('input')].some(s => +s.value); });
}
$('suggest').addEventListener('click', act('build-msg', async () => {
  const r = read(), top = Object.entries(r.weights).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => NAMES[x[0]][0]);
  $('mname').value = ((top.join(L(' and ', '与')) || L('Lucky ', '幸运 ') + r.own[0]) + ({odd_even: L(' in balance', '，单双平衡'), low_high: L(' high and low', '，大小平衡')}[r.mix] || '')).slice(0, 40).trim();
}));
$('build').addEventListener('submit', act('build-msg', async () => {
  await M.add($('mname').value, read()); await load();
  fill('', {weights: {}, own: [], avoid: [], bet: 6, mix: 'any', check: 'none'}); tell('build-msg', L('Saved. Its first numbers come with the next update.', '已保存。第一组号码会在下次更新时产生。'));
}));

// ---------- the chat ----------
const bubble = (t, mine) => { const p = document.createElement('p'); p.textContent = t; if (mine) p.className = 'me'; $('log').append(p); $('log').scrollTop = 1e6; return p; };
bubble(L('What should your method go by? A lucky number, a sign, the Moon, a pattern in past draws? I can turn it into settings and suggest a name.', '您的方法要以什么为依据？幸运号码、生肖星座、月亮，还是过往开彩的规律？我可以把它化为设定，并建议一个名称。'));
$('chat-form').addEventListener('submit', async e => {
  e.preventDefault(); const t = $('say').value.trim(), b = e.submitter || $('chat-form').querySelector('button'); if (!t || b.disabled) return;
  b.disabled = true; $('say').value = ''; const mine = bubble(t, true), wait = bubble(L('Thinking…', '思考中…'));
  try {
    const a = await M.chat([...talk, {role: 'user', content: t}]);
    talk.push({role: 'user', content: t}, {role: 'assistant', content: a.reply}); wait.textContent = a.reply;
    if (a.method) { fill(a.method.name, a.method.rules); bubble(L(`I've filled in the settings for "${a.method.name}". Change anything you like, then press Save.`, `我已填好“${a.method.name}”的设定。您可以随意修改，然后按保存。`)); }
    if (a.left <= 5) bubble(L(`You have ${a.left} ${a.left === 1 ? 'message' : 'messages'} left today.`, `您今天还可以发送 ${a.left} 条信息。`));
  } catch (x) { wait.textContent = Lang.tr(x.message); mine.remove(); $('say').value = t; } finally { b.disabled = false; }
});

// ---------- account ----------
if (!M) show('closed');
else {
  if (!M.chat) { document.querySelector('.chat').hidden = true; document.querySelector('.make').classList.add('solo'); $('maker-lead').textContent = L('Choose the settings and a name. Nothing is saved until you press Save.', '选择设定并取一个名称。按下保存之前，什么都不会保存。'); }
  $('email-form').hidden = !M.providers.includes('email');
  $('providers').innerHTML = M.providers.filter(p => PROVIDERS[p]).map(p => `<button class="btn quiet" data-p="${p}">${L('Continue with ', '使用 ')}${PROVIDERS[p]}${L('', ' 继续')}</button>`).join('');
  $('providers').addEventListener('click', e => { const p = e.target.dataset.p; if (p) act('signin-msg', () => M.withProvider(p))({preventDefault() {}, submitter: e.target}); });
  let email = '';
  $('email-form').addEventListener('submit', act('signin-msg', async () => { email = $('email').value.trim(); await M.sendCode(email); $('code-form').hidden = false; $('code').focus(); tell('signin-msg', L(`We've sent a code to ${email}. It can take a minute.`, `验证码已发送至 ${email}，可能需要一分钟。`)); }));
  $('code-form').addEventListener('submit', act('signin-msg', async () => { await M.checkCode(email, $('code').value.trim()); await load(); }));
  $('name-form').addEventListener('submit', act('name-msg', async () => { await M.setName($('display').value, $('adult').checked); await load(); }));
  $('rename-me').addEventListener('click', () => { $('display').value = me.name; show('naming'); $('display').focus(); });
  $('signout').addEventListener('click', act('account-msg', async () => { await M.signOut(); talk = []; draft = null; $('bazi-form').reset(); $('hour').disabled = false; $('log').replaceChildren(); await load(); }));
  $('delete').addEventListener('click', () => { $('delete-ask').hidden = false; }); $('delete-no').addEventListener('click', () => { $('delete-ask').hidden = true; });
  $('delete-yes').addEventListener('click', act('account-msg', async () => { await M.deleteMe(); await load(); tell('signin-msg', L('Your account and everything in it has been deleted.', '您的账户及其中所有内容已删除。')); }));
  const start = () => load().catch(e => { console.error(e); show('signin'); tell('signin-msg', L("Your account didn't load. Please refresh the page.", '您的账户未能载入，请刷新页面。'), true); });
  M.onChange?.(start); start();
}
}
