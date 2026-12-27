/* The main menu: opens on small screens and marks the section being read on the home page. */
(() => {
const nav = document.querySelector('.site'), btn = document.getElementById('menu'), links = [...document.querySelectorAll('#links a')];
const open = on => { nav.classList.toggle('open', on); btn.setAttribute('aria-expanded', on); };
btn.addEventListener('click', () => open(!nav.classList.contains('open')));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { open(false); btn.focus(); } });
document.addEventListener('click', e => { if (!nav.contains(e.target) || e.target.closest('#links a')) open(false); });
const parts = links.map(a => [a, a.hash && document.querySelector(a.hash)]).filter(p => p[1]);
if (!parts.length) return;
const home = links[0]; let due = false;
home.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', location.pathname); scrollTo(0, 0); });
function mark() {
  due = false;
  const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4, here = end ? parts.at(-1) : parts.filter(p => p[1].getBoundingClientRect().top < innerHeight * .35).at(-1), now = here ? here[0] : home;
  links.forEach(a => a === now ? a.setAttribute('aria-current', a === home ? 'page' : 'location') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(mark); } }, {passive: true});
mark();
})();
