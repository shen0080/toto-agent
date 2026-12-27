/* The main menu. On the home page each menu item shows its own view, so nobody has to scroll through everything. */
(() => {
const nav = document.querySelector('.site'), box = document.getElementById('links');
const home = box.querySelector('a'), links = [...box.querySelectorAll('.drop a')], groups = [...nav.querySelectorAll('.group')];
const drop = one => groups.forEach(g => { g.classList.toggle('open', g === one); g.firstElementChild.setAttribute('aria-expanded', g === one); });
let timer;
groups.forEach(g => {
  g.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { clearTimeout(timer); drop(g); } });
  g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') timer = setTimeout(drop, 180); });
  // The mouse has already opened the list by hovering, so its click must not close it again.
  g.firstElementChild.addEventListener('click', e => drop(g.classList.contains('open') && e.pointerType !== 'mouse' ? null : g));
  g.addEventListener('focusout', e => { if (e.relatedTarget && !g.contains(e.relatedTarget)) drop(); });
});
addEventListener('keydown', e => {
  const g = groups.find(x => x.classList.contains('open'));
  if (e.key !== 'Escape' || !g) return;
  const inside = g.contains(document.activeElement);
  drop(); if (inside) g.firstElementChild.focus();
});
document.addEventListener('click', e => { if (!nav.contains(e.target) || e.target.closest('#links a')) drop(); });
// A logged-in member sees their name in place of Log in and Sign up. The methods page keeps it up to date.
const account = document.getElementById('account'), guest = account.innerHTML;
function who() {
  let name = ''; try { name = localStorage.getItem('toto-member') || ''; } catch {}
  account.innerHTML = name ? '<a class="gold" href="methods.html"></a>' : guest;
  if (name) { account.firstChild.textContent = name; account.firstChild.setAttribute('aria-label', name + L(', your methods and account', '，我的方法与账户')); }
}
who(); addEventListener('toto-member', who);
const views = [...document.querySelectorAll('[data-view]')], base = document.title;
if (!views.length) return;
function show(moved) {
  const id = location.hash.slice(1), name = views.some(v => v.dataset.view === id) ? id : 'home';
  views.forEach(v => v.classList.toggle('off', v.dataset.view !== name));
  document.body.dataset.at = name;
  const link = links.find(a => a.hash === '#' + name), mark = (a, on) => on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  links.forEach(a => mark(a, a === link));
  mark(home, name === 'home');
  groups.forEach(g => g.firstElementChild.classList.toggle('here', g.contains(link || null)));
  document.title = link ? link.firstElementChild.textContent + L(', ', '，') + base : base;
  if (id === 'pick' || id === 'top3') { const part = document.getElementById(id); part.scrollIntoView({block: id === 'pick' ? 'start' : 'center'}); part.tabIndex = -1; part.focus({preventScroll: true}); }
  else if (moved || name !== 'home') scrollTo({top: 0, behavior: 'instant'});
  if (moved && link) { const h = document.querySelector(`[data-view=${name}] h2`); h.tabIndex = -1; h.focus({preventScroll: true}); }
}
addEventListener('hashchange', () => show(true));
[home, ...links].forEach(a => { if (a.pathname === home.pathname) a.addEventListener('click', e => { e.preventDefault(); const to = a.hash || '#home'; if (location.hash === to) show(true); else location.hash = to; }); });
show(false);
})();
