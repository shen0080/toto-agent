/* The main menu. On the home page each menu item shows its own view, so nobody has to scroll through everything. */
(() => {
const nav = document.querySelector('.site'), btn = document.getElementById('menu'), links = [...document.querySelectorAll('#links a')];
const open = on => { nav.classList.toggle('open', on); btn.setAttribute('aria-expanded', on); };
btn.addEventListener('click', () => open(!nav.classList.contains('open')));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { open(false); btn.focus(); } });
document.addEventListener('click', e => { if (!nav.contains(e.target) || e.target.closest('#links a')) open(false); });
const views = [...document.querySelectorAll('[data-view]')], base = document.title;
if (!views.length) return;
function show(moved) {
  const id = location.hash.slice(1), name = views.some(v => v.dataset.view === id) ? id : 'home';
  views.forEach(v => v.classList.toggle('off', v.dataset.view !== name));
  document.body.dataset.at = name;
  links.forEach(a => (a === links[0] ? 'home' : a.hash.slice(1)) === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const link = links.find(a => a.hash === '#' + name);
  document.title = link ? `${link.textContent}, ${base}` : base;
  if (id === 'pick') document.getElementById('pick').scrollIntoView();
  else if (moved || name !== 'home') scrollTo({top: 0, behavior: 'instant'});
  if (moved && link) { const h = document.querySelector(`[data-view=${name}] h2`); h.tabIndex = -1; h.focus({preventScroll: true}); }
}
addEventListener('hashchange', () => show(true));
links.forEach((a, i) => { if (!i || a.hash) a.addEventListener('click', e => { e.preventDefault(); const to = i ? a.hash : '#home'; if (location.hash === to) show(true); else location.hash = to; }); });
show(false);
})();
