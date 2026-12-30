/* The main menu. On the home page each menu item shows its own view, so nobody has to scroll through everything. */
(() => {
const nav = document.querySelector('.site'), box = document.getElementById('links');
const links = [...box.querySelectorAll('.drop a')], home = nav.querySelector('.brand'), groups = [...box.querySelectorAll('.group')];
const drop = one => groups.forEach(g => { g.classList.toggle('open', g === one); g.firstElementChild.setAttribute('aria-expanded', g === one); });
// Safari on iPhones and iPads can call the click of a tap a "mouse" click (WebKit bug 282988), which made a tap on the member's name
// leave for the methods page instead of opening the list. So an event counts as a mouse only on a screen that can hover, and not just after a touch.
let touched = -Infinity;
for (const t of ['touchstart', 'touchend']) addEventListener(t, () => { touched = performance.now(); }, {capture: true, passive: true});
const canHover = matchMedia('(any-hover: hover)'), byMouse = e => e.pointerType === 'mouse' && canHover.matches && performance.now() - touched > 1000;
const goHome = () => { if (location.pathname !== home.pathname) location.href = home.href; else if (location.hash.length > 1 && location.hash !== '#home') location.hash = 'home'; else scrollTo({top: 0}); };
let timer;
groups.forEach(g => {
  g.addEventListener('pointerenter', e => { if (byMouse(e)) { clearTimeout(timer); drop(g); } });
  g.addEventListener('pointerleave', e => { if (byMouse(e)) timer = setTimeout(drop, 180); });
  // The mouse has already opened the list by hovering, so its click must not close it again.
  // Home is a page as well as a list: a mouse click goes there, and with touch or keyboard the second press does.
  g.firstElementChild.addEventListener('click', e => g === groups[0] && (byMouse(e) || g.classList.contains('open')) ? (drop(), goHome()) : drop(g.classList.contains('open') && !byMouse(e) ? null : g));
  g.addEventListener('focusout', e => { if (e.relatedTarget && !g.contains(e.relatedTarget)) drop(); });
});
addEventListener('keydown', e => {
  const g = groups.find(x => x.classList.contains('open'));
  if (e.key !== 'Escape' || !g) return;
  const inside = g.contains(document.activeElement);
  drop(); if (inside) g.firstElementChild.focus();
});
document.addEventListener('click', e => { if (!nav.contains(e.target) || e.target.closest('#links a')) drop(); });
// A logged-in member sees their name in place of Log in, with their account details and Log out in a list under it.
// The methods page keeps both up to date in this browser.
const account = document.getElementById('account'), guest = account.innerHTML, stored = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), bring = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
const unfold = on => { account.firstElementChild.classList.toggle('open', on); account.querySelector('.gold').setAttribute('aria-expanded', on); };
let drawn;
// On the 4D side the list shows the member's 4D methods and score.
const FOUR = window.SITE_SIDE === '4d', METHODS = FOUR ? '4d-methods.html' : 'methods.html', INFO = FOUR ? 'toto-member-info-4d' : 'toto-member-info';
function who() {
  const name = stored('toto-member'), now = name + stored(INFO), open = !!account.querySelector('.open');
  if (now === drawn) return; drawn = now;                              // nothing new, so a list that is open stays as it is
  if (!name) return void (account.innerHTML = guest);
  let info = null; try { info = JSON.parse(stored(INFO)); } catch {}
  const net = info && (info.net < 0 ? '−' : info.net > 0 ? '+' : '') + 'S$' + Math.abs(info.net).toLocaleString('en-SG', {maximumFractionDigits: 2}), item = (page, title, note) => `<a href="${page}"><b>${title}</b><small>${note}</small></a>`;
  account.innerHTML = `<div class="group"><a class="gold" href="${METHODS}" aria-expanded="false" aria-controls="drop-me">${safe(name)}</a><div class="drop" id="drop-me">
    <div class="card"><strong>${safe(name)}</strong>${info ? `${info.email ? `<span>${safe(info.email)}</span>` : ''}<dl><div><dt>${L('Methods', '方法')}</dt><dd>${L(`${+info.methods} of 3`, `${+info.methods} / 3`)}</dd></div><div><dt>${L('Net score', '净得分')}</dt><dd>${net}</dd></div></dl>` : ''}</div>
    ${item(METHODS, L('Your methods', '我的方法'), L('Your picks and scores', '您的选号与得分'))}${item('account.html', L('Your account', '我的账户'), L('Change your name or delete the account', '更改名称或删除账户'))}${info?.staff ? item('owner.html', L('Manage the site', '管理网站'), L('Sign-ups, members and forum posts', '注册、会员与论坛帖子')) : ''}
    <button type="button">${L('Log out', '退出登录')}</button><p role="status"></p></div></div>`;
  const g = account.firstElementChild, link = g.firstElementChild, out = g.querySelector('button'); let timer;
  if (open) unfold(true);
  g.addEventListener('pointerenter', e => { if (byMouse(e)) { clearTimeout(timer); drop(); unfold(true); } });
  g.addEventListener('pointerleave', e => { if (byMouse(e)) timer = setTimeout(unfold, 180, false); });
  // A mouse click opens the methods page. With touch or keyboard the first press opens the list and the second goes there.
  link.addEventListener('click', e => { if (!byMouse(e) && !g.classList.contains('open')) { e.preventDefault(); drop(); unfold(true); } });
  g.addEventListener('focusout', e => { if (e.relatedTarget && !g.contains(e.relatedTarget)) unfold(false); });
  g.addEventListener('keydown', e => { if (e.key === 'Escape') { link.focus(); unfold(false); } });
  out.addEventListener('click', async () => {
    out.disabled = true;
    try {
      if (!window.Members && !('TOTO_ACCOUNTS' in window)) await bring('config.js');
      if (!window.Members?.signOut) { await bring('supabase.js'); await bring('members.js'); }       // most pages do without the sign-in library
      await window.Members.signOut();
      for (const k of ['toto-member', 'toto-member-info', 'toto-member-info-4d']) localStorage.removeItem(k);
      location.reload();
    } catch (e) { console.error(e); out.disabled = false; g.querySelector('[role=status]').textContent = L("That didn't work. Please try again.", '未能退出，请再试一次。'); }
  });
}
document.addEventListener('click', e => { if (account.querySelector('.open') && (!account.contains(e.target) || e.target.closest('.drop a'))) unfold(false); });
who(); addEventListener('toto-member', who);
// Every tab belongs to one of the five elements, with its own scene, colour and good wish.
const ELEMENT = {
  hall: ['earth', '金玉满堂', L('Earth: may gold and jade fill your hall', '五行属土')], wood: ['wood', '花开富贵 竹报平安', L('Wood: blossoms for prosperity, bamboo for peace', '五行属木')],
  fire: ['fire', '大展鸿图', L('Fire: spread your wings toward great plans', '五行属火')], gate: ['metal', '鱼跃龙门', L('Metal: the carp leaps the dragon gate', '五行属金')], night: ['water', '美梦成真', L('Water: may your good dreams come true', '五行属水')]};
// The forum shares the gold palace with Home but has its own wish.
if (document.getElementById('sky')?.dataset.wish === 'forum') ELEMENT.hall = ['earth', '家业兴旺', L('May your home and work flourish', '')];
const SCENE = {reading: 'wood', picks: 'wood', winning: 'wood', test: 'fire', live: 'fire', versions: 'fire'}, sky = document.getElementById('sky');
function element(kind, title) {
  const [name, wish, note] = ELEMENT[kind];
  document.body.dataset.element = name; if (sky.dataset.scene !== kind) sky.dataset.scene = kind;
  if (title.previousElementSibling?.className === 'wish') return;
  const p = document.createElement('p'); p.className = 'wish'; p.innerHTML = `<b lang="zh">${wish}</b>${note && `<small>${note}</small>`}`; title.before(p);
}
if (sky.dataset.scene && !document.querySelector('[data-view]')) element(sky.dataset.scene, document.querySelector('h1'));
const views = [...document.querySelectorAll('[data-view]')], base = document.title;
if (!views.length) return;
function show(moved) {
  const id = location.hash.slice(1).replace(/^pick$/, 'picks'), name = views.some(v => v.dataset.view === id) ? id : 'home';
  views.forEach(v => v.classList.toggle('off', v.dataset.view !== name));
  document.body.dataset.at = name;
  element(SCENE[name] || 'hall', document.querySelector(`[data-view=${name}] :is(h1, h2)`));
  const link = links.find(a => a.hash === '#' + name && a.pathname === home.pathname), mark = (a, on) => on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  links.forEach(a => mark(a, a === link));
  groups.forEach(g => g.firstElementChild.classList.toggle('here', name === 'home' ? g === groups[0] : g.contains(link || null)));
  document.title = link ? link.firstElementChild.textContent + L(', ', '，') + base : base;
  if (id === 'top3') { const part = document.getElementById(id); part.scrollIntoView({block: 'center'}); part.tabIndex = -1; part.focus({preventScroll: true}); }
  else if (moved || name !== 'home') scrollTo({top: 0, behavior: 'instant'});
  if (moved) { const h = document.querySelector(`[data-view=${name}] :is(h1, h2)`); h.tabIndex = -1; h.focus({preventScroll: true}); }
}
addEventListener('hashchange', () => show(true));
links.forEach(a => { if (a.pathname === home.pathname) a.addEventListener('click', e => { e.preventDefault(); const to = a.hash || '#home'; if (location.hash === to) show(true); else location.hash = to; }); });
show(false);
})();
