/* The home page's sections glide to the centre once the visitor stops scrolling, on to the next one in the direction they were going.
   Any new scroll, touch or key takes over at once. Nothing moves by itself for visitors who asked for less motion. */
(() => {
  const nav = document.querySelector('.site'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const opening = document.querySelector('.opening[data-view=home]');
  const parts = [...document.querySelectorAll('.chapter[data-view=home] > div')];
  if (!nav || !opening || !parts.length) return;
  // rest: where the page last stood still. A browser can scroll before it reports the wheel, so the start can't be read at that moment.
  let rest = scrollY, own = false, touching = false, timer = 0, frame = 0;

  // Where the page rests: the top, each section, the end. A section too tall for the window rests at its start and at its end.
  function stops() {
    const end = document.documentElement.scrollHeight - innerHeight, bar = nav.offsetHeight, gap = 12, tall = innerWidth / innerHeight < .95;
    const list = [0, end], first = opening.offsetTop + opening.offsetHeight - innerHeight;
    if (first > 40) list.push(first);
    for (const part of parts) {
      const r = part.getBoundingClientRect(), edge = -parseFloat(getComputedStyle(part, '::before').top) || 0;
      const top = r.top + scrollY - edge, bottom = r.bottom + scrollY + edge, room = innerHeight - bar;
      if (bottom - top > room - gap) list.push(top - bar - gap, bottom - innerHeight + gap);
      // On an upright screen the figure stands above the words, so the words rest near the bottom.
      else list.push(tall ? bottom - innerHeight + Math.min(innerHeight * .04, 40) : (top + bottom) / 2 - bar - room / 2);
    }
    return list.map(y => Math.round(Math.max(0, Math.min(end, y)))).sort((a, b) => a - b);
  }
  const stop = () => { clearTimeout(timer); cancelAnimationFrame(frame); frame = 0; };
  function glide(to) {
    const start = scrollY, far = to - start, time = Math.min(900, 420 + Math.abs(far) * .6);
    let began = 0;
    const move = now => {
      began ||= now;
      const t = Math.min(1, (now - began) / time), k = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      scrollTo({top: start + far * k, behavior: 'instant'});
      if (t < 1) frame = requestAnimationFrame(move); else { frame = 0; rest = scrollY; }
    };
    frame = requestAnimationFrame(move);
  }
  function settle() {
    if (touching || frame) return;
    const now = scrollY, went = now - rest;
    if (!went) return; // a slow computer may not have moved yet; the scroll itself calls again
    rest = now;
    if (!own) return;
    own = false;
    if (calm.matches || !parts[0].offsetParent) return;
    const all = stops();
    const to = Math.abs(went) < 24 ? all.reduce((a, b) => Math.abs(b - now) < Math.abs(a - now) ? b : a)
      : went > 0 ? all.find(y => y >= now - 8) : all.findLast(y => y <= now + 8);
    if (to !== undefined && Math.abs(to - now) > 2 && Math.abs(to - now) < innerHeight * 1.4) glide(to);
  }
  const wait = () => { clearTimeout(timer); timer = setTimeout(settle, 140); };
  const begin = () => { stop(); own = true; wait(); };

  addEventListener('wheel', e => { if (!e.ctrlKey && e.deltaY) begin(); }, {passive: true});
  addEventListener('touchstart', () => { touching = own = true; stop(); }, {passive: true});
  for (const over of ['touchend', 'touchcancel']) addEventListener(over, e => { touching = e.touches.length > 0; wait(); }, {passive: true});
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(ArrowUp|ArrowDown|PageUp|PageDown)$/.test(e.key) || (e.key === ' ' && !e.target.closest('button,a,summary'))) begin(); else if (e.key === 'Tab') { stop(); own = false; }
  });
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { stop(); own = false; } });
  addEventListener('hashchange', () => { stop(); own = false; });
  addEventListener('scroll', () => { if (!frame) wait(); }, {passive: true});
})();
