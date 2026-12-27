/* The main menu. On the home page each menu item shows its own view, so nobody has to scroll through everything. */
(() => {
const nav = document.querySelector('.site'), box = document.getElementById('links');
const links = [...box.querySelectorAll('.drop a')], home = nav.querySelector('.brand'), groups = [...box.querySelectorAll('.group')];
const drop = one => groups.forEach(g => { g.classList.toggle('open', g === one); g.firstElementChild.setAttribute('aria-expanded', g === one); });
const goHome = () => { if (location.pathname !== home.pathname) location.href = home.href; else if (location.hash.length > 1 && location.hash !== '#home') location.hash = 'home'; else scrollTo({top: 0}); };
let timer;
groups.forEach(g => {
  g.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { clearTimeout(timer); drop(g); } });
  g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') timer = setTimeout(drop, 180); });
  // The mouse has already opened the list by hovering, so its click must not close it again.
  // Home is a page as well as a list: a mouse click goes there, and with touch or keyboard the second press does.
  g.firstElementChild.addEventListener('click', e => g === groups[0] && (e.pointerType === 'mouse' || g.classList.contains('open')) ? (drop(), goHome()) : drop(g.classList.contains('open') && e.pointerType !== 'mouse' ? null : g));
  g.addEventListener('focusout', e => { if (e.relatedTarget && !g.contains(e.relatedTarget)) drop(); });
});
addEventListener('keydown', e => {
  const g = groups.find(x => x.classList.contains('open'));
  if (e.key !== 'Escape' || !g) return;
  const inside = g.contains(document.activeElement);
  drop(); if (inside) g.firstElementChild.focus();
});
document.addEventListener('click', e => { if (!nav.contains(e.target) || e.target.closest('#links a')) drop(); });
// A logged-in member sees their name in place of Log in. The methods page keeps it up to date.
const account = document.getElementById('account'), guest = account.innerHTML;
function who() {
  let name = ''; try { name = localStorage.getItem('toto-member') || ''; } catch {}
  account.innerHTML = name ? '<a class="gold" href="methods.html"></a>' : guest;
  if (name) { account.firstChild.textContent = name; account.firstChild.setAttribute('aria-label', name + L(', your methods and account', '，我的方法与账户')); }
}
who(); addEventListener('toto-member', who);
// Every tab belongs to one of the five elements, with its own scene, colour and good wish.
const ELEMENT = {
  hall: ['earth', '金玉满堂', L('Earth: may gold and jade fill your hall', '五行属土')], wood: ['wood', '花开富贵 竹报平安', L('Wood: blossoms for prosperity, bamboo for peace', '五行属木')],
  fire: ['fire', '大展鸿图', L('Fire: spread your wings toward great plans', '五行属火')], gate: ['metal', '鱼跃龙门', L('Metal: the carp leaps the dragon gate', '五行属金')], night: ['water', '美梦成真', L('Water: may your good dreams come true', '五行属水')]};
// The forum shares the gold palace with Home but has its own wish.
if (document.getElementById('sky')?.dataset.wish === 'forum') ELEMENT.hall = ['earth', '家业兴旺', L('May your home and work flourish', '')];
const SCENE = {reading: 'wood', picks: 'wood', test: 'fire', live: 'fire', versions: 'fire'}, sky = document.getElementById('sky');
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
