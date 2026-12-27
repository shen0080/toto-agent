/* The main menu. On the home page each menu item shows its own view, so nobody has to scroll through everything. */
(() => {
const nav = document.querySelector('.site'), btn = document.getElementById('menu'), box = document.getElementById('links');
const home = box.querySelector('a'), links = [...box.querySelectorAll('.drop a')], groups = [...box.querySelectorAll('.group')], wide = matchMedia('(min-width:861px)');
const drop = one => groups.forEach(g => { g.classList.toggle('open', g === one); g.firstElementChild.setAttribute('aria-expanded', g === one); });
const open = on => { nav.classList.toggle('open', on); btn.setAttribute('aria-expanded', on); drop(on ? groups.find(g => g.querySelector('.here')) : null); };
let timer;
groups.forEach(g => {
  const top = g.firstElementChild;
  g.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && wide.matches) { clearTimeout(timer); drop(g); } });
  g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && wide.matches) timer = setTimeout(drop, 180); });
  // The mouse has already opened the list by hovering, so its click must not close it again.
  top.addEventListener('click', e => drop(g.classList.contains('open') && !(wide.matches && e.pointerType === 'mouse') ? null : g));
  g.addEventListener('focusout', e => { if (wide.matches && e.relatedTarget && !g.contains(e.relatedTarget)) drop(); });
});
btn.addEventListener('click', () => open(!nav.classList.contains('open')));
wide.addEventListener('change', () => open(false));
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const g = groups.find(x => x.classList.contains('open')), inside = nav.contains(document.activeElement);
  if (wide.matches) { drop(); if (g && inside) g.firstElementChild.focus(); }
  else if (nav.classList.contains('open')) { open(false); btn.focus(); }
});
document.addEventListener('click', e => { if (!nav.contains(e.target) || e.target.closest('#links a')) open(false); });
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
  document.title = link ? `${link.firstElementChild.textContent}, ${base}` : base;
  if (id === 'pick' || id === 'top3') { const part = document.getElementById(id); part.scrollIntoView({block: id === 'pick' ? 'start' : 'center'}); part.tabIndex = -1; part.focus({preventScroll: true}); }
  else if (moved || name !== 'home') scrollTo({top: 0, behavior: 'instant'});
  if (moved && link) { const h = document.querySelector(`[data-view=${name}] h2`); h.tabIndex = -1; h.focus({preventScroll: true}); }
}
addEventListener('hashchange', () => show(true));
[home, ...links].forEach(a => { if (a.pathname === home.pathname) a.addEventListener('click', e => { e.preventDefault(); const to = a.hash || '#home'; if (location.hash === to) show(true); else location.hash = to; }); });
show(false);
})();
